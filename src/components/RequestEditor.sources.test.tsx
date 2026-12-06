import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Workbench } from '../hooks/useWorkbench';
import type { Preview } from '../types';
import { demoWorkspace } from '../lib/workspace';
import { RequestEditor } from './RequestEditor';
import { RequestSourceLayout } from './RequestSourceLayout';

vi.mock('../lib/ipc', () => ({ desktop: true }));

let workWidth = 1100;
let resize: ResizeObserverCallback | undefined;
beforeEach(() => {
  workWidth = 1100;
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    return { width: this.classList.contains('request-source-layout') ? workWidth : 0, height: 600, x: 0, y: 0, top: 0, bottom: 600, left: 0, right: workWidth, toJSON: () => ({}) };
  });
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback: ResizeObserverCallback) { resize = callback; }
    observe() {}
    disconnect() {}
  });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); resize = undefined; });

const preview: Preview = {
  url: 'https://example.test/orders', environmentName: '开发环境', serviceName: '订单服务', isProduction: false,
  resolvedVariables: [
    { name: 'customer_id', value: 'u_1001', source: 'environment', isSecret: false },
    { name: 'token', value: 'must-never-be-visible', source: 'request', isSecret: true },
    { name: 'empty', value: '', source: 'temporary', isSecret: false },
    { name: 'unknown', value: 'ordinary-value', source: 'future', isSecret: false },
  ],
};
function createModel(overrides: Partial<Workbench> = {}) {
  const workspace = demoWorkspace();
  const request = { ...workspace.requests[0], bodyType: 'none' as const, query: [{ id: 'query-customer', key: 'customer_id', value: '{{customer_id}}', enabled: true }] };
  return {
    workspace, project: workspace.projects[0], environment: workspace.environments[0], request,
    selectedId: request.id, preview, previewStale: false, execution: undefined, busy: false, loading: false,
    temporary: [], updateRequest: vi.fn(), execute: vi.fn().mockResolvedValue(undefined), cancel: vi.fn(),
    setNotice: vi.fn(), mutate: vi.fn(), setTemporary: vi.fn(), pickFile: vi.fn().mockResolvedValue(null), copyCurl: vi.fn(),
    ...overrides,
  } as unknown as Workbench;
}
function workbench(model: Workbench) {
  return <RequestSourceLayout><div className="request-split"><div className="request-pane"><RequestEditor model={model} /></div><section className="response-panel">response</section></div></RequestSourceLayout>;
}

it('打开来源仅展示已有效快照，中文解释作用域并保护敏感值与空字符串', () => {
  const model = createModel();
  const { container } = render(workbench(model));
  expect(screen.queryByRole('region', { name: '变量来源' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '变量来源' }));
  const sources = screen.getByRole('region', { name: '变量来源' });
  expect(container.querySelector('.source-inspector-slot')).toContainElement(sources);
  expect(within(sources).getByText('环境')).toBeVisible();
  expect(within(sources).getByText('接口')).toBeVisible();
  expect(within(sources).getByText('本次临时')).toBeVisible();
  expect(within(sources).getByText('来源暂不可识别')).toBeVisible();
  expect(within(sources).getByText('（空字符串）')).toBeVisible();
  expect(within(sources).getByText('••••••')).toBeVisible();
  expect(screen.queryByText('must-never-be-visible')).not.toBeInTheDocument();
  expect(model.execute).not.toHaveBeenCalled();
});

it('宽度不足时复用变量页签，关闭归还原页签和触发项焦点', async () => {
  workWidth = 800;
  const model = createModel();
  const { container } = render(workbench(model));
  const button = screen.getByRole('button', { name: '变量来源' });
  fireEvent.click(button);
  expect(screen.getByRole('tab', { name: '变量' })).toHaveAttribute('aria-selected', 'true');
  expect(container.querySelector('.source-inline')).toContainElement(screen.getByRole('region', { name: '变量来源' }));
  fireEvent.click(screen.getByRole('button', { name: '关闭变量来源' }));
  expect(screen.getByRole('tab', { name: '参数' })).toHaveAttribute('aria-selected', 'true');
  await waitFor(() => expect(button).toHaveFocus());
});

it('宽屏打开后即使 WebKit 将焦点留在触发按钮，Escape 也关闭来源并归还焦点', async () => {
  const model = createModel();
  render(workbench(model));
  const button = screen.getByRole('button', { name: '变量来源' });
  fireEvent.click(button);
  act(() => button.focus());
  fireEvent.keyDown(button, { key: 'Escape' });
  expect(screen.queryByRole('region', { name: '变量来源' })).not.toBeInTheDocument();
  expect(button).toHaveAttribute('aria-expanded', 'false');
  await waitFor(() => expect(button).toHaveFocus());
  expect(model.execute).not.toHaveBeenCalled();
});

