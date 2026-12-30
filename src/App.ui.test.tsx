import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { version as packageVersion } from '../package.json';
import type { Workbench, Execution } from './hooks/useWorkbench';
import { demoWorkspace } from './lib/workspace';
import { DEFAULT_PREFERENCES, updatePreferences } from './lib/preferences';

const state = vi.hoisted(() => ({ model: {} as Workbench }));
vi.mock('./hooks/useWorkbench', () => ({ useWorkbench: () => state.model }));
vi.mock('./hooks/useNativeClose', () => ({ useNativeClose: vi.fn() }));
vi.mock('./lib/ipc', () => ({ desktop: true }));
vi.mock('./components/RequestEditor', () => ({
  RequestEditor: () => {
    const [value, setValue] = useState('');
    return <input aria-label="编辑器局部草稿" value={value} onChange={e => setValue(e.target.value)} />;
  },
}));
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
});
beforeEach(() => {
  localStorage.clear();
  updatePreferences(DEFAULT_PREFERENCES);
  const workspace = demoWorkspace();
  const execution: Execution = { id: 'latest', requestId: 'demo-list', requestName: '列表', environment: '开发环境', running: false,
    response: { executionId: 'latest', status: 200, statusText: 'OK', durationMs: 1, sizeBytes: 2, body: '{}', headers: [], truncated: false, environmentName: '开发环境', url: 'https://example.test' } };
  state.model = {
    workspace, project: workspace.projects[0], environment: workspace.environments[0], request: workspace.requests[0],
    selectedId: 'demo-list', openTabs: ['demo-list'], loading: false, busy: false, dirty: false, hasRunning: false,
    execution, notice: '', confirmation: null, temporary: [], preview: null,
    save: vi.fn().mockResolvedValue(true), execute: vi.fn(), selectProject: vi.fn(), selectEnvironment: vi.fn(),
    selectRequest: vi.fn(), setNotice: vi.fn(), setConfirmation: vi.fn(), closeTab: vi.fn(),
    canRestoreClosedTab: false, restoreClosedTab: vi.fn().mockResolvedValue(false),
    confirm: vi.fn().mockResolvedValue(true), cleanData: vi.fn().mockResolvedValue(true), clearResponse: vi.fn().mockResolvedValue(undefined),
    mutate: vi.fn(),
  } as unknown as Workbench;
});
afterEach(cleanup);

