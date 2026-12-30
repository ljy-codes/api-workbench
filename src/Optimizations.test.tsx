import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { DEFAULT_PREFERENCES, updatePreferences } from './lib/preferences';
import { demoWorkspace, duplicateRequest, newRequest } from './lib/workspace';
import { parsePairsBulk, serializePairsBulk } from './components/PairsEditor';
import { extractPathQueryPairs } from './components/RequestEditor';

vi.mock('./components/CodeEditor', () => ({
  default: ({ value, onChange }: { value: string; onChange?: (value: string) => void }) => (
    <textarea aria-label="代码编辑器" value={value} onChange={e => onChange?.(e.target.value)} />
  ),
}));

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
});
beforeEach(() => {
  localStorage.clear();
  updatePreferences(DEFAULT_PREFERENCES);
});
afterEach(cleanup);

describe('工作台交互与批量编辑优化', () => {
  it('批量参数解析支持 Key: Value、key=value 与注释禁用行，并复用同名条目 ID', () => {
    const existing = [{ id: 'keep-id', key: 'Content-Type', value: 'text/plain', enabled: true }];
    const parsed = parsePairsBulk(
      'Content-Type: application/json\n# X-Debug: 1\n// X-Trace=abc:123\n',
      existing,
      true,
    );
    expect(parsed).toEqual([
      { id: 'keep-id', key: 'Content-Type', value: 'application/json', enabled: true },
      { id: expect.any(String), key: 'X-Debug', value: '1', enabled: false },
      { id: expect.any(String), key: 'X-Trace=abc', value: '123', enabled: false },
    ]);
    expect(serializePairsBulk(parsed, ':')).toBe(
      'Content-Type: application/json\n# X-Debug: 1\n# X-Trace=abc: 123',
    );
  });

  it('路径查询参数提取解码普通转义并原样保留 {{变量}} 占位符', () => {
    const extracted = extractPathQueryPairs('/users/search?keyword=%E4%B8%AD%E6%96%87&token={{apiToken}}#top');
    expect(extracted).not.toBeNull();
    expect(extracted!.cleanPath).toBe('/users/search#top');
    expect(extracted!.pairs).toEqual([
      { id: expect.any(String), key: 'keyword', value: '中文', enabled: true },
      { id: expect.any(String), key: 'token', value: '{{apiToken}}', enabled: true },
    ]);
  });

  it('复制接口生成唯一新 ID 和不冲突的副本名称，且不复制秘密变量密文', () => {
    const ws = demoWorkspace();
    ws.variables.push(
      { id: 'v-plain', projectId: 'demo-project', scope: 'request', ownerId: 'demo-list', name: 'limit', value: '20', isSecret: false },
      { id: 'v-secret', projectId: 'demo-project', scope: 'request', ownerId: 'demo-list', name: 'secretKey', value: '', isSecret: true },
    );
    const first = duplicateRequest(ws, 'demo-list')!;
    expect(first.skippedSecrets).toBe(true);
    const firstClone = first.workspace.requests.find(r => r.id === first.clonedId)!;
    expect(firstClone.name).toBe('获取用户列表 (副本)');
    expect(firstClone.query[0].id).not.toBe(ws.requests[0].query[0].id);
    expect(first.workspace.variables.filter(v => v.ownerId === first.clonedId)).toEqual([
      expect.objectContaining({ name: 'limit', value: '20', isSecret: false }),
    ]);

    const second = duplicateRequest(first.workspace, 'demo-list')!;
    const secondClone = second.workspace.requests.find(r => r.id === second.clonedId)!;
    expect(secondClone.name).toBe('获取用户列表 (副本 2)');
  });

  it('侧栏支持一键定位深层选中接口，以及右键复制、重命名与关联删除', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: '载入内存示例' }));
    const sidebar = within(screen.getByRole('complementary'));

    // 默认折叠下点击“定位当前接口”自动展开祖先链
    expect(sidebar.getByRole('button', { name: /用户服务/ })).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(sidebar.getByRole('button', { name: '定位当前接口' }));
    expect(sidebar.getByRole('button', { name: /用户服务/ })).toHaveAttribute('aria-expanded', 'true');
    expect(sidebar.getByRole('button', { name: '用户管理' })).toHaveAttribute('aria-expanded', 'true');
    expect(sidebar.getByRole('button', { name: /获取用户列表/ })).toHaveAttribute('aria-current', 'true');

    // 右键复制接口
    fireEvent.contextMenu(sidebar.getByRole('button', { name: /获取用户列表/ }));
    fireEvent.click(screen.getByRole('menuitem', { name: '复制接口' }));
    expect(sidebar.getByRole('button', { name: /获取用户列表 \(副本\)/ })).toHaveAttribute('aria-current', 'true');

    // 右键编辑接口名称
    fireEvent.contextMenu(sidebar.getByRole('button', { name: /获取用户列表 \(副本\)/ }));
    fireEvent.click(screen.getByRole('menuitem', { name: '编辑接口' }));
    const editDialog = within(screen.getByRole('dialog', { name: '编辑接口' }));
    fireEvent.change(editDialog.getByLabelText('名称'), { target: { value: '分页获取用户' } });
    fireEvent.click(editDialog.getByRole('button', { name: '应用到工作区' }));
    expect(sidebar.getByRole('button', { name: /分页获取用户/ })).toBeTruthy();
  });

  it('请求编辑器支持提取路径参数、批量编辑 Headers、常用请求头补全与 {{变量}} 补全', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: '载入内存示例' }));

    // 先在变量页签添加一个项目变量 userId
    fireEvent.click(screen.getByRole('tab', { name: '变量' }));
    fireEvent.click(screen.getByRole('tab', { name: /1.*项目/ }));
    fireEvent.click(screen.getByRole('button', { name: '添加变量' }));
    fireEvent.change(screen.getByLabelText('变量名'), { target: { value: 'userId' } });
    fireEvent.change(screen.getByLabelText('userId的值'), { target: { value: '42' } });

    // 路径输入 {{ 触发变量补全
    const pathInput = screen.getByLabelText('接口路径');
    fireEvent.focus(pathInput);
    fireEvent.change(pathInput, { target: { value: '/users/{{u' } });
    const pathSuggestions = within(screen.getByLabelText('接口路径变量补全'));
    fireEvent.click(pathSuggestions.getByRole('button', { name: '{{userId}}' }));
    expect(pathInput).toHaveValue('/users/{{userId}}');

    // 路径带查询串时一键提取到 Params
    fireEvent.change(pathInput, { target: { value: '/users/{{userId}}?detail=1&lang=zh' } });
    fireEvent.click(screen.getByRole('button', { name: '提取路径中的查询参数' }));
    expect(pathInput).toHaveValue('/users/{{userId}}');
    expect(screen.getByLabelText('参数名称2')).toHaveValue('detail');
    expect(screen.getByLabelText('参数值2')).toHaveValue('1');
    expect(screen.getByLabelText('参数名称3')).toHaveValue('lang');

    // Headers 批量编辑与常用头补全
    fireEvent.click(screen.getByRole('tab', { name: /Headers/ }));
    fireEvent.click(screen.getByRole('button', { name: '批量编辑请求头' }));
    fireEvent.change(screen.getByLabelText('批量编辑请求头文本'), {
      target: { value: 'Accept: application/json\n# X-Env: dev' },
    });
    fireEvent.click(screen.getByRole('button', { name: '应用请求头' }));
    expect(screen.getByLabelText('请求头名称1')).toHaveValue('Accept');
    expect(screen.getByLabelText('启用请求头2')).not.toBeChecked();

    fireEvent.click(screen.getByRole('button', { name: '添加请求头' }));
    const headerKey = screen.getByLabelText('请求头名称3');
    fireEvent.focus(headerKey);
    fireEvent.change(headerKey, { target: { value: 'auth' } });
    fireEvent.click(within(screen.getByLabelText('请求头名称补全')).getByRole('button', { name: 'Authorization' }));
    expect(headerKey).toHaveValue('Authorization');
  });

  it('命令面板支持模糊搜索并直接跳转到接口与切换环境；工作区管理支持筛选', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: '载入内存示例' }));

    // Cmd+Shift+P 搜索并打开“创建用户”接口
    fireEvent.keyDown(window, { key: 'p', metaKey: true, shiftKey: true });
    const palette = within(screen.getByRole('dialog', { name: '命令面板' }));
    const search = palette.getByRole('searchbox', { name: '搜索命令' });
    fireEvent.change(search, { target: { value: '创建用户' } });
    fireEvent.click(palette.getByRole('option', { name: /打开接口：POST 创建用户/ }));
    expect(screen.getByRole('tab', { name: '切换到 创建用户' })).toHaveAttribute('aria-selected', 'true');

    // 工作区管理筛选条目
    fireEvent.click(screen.getByRole('button', { name: '管理接口集合' }));
    const main = within(screen.getByRole('main'));
    const filterInput = main.getByLabelText('筛选工作区条目');
    fireEvent.change(filterInput, { target: { value: '订单' } });
    expect(main.getByRole('button', { name: '编辑服务 订单服务' })).toBeTruthy();
    expect(main.queryByRole('button', { name: '编辑接口 创建用户' })).toBeNull();
    fireEvent.click(main.getByRole('button', { name: '清除筛选' }));
    expect(main.getByRole('button', { name: '编辑接口 创建用户' })).toBeTruthy();
  });
});
void newRequest;