it('停靠来源内 Escape 只关闭当前来源，其他区域的 Escape 不会关闭它', () => {
  render(<>{workbench(createModel())}<button type="button">工作台外操作</button></>);
  fireEvent.click(screen.getByRole('button', { name: '变量来源' }));
  fireEvent.keyDown(screen.getByRole('button', { name: '工作台外操作' }), { key: 'Escape' });
  expect(screen.getByRole('region', { name: '变量来源' })).toBeInTheDocument();
  fireEvent.keyDown(screen.getByRole('heading', { name: '变量来源' }), { key: 'Escape' });
  expect(screen.queryByRole('region', { name: '变量来源' })).not.toBeInTheDocument();
});

it('Escape 优先关闭正文搜索或请求菜单，随后才关闭来源', () => {
  const model = createModel();
  model.request = { ...model.request!, bodyType: 'json', body: '{"id": 1}' };
  const { container } = render(workbench(model));
  fireEvent.click(screen.getByRole('button', { name: '查找请求体' }));
  const search = screen.getByRole('searchbox', { name: '搜索请求体' });
  fireEvent.click(screen.getByRole('button', { name: '变量来源' }));
  act(() => search.focus());
  fireEvent.keyDown(search, { key: 'Escape' });
  expect(screen.queryByRole('searchbox', { name: '搜索请求体' })).not.toBeInTheDocument();
  expect(screen.getByRole('region', { name: '变量来源' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '超时 30s' }));
  const timeout = screen.getByLabelText('超时时间（毫秒）');
  act(() => timeout.focus());
  expect(container.querySelector('details.request-menu')).toHaveAttribute('open');
  fireEvent.keyDown(timeout, { key: 'Escape' });
  expect(container.querySelector('details.request-menu')).not.toHaveAttribute('open');
  expect(screen.getByRole('region', { name: '变量来源' })).toBeInTheDocument();
  fireEvent.keyDown(screen.getByLabelText('更多请求操作'), { key: 'Escape' });
  expect(screen.queryByRole('region', { name: '变量来源' })).not.toBeInTheDocument();
});

it('超时入口留焦时 Escape 先关闭菜单，第二次才关闭来源', async () => {
  const user = userEvent.setup();
  const { container } = render(workbench(createModel()));
  await user.click(screen.getByRole('button', { name: '变量来源' }));
  const timeoutTrigger = screen.getByRole('button', { name: '超时 30s' });
  await user.click(timeoutTrigger);
  expect(timeoutTrigger).toHaveFocus();
  expect(container.querySelector('details.request-menu')).toHaveAttribute('open');
  await user.keyboard('{Escape}');
  expect(container.querySelector('details.request-menu')).not.toHaveAttribute('open');
  expect(screen.getByRole('region', { name: '变量来源' })).toBeInTheDocument();
  expect(screen.getByLabelText('更多请求操作')).toHaveFocus();
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('region', { name: '变量来源' })).not.toBeInTheDocument();
});

it('原生点击超时后仍将焦点留在来源标题时，Escape 也先关闭菜单', async () => {
  const user = userEvent.setup();
  const { container } = render(workbench(createModel()));
  await user.click(screen.getByRole('button', { name: '变量来源' }));
  const heading = screen.getByRole('heading', { name: '变量来源' });
  await user.click(screen.getByRole('button', { name: '超时 30s' }));
  expect(container.querySelector('details.request-menu')).toHaveAttribute('open');
  act(() => heading.focus());
  await user.keyboard('{Escape}');
  expect(container.querySelector('details.request-menu')).not.toHaveAttribute('open');
  expect(screen.getByRole('region', { name: '变量来源' })).toBeInTheDocument();
  expect(screen.getByLabelText('更多请求操作')).toHaveFocus();
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('region', { name: '变量来源' })).not.toBeInTheDocument();
});

it('已消费的 Escape 与打开的模态对话框不会触发来源兜底关闭', () => {
  const model = createModel();
  const { rerender } = render(<>{workbench(model)}</>);
  const trigger = screen.getByRole('button', { name: '变量来源' });
  fireEvent.click(trigger);
  const path = screen.getByLabelText('接口路径');
  const consume = (event: Event) => event.preventDefault();
  path.addEventListener('keydown', consume);
  fireEvent.keyDown(path, { key: 'Escape' });
  expect(screen.getByRole('region', { name: '变量来源' })).toBeInTheDocument();
  path.removeEventListener('keydown', consume);
  rerender(<>{workbench(model)}<dialog open aria-label="命令面板"><button type="button">模态内容</button></dialog></>);
  fireEvent.keyDown(screen.getByRole('button', { name: '模态内容' }), { key: 'Escape' });
  fireEvent.keyDown(trigger, { key: 'Escape' });
  fireEvent.keyDown(screen.getByRole('heading', { name: '变量来源' }), { key: 'Escape' });
  expect(screen.getByRole('region', { name: '变量来源' })).toBeInTheDocument();
});

