import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Preview, ResponseData } from '../types';
import { api } from '../lib/ipc';
import { demoWorkspace } from '../lib/workspace';
import { useWorkbench } from './useWorkbench';

vi.mock('../lib/ipc', () => ({ desktop: true, api: {
  load: vi.fn(), save: vi.fn(), preview: vi.fn(), send: vi.fn(), cancel: vi.fn(),
  loadResponse: vi.fn(), saveResponse: vi.fn(),
} }));

const prepared: Preview = {
  url: 'https://example.com/users', environmentName: '开发环境', serviceName: '用户服务', isProduction: false,
  resolvedVariables: [{ name: 'token', value: '••••••', source: 'environment', isSecret: true }],
};
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(done => { resolve = done; });
  return { promise, resolve };
}
async function setup() {
  const hook = renderHook(useWorkbench);
  await waitFor(() => expect(hook.result.current.request?.id).toBe('demo-list'));
  return hook;
}
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(api.load).mockResolvedValue(demoWorkspace());
  vi.mocked(api.loadResponse).mockResolvedValue(null);
  vi.mocked(api.save).mockImplementation(async workspace => ({ ...workspace, revision: workspace.revision + 1 }));
  vi.mocked(api.preview).mockResolvedValue(prepared);
  vi.mocked(api.saveResponse).mockResolvedValue(undefined);
});
afterEach(() => { cleanup(); localStorage.clear(); });