describe('颜色、快捷键和环境 UI 边界', () => {
  it('正常状态回收独立流程横条，环境与保存状态位于当前请求上下文', () => {
    render(<App />);
    expect(screen.queryByRole('region', { name: '工作区状态' })).toBeNull();
    expect(screen.queryByText('PULSE')).toBeNull();
    expect(screen.getByRole('combobox', { name: '当前环境' })).toBeTruthy();
    expect(screen.getByText('已保存').closest('.request-context')).toBeTruthy();
  });

  it('配置保存失败保留持久错误与重试操作', () => {
    state.model = { ...state.model, dirty: true, saveError: '磁盘不可写' };
    render(<App />);
    expect(screen.getByText('保存失败').closest('.request-context')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('磁盘不可写');
    fireEvent.click(screen.getByRole('button', { name: '重试保存' }));
    expect(state.model.save).toHaveBeenCalledTimes(1);
  });

  it('仅当前视图以外仍有执行时显示后台提示', () => {
    state.model = { ...state.model, hasRunning: true };
    const { rerender } = render(<App />);
    expect(screen.getByText(/其他接口或会话仍有请求执行中/)).toBeTruthy();
    state.model = { ...state.model, execution: { ...state.model.execution!, running: true } };
    rerender(<App />);
    expect(screen.queryByText(/其他接口或会话仍有请求执行中/)).toBeNull();
    state.model = { ...state.model, runningCount: 2 };
    rerender(<App />);
    expect(screen.getByText(/其他接口或会话仍有请求执行中/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '环境矩阵' }));
    expect(screen.getByText(/其他接口或会话仍有请求执行中/)).toBeTruthy();
  });
  it('泊岸顶栏显示品牌且保留请求响应主区域和项目环境控制', () => {
    render(<App />);
    expect(screen.getByText('EnvDock').closest('header.topbar')).toBeTruthy();
    expect(screen.getByText(`EnvDock ${packageVersion}`).closest('footer')).toBeTruthy();
    expect(screen.queryByText('1.7.0')).toBeNull();
    expect(screen.getByRole('combobox', { name: '当前项目' })).toBeTruthy();
    expect(screen.getByRole('combobox', { name: '当前环境' })).toBeTruthy();
    expect(document.querySelector('.request-pane')).toBeTruthy();
    expect(document.querySelector('.response-panel')).toBeTruthy();
  });

  it('桌面版将窗口控制放在工作台工具栏最右侧', () => {
    render(<App />);
    const topbar = document.querySelector('header.topbar');
    const actions = topbar?.querySelector('.topbar-actions');
    const controls = topbar?.querySelector('.window-controls');
    expect(controls).toBeTruthy();
    expect(within(controls as HTMLElement).getByRole('button', { name: '最小化窗口' })).toBeTruthy();
    expect(within(controls as HTMLElement).getByRole('button', { name: '最大化窗口' })).toBeTruthy();
    expect(within(controls as HTMLElement).getByRole('button', { name: '关闭窗口' })).toBeTruthy();
    expect(actions && controls && (actions.compareDocumentPosition(controls) & Node.DOCUMENT_POSITION_FOLLOWING)).toBeTruthy();
  });

  it('底部显示作者，设置中可切换主题和布局', async () => {
    render(<App />);
    expect(screen.getByText('著作:lxs').closest('footer')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '设置' }));
    const dialog = await screen.findByRole('dialog', { name: '设置' });
    fireEvent.click(within(dialog).getByRole('button', { name: '浅色' }));
    expect(document.documentElement.dataset.theme).toBe('light');
    fireEvent.click(within(dialog).getByRole('button', { name: '布局' }));
    fireEvent.click(within(dialog).getByRole('button', { name: '左右分屏' }));
    fireEvent.click(within(dialog).getByRole('button', { name: '关闭对话框' }));
    expect(screen.getByRole('separator', { name: '请求面板宽度' })).toBeTruthy();
  });
  it('侧栏可收起和恢复，切换分屏保留编辑器输入', () => {
    render(<App />);
    fireEvent.change(screen.getByLabelText('编辑器局部草稿'), { target: { value: '保留编辑' } });
    fireEvent.click(screen.getByRole('button', { name: '收起侧栏' }));
    expect(screen.queryByRole('separator', { name: '侧栏宽度' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '展开侧栏' }));
    expect(screen.getByRole('separator', { name: '侧栏宽度' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '左右分屏' }));
    expect((screen.getByLabelText('编辑器局部草稿') as HTMLInputElement).value).toBe('保留编辑');
  });
  it('项目环境使用自定义组合框且生产标识不依赖颜色', () => {
    render(<App />);
    const project = screen.getByRole('combobox', { name: '当前项目' });
    expect(project.tagName).toBe('BUTTON');
    expect(project.querySelector('.color-dot')).toBeTruthy();
    fireEvent.click(screen.getByRole('combobox', { name: '当前环境' }));
    fireEvent.click(screen.getByRole('option', { name: /生产环境.*生产/ }));
    expect(state.model.selectEnvironment).toHaveBeenCalledWith('demo-prod');
  });
  it.each([{ ctrlKey: true, key: 's' }, { metaKey: true, key: 'S' }])('捕获保存快捷键 %j，阻止浏览器及编辑器处理', shortcut => {
    render(<App />);
    const input = screen.getByLabelText('编辑器局部草稿');
    const childHandler = vi.fn();
    input.addEventListener('keydown', childHandler);
    const event = new KeyboardEvent('keydown', { ...shortcut, bubbles: true, cancelable: true });
    act(() => input.dispatchEvent(event));
    expect(event.defaultPrevented).toBe(true);
    expect(childHandler).not.toHaveBeenCalled();
    expect(state.model.save).toHaveBeenCalledTimes(1);
  });
  it.each([{ repeat: true }, { isComposing: true }])('忽略快捷键事件 %j', extra => {
    render(<App />);
    fireEvent.keyDown(window, { key: 's', ctrlKey: true, ...extra });
    expect(state.model.save).not.toHaveBeenCalled();
  });
  it('对话框打开时 Ctrl+S 不保存但仍阻止浏览器', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: '管理接口集合' }));
    fireEvent.click(screen.getByRole('button', { name: '新建项目' }));
    const event = new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true, cancelable: true });
    act(() => screen.getByLabelText('名称').dispatchEvent(event));
    expect(event.defaultPrevented).toBe(true);
    expect(state.model.save).not.toHaveBeenCalled();
  });
  it('Ctrl/Cmd+Shift+P 打开命令面板并支持搜索', () => {
    render(<App />);
    fireEvent.keyDown(window, { key: 'p', ctrlKey: true, shiftKey: true });
    const palette = screen.getByRole('dialog', { name: '命令面板' });
    const search = within(palette).getByRole('searchbox', { name: '搜索命令' });
    expect(document.activeElement).toBe(search);
    fireEvent.change(search, { target: { value: '快捷键' } });
    expect(within(palette).getByRole('option', { name: /打开快捷键总览/ })).toBeTruthy();
  });
  it.each(['busy', 'loading'] as const)('%s 时保存快捷键不调用模型', flag => {
    state.model[flag] = true;
    render(<App />);
    fireEvent.keyDown(window, { key: 's', ctrlKey: true });
    expect(state.model.save).not.toHaveBeenCalled();
  });
  it('保留 Ctrl+Enter 发送，保存状态为已保存', () => {
    render(<App />);
    expect(screen.getByText('已保存')).toBeTruthy();
    expect(screen.queryByText('已同步')).toBeNull();
    fireEvent.keyDown(window, { key: 'Enter', ctrlKey: true });
    expect(state.model.execute).toHaveBeenCalledTimes(1);
  });
  it('清除当前响应连接模型', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: '清除当前响应' }));
    expect(state.model.clearResponse).toHaveBeenCalledTimes(1);
  });
  it('手动保存的比较基准在新执行重新挂载响应后保留，并按环境隔离', async () => {
    const { rerender } = render(<App />);
    fireEvent.change(screen.getByLabelText('响应显示格式'), { target: { value: 'compare' } });
    fireEvent.click(await screen.findByRole('button', { name: '设为对比基准' }));
    expect(screen.getByText(/基准已保存/)).toBeTruthy();
    state.model = { ...state.model, execution: { ...state.model.execution!, id: 'new-execution',
      response: { ...state.model.execution!.response!, body: '{"added":1}', executionId: 'new-execution' } } };
    rerender(<App />);
    fireEvent.change(screen.getByLabelText('响应显示格式'), { target: { value: 'compare' } });
    expect(await screen.findByText('$.added')).toBeTruthy();
    state.model = { ...state.model, environment: state.model.workspace.environments[1] };
    rerender(<App />);
    fireEvent.change(screen.getByLabelText('响应显示格式'), { target: { value: 'compare' } });
    expect(screen.getByText(/尚未设置比较基准/)).toBeTruthy();
  });
  it('相同请求和 execution id 切换环境重置编辑器及响应局部状态', () => {
    const { rerender } = render(<App />);
    fireEvent.change(screen.getByLabelText('编辑器局部草稿'), { target: { value: '旧环境临时输入' } });
    fireEvent.click(screen.getByRole('button', { name: '查找响应正文' }));
    fireEvent.change(screen.getByLabelText('搜索响应正文'), { target: { value: 'secret' } });
    fireEvent.change(screen.getByLabelText('响应显示格式'), { target: { value: 'text' } });
    fireEvent.click(screen.getByRole('tab', { name: /Headers/ }));
    state.model = { ...state.model, environment: state.model.workspace.environments[1] };
    rerender(<App />);
    expect((screen.getByLabelText('编辑器局部草稿') as HTMLInputElement).value).toBe('');
    expect(screen.queryByLabelText('搜索响应正文')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '查找响应正文' }));
    expect((screen.getByLabelText('搜索响应正文') as HTMLInputElement).value).toBe('');
    expect((screen.getByLabelText('响应显示格式') as HTMLSelectElement).value).toBe('json');
  });
  it('管理页提供维护入口，默认确认全部项目环境响应', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: '管理接口集合' }));
    const panel = screen.getByRole('region', { name: '数据清理' });
    expect(within(panel).getByText(/64 MiB/)).toBeTruthy();
    fireEvent.click(within(panel).getByRole('button', { name: '清理数据' }));
    await act(async () => {});
    expect(state.model.confirm).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringMatching(/所有项目.*所有环境/), danger: true }));
    expect(state.model.cleanData).toHaveBeenCalledWith(false);
  });
});