it('标题下一帧重新聚焦可修正原生点击默认焦点，但不抢回主动进入编辑区的焦点', () => {
  const frames: FrameRequestCallback[] = [];
  vi.stubGlobal('requestAnimationFrame', vi.fn((callback: FrameRequestCallback) => { frames.push(callback); return frames.length; }));
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  render(workbench(createModel()));
  const trigger = screen.getByRole('button', { name: '变量来源' });
  const path = screen.getByLabelText('接口路径');
  act(() => path.focus());
  fireEvent.click(trigger);
  const heading = screen.getByRole('heading', { name: '变量来源' });
  expect(heading).toHaveFocus();
  act(() => trigger.focus());
  act(() => frames.shift()?.(0));
  expect(heading).toHaveFocus();
  fireEvent.click(screen.getByRole('button', { name: '关闭变量来源' }));
  act(() => { while (frames.length) frames.shift()?.(0); });
  fireEvent.click(trigger);
  act(() => path.focus());
  act(() => frames.shift()?.(0));
  expect(path).toHaveFocus();
});

it('来源容器随实际工作区迁移，不重复挂载，也不以打开后的剩余宽度来切换断点', () => {
  const { container } = render(workbench(createModel()));
  fireEvent.click(screen.getByRole('button', { name: '变量来源' }));
  expect(container.querySelector('.request-source-layout')).toHaveAttribute('data-source-open', 'true');
  act(() => { workWidth = 890; resize?.([], {} as ResizeObserver); });
  expect(screen.getAllByRole('region', { name: '变量来源' })).toHaveLength(1);
  expect(container.querySelector('.request-source-layout')).toHaveAttribute('data-source-open', 'false');
  expect(container.querySelector('.source-inline')).toBeInTheDocument();
  act(() => { workWidth = 900; resize?.([], {} as ResizeObserver); });
  expect(screen.getAllByRole('region', { name: '变量来源' })).toHaveLength(1);
  expect(container.querySelector('.source-inspector-slot')).toContainElement(screen.getByRole('region', { name: '变量来源' }));
  expect(screen.getByRole('tab', { name: '参数' })).toHaveAttribute('aria-selected', 'true');
});

it('无有效来源或配置已过期时隐藏旧值，只有明确生成动作调用脱敏预览', () => {
  const execute = vi.fn();
  const { rerender } = render(workbench(createModel({ preview: null, execute })));
  fireEvent.click(screen.getByRole('button', { name: '变量来源' }));
  expect(screen.getByText('尚无有效预览，请生成脱敏预览。')).toBeVisible();
  expect(execute).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: '生成脱敏预览' }));
  expect(execute).toHaveBeenCalledExactlyOnceWith(true);
  rerender(workbench(createModel({ preview: null, previewStale: true, execute })));
  expect(screen.getByText('配置已变化，请重新预览。')).toBeVisible();
  expect(screen.queryByText('u_1001')).not.toBeInTheDocument();
});

it('无地址绑定时仍能查看来源空态，但不能发起原生预览', () => {
  const model = createModel();
  model.workspace.bindings = [];
  render(workbench(model));
  fireEvent.click(screen.getByRole('button', { name: '变量来源' }));
  expect(screen.getByRole('button', { name: '生成脱敏预览' })).toBeDisabled();
  expect(within(screen.getByRole('region', { name: '变量来源' })).getByText('当前环境尚未启用地址绑定。')).toBeVisible();
});

it('没有环境时窄窗的只读来源仍能关闭，编辑禁用不影响关闭动作', () => {
  workWidth = 800;
  render(workbench(createModel({ environment: undefined, preview: null })));
  fireEvent.click(screen.getByRole('button', { name: '变量来源' }));
  expect(screen.getByRole('button', { name: '生成脱敏预览' })).toBeDisabled();
  expect(screen.getByRole('button', { name: '关闭变量来源' })).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: '关闭变量来源' }));
  expect(screen.queryByRole('region', { name: '变量来源' })).not.toBeInTheDocument();
  expect(screen.getByRole('tab', { name: '参数' })).toHaveAttribute('aria-selected', 'true');
});