describe('当前配置来源预览快照', () => {
  it('读取模型和重渲染不触发解析，显式预览先保存并绑定上下文', async () => {
    const { result, rerender } = await setup();
    rerender();
    expect(result.current.preview).toBeNull();
    expect(result.current.previewContext).toBeNull();
    expect(result.current.previewStale).toBe(false);
    expect(api.preview).not.toHaveBeenCalled();

    act(() => result.current.updateRequest({ path: '/draft' }));
    await act(async () => result.current.execute(true));
    expect(api.save).toHaveBeenCalledTimes(1);
    expect(api.preview).toHaveBeenCalledWith(expect.objectContaining({ request: expect.objectContaining({ path: '/draft' }) }));
    expect(result.current.preview).toEqual(prepared);
    expect(result.current.previewContext).toEqual({
      projectId: 'demo-project', requestId: 'demo-list', environmentId: 'demo-dev', generation: expect.any(Number),
    });
    expect(result.current.previewStale).toBe(false);
    expect(api.send).not.toHaveBeenCalled();
    expect(result.current.history).toEqual([]);
  });

  it.each(['请求', '服务', '绑定', '变量', '临时变量'] as const)('%s变更立即隐藏旧值，只有主动刷新才得到新快照', async kind => {
    const { result } = await setup();
    await act(async () => result.current.execute(true));
    const generation = result.current.previewContext!.generation;
    act(() => {
      if (kind === '请求') result.current.updateRequest({ body: 'changed' });
      else if (kind === '临时变量') result.current.setTemporary([{ id: 'temporary', key: 'page', value: '2', enabled: true }]);
      else result.current.mutate(workspace => ({
        ...workspace,
        ...(kind === '服务' ? { services: workspace.services.map(service => ({ ...service, auth: { kind: 'none' as const } })) } : {}),
        ...(kind === '绑定' ? { bindings: workspace.bindings.map(binding => ({ ...binding, baseUrl: 'https://example.com/changed' })) } : {}),
        ...(kind === '变量' ? { variables: [{ id: 'variable', projectId: 'demo-project', ownerId: 'demo-dev', scope: 'environment' as const, name: 'page', value: '3', isSecret: false }] } : {}),
      }));
    });
    expect(result.current.preview).toBeNull();
    expect(result.current.previewContext).toBeNull();
    expect(result.current.previewStale).toBe(true);
    expect(api.preview).toHaveBeenCalledTimes(1);
    await act(async () => result.current.execute(true));
    expect(result.current.previewContext!.generation).toBeGreaterThan(generation);
    expect(result.current.previewStale).toBe(false);
  });

  it('切接口或环境后不沿用旧快照，迟到的旧视图动作不能解析旧对象', async () => {
    const { result } = await setup();
    await act(async () => result.current.execute(true));
    const oldPreviewAction = result.current.execute;
    await act(async () => result.current.selectRequest('demo-create'));
    expect(result.current.preview).toBeNull();
    expect(result.current.previewStale).toBe(true);
    await act(async () => oldPreviewAction(true));
    expect(api.preview).toHaveBeenCalledTimes(1);

    await act(async () => result.current.execute(true));
    expect(result.current.previewContext?.requestId).toBe('demo-create');
    await act(async () => result.current.selectEnvironment('demo-prod'));
    expect(result.current.preview).toBeNull();
    expect(result.current.previewContext).toBeNull();
    expect(result.current.previewStale).toBe(true);
  });

  it('刷新失败清除此前成功值，保存失败不调用原生预览且保留草稿', async () => {
    const { result } = await setup();
    await act(async () => result.current.execute(true));
    vi.mocked(api.preview).mockRejectedValueOnce(new Error('变量缺失'));
    await act(async () => result.current.execute(true));
    expect(result.current.preview).toBeNull();
    expect(result.current.previewContext).toBeNull();
    expect(result.current.notice).toBe('变量缺失');

    act(() => result.current.updateRequest({ path: '/keep-draft' }));
    vi.mocked(api.save).mockRejectedValueOnce(new Error('保存失败'));
    await act(async () => result.current.execute(true));
    expect(api.preview).toHaveBeenCalledTimes(2);
    expect(result.current.request?.path).toBe('/keep-draft');
    expect(result.current.dirty).toBe(true);
    expect(result.current.preview).toBeNull();
    expect(api.send).not.toHaveBeenCalled();
  });

  it('保存错误在关闭通知和拒绝重载后保留，只有成功保存才清除', async () => {
    const { result } = await setup();
    act(() => result.current.updateRequest({ path: '/unsaved' }));
    vi.mocked(api.save).mockRejectedValueOnce(new Error('disk-full'));
    await act(async () => result.current.save());
    expect(result.current.saveError).toBe('disk-full');
    expect(result.current.dirty).toBe(true);
    act(() => result.current.setNotice(''));
    expect(result.current.notice).toBe('');
    expect(result.current.saveError).toBe('disk-full');
    await act(async () => result.current.load());
    expect(api.load).toHaveBeenCalledTimes(1);
    expect(result.current.saveError).toBe('disk-full');

    await act(async () => result.current.save());
    expect(result.current.saveError).toBe('');
    expect(result.current.dirty).toBe(false);
    expect(result.current.request?.path).toBe('/unsaved');
  });

  it('编辑后到达的执行结果只更新原响应，不复活旧配置来源', async () => {
    const pending = deferred<ResponseData>();
    vi.mocked(api.send).mockReturnValueOnce(pending.promise);
    const { result } = await setup();
    let sending!: Promise<void>;
    act(() => { sending = result.current.execute(); });
    await waitFor(() => expect(api.send).toHaveBeenCalledTimes(1));
    const executionId = vi.mocked(api.send).mock.calls[0][0].executionId;
    expect(result.current.preview).toEqual(prepared);
    act(() => result.current.updateRequest({ path: '/new-draft' }));
    await act(async () => {
      pending.resolve({ executionId, body: '{}', headers: [], status: 200, statusText: 'OK', sizeBytes: 2, durationMs: 1, truncated: false, environmentName: '开发环境', url: prepared.url });
      await sending;
    });
    expect(result.current.execution?.response?.executionId).toBe(executionId);
    expect(result.current.request?.path).toBe('/new-draft');
    expect(result.current.preview).toBeNull();
    expect(result.current.previewStale).toBe(true);
    expect(result.current.history[0].request.path).toBe('/users');
  });
});