it('来源获得焦点时缩窄窗口迁移到页签并保持标题焦点', () => {
  render(workbench(createModel()));
  fireEvent.click(screen.getByRole('button', { name: '变量来源' }));
  expect(screen.getByRole('heading', { name: '变量来源' })).toHaveFocus();
  act(() => { workWidth = 800; resize?.([], {} as ResizeObserver); });
  expect(screen.getByRole('tab', { name: '变量' })).toHaveAttribute('aria-selected', 'true');
  expect(screen.getByRole('heading', { name: '变量来源' })).toHaveFocus();
});

it('用户已返回主编辑区时缩窄窗口收起来源，保留原页签和输入焦点', () => {
  render(workbench(createModel()));
  fireEvent.click(screen.getByRole('button', { name: '变量来源' }));
  const path = screen.getByLabelText('接口路径');
  act(() => path.focus());
  expect(path).toHaveFocus();
  act(() => { workWidth = 800; resize?.([], {} as ResizeObserver); });
  expect(screen.queryByRole('region', { name: '变量来源' })).not.toBeInTheDocument();
  expect(screen.getByRole('tab', { name: '参数' })).toHaveAttribute('aria-selected', 'true');
  expect(path).toHaveFocus();
  expect(screen.getByRole('button', { name: '变量来源' })).toHaveAttribute('aria-expanded', 'false');
});

it('参数引用有明确来源按钮，定位目标而不劫持输入或自动执行', () => {
  const model = createModel();
  model.request!.query[0].value = '{{   }}{{ customer_id }}';
  render(workbench(model));
  fireEvent.click(screen.getByLabelText('参数值1'));
  expect(screen.queryByRole('region', { name: '变量来源' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '查看参数1变量来源' }));
  expect(screen.getByText('customer_id', { selector: '.source-variable-title code' }).closest('.source-variable')).toHaveAttribute('data-selected', 'true');
  expect(model.execute).not.toHaveBeenCalled();
});

it('窄窗来源打开时通过正文类型或查找切回正文会一致关闭来源状态', () => {
  workWidth = 800;
  const model = createModel();
  model.request = { ...model.request!, bodyType: 'json', body: '{"id": 1}' };
  render(workbench(model));
  fireEvent.click(screen.getByRole('button', { name: '变量来源' }));
  fireEvent.focus(screen.getByLabelText('正文类型'));
  expect(screen.getByRole('tab', { name: 'Body' })).toHaveAttribute('aria-selected', 'true');
  expect(screen.getByRole('button', { name: '变量来源' })).toHaveAttribute('aria-expanded', 'false');
  expect(screen.queryByRole('region', { name: '变量来源' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '变量来源' }));
  fireEvent.keyDown(screen.getByRole('region', { name: '请求编辑' }), { key: 'f', ctrlKey: true });
  expect(screen.getByRole('tab', { name: 'Body' })).toHaveAttribute('aria-selected', 'true');
  expect(screen.getByRole('button', { name: '变量来源' })).toHaveAttribute('aria-expanded', 'false');
  expect(screen.getByRole('searchbox', { name: '搜索请求体' })).toBeVisible();
});

it('窄窗查看来源后返回正文保留同一个编辑器实例与草稿', async () => {
  workWidth = 800;
  const model = createModel();
  model.request = { ...model.request!, bodyType: 'json', body: '{"id": 1}' };
  const { container } = render(workbench(model));
  await waitFor(() => expect(container.querySelector('.cm-editor')).toBeInTheDocument());
  const editor = container.querySelector('.cm-editor');
  fireEvent.click(screen.getByRole('button', { name: '变量来源' }));
  expect(container.querySelector('.cm-editor')).toBe(editor);
  expect(screen.getByRole('tab', { name: '变量' })).toHaveAttribute('aria-selected', 'true');
  fireEvent.click(screen.getByRole('button', { name: '关闭变量来源' }));
  expect(container.querySelector('.cm-editor')).toBe(editor);
  expect(screen.getByRole('tab', { name: 'Body' })).toHaveAttribute('aria-selected', 'true');
});

it('发送、运行与申请取消使用文字，申请取消后不能重复取消', () => {
  const model = createModel();
  const { rerender } = render(workbench(model));
  expect(screen.getByRole('button', { name: '发送请求' })).toHaveTextContent(/^发送$/);
  const execution = { id: 'e', requestId: model.request!.id, environment: '开发环境', requestName: '查询', running: true };
  rerender(workbench(createModel({ execution })));
  expect(screen.getByRole('button', { name: '取消请求' })).toHaveTextContent(/^取消$/);
  rerender(workbench(createModel({ execution: { ...execution, cancelRequested: true } })));
  expect(screen.getByRole('button', { name: '取消中' })).toHaveTextContent(/^取消中$/);
  expect(screen.getByRole('button', { name: '取消中' })).toBeDisabled();
});
