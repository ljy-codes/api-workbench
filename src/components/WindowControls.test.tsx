import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WindowControls } from './WindowControls';

const native = vi.hoisted(() => ({
  minimize: vi.fn().mockResolvedValue(undefined),
  toggleMaximize: vi.fn().mockResolvedValue(undefined),
  close: vi.fn().mockResolvedValue(undefined),
  isMaximized: vi.fn(),
  onResized: vi.fn(),
  unlisten: vi.fn(),
}));
const state = vi.hoisted(() => ({ resize: undefined as (() => void) | undefined }));

vi.mock('@tauri-apps/api/window', () => ({ getCurrentWindow: () => native }));
vi.mock('../lib/ipc', () => ({ desktop: true }));

beforeEach(() => {
  vi.clearAllMocks();
  state.resize = undefined;
  native.minimize.mockResolvedValue(undefined);
  native.toggleMaximize.mockResolvedValue(undefined);
  native.close.mockResolvedValue(undefined);
  native.isMaximized.mockResolvedValue(false);
  native.onResized.mockImplementation(async (listener: () => void) => {
    state.resize = listener;
    return native.unlisten;
  });
});
afterEach(cleanup);

describe('桌面窗口控制', () => {
  it('分别调用最小化、最大化和关闭窗口能力', async () => {
    await act(async () => { render(<WindowControls />); });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '最小化窗口' }));
      fireEvent.click(screen.getByRole('button', { name: '最大化窗口' }));
      fireEvent.click(screen.getByRole('button', { name: '关闭窗口' }));
    });
    expect(native.minimize).toHaveBeenCalledTimes(1);
    expect(native.toggleMaximize).toHaveBeenCalledTimes(1);
    expect(native.close).toHaveBeenCalledTimes(1);
  });

  it('启动时读取真实最大化状态，显示还原图标和提示', async () => {
    native.isMaximized.mockResolvedValue(true);
    await act(async () => { render(<WindowControls />); });
    const restore = screen.getByRole('button', { name: '还原窗口' });
    expect(restore).toHaveAttribute('title', '还原');
    expect(restore.querySelector('.lucide-copy')).toBeTruthy();
    expect(screen.queryByRole('button', { name: '最大化窗口' })).toBeNull();
  });

  it('系统改变窗口状态时同步图标和可访问名称', async () => {
    await act(async () => { render(<WindowControls />); });
    expect(screen.getByRole('button', { name: '最大化窗口' })).toHaveAttribute('title', '最大化');
    native.isMaximized.mockResolvedValue(true);
    await act(async () => { state.resize?.(); });
    expect(screen.getByRole('button', { name: '还原窗口' })).toHaveAttribute('title', '还原');
    native.isMaximized.mockResolvedValue(false);
    await act(async () => { state.resize?.(); });
    expect(screen.getByRole('button', { name: '最大化窗口' }).querySelector('.lucide-square')).toBeTruthy();
  });

  it('点击最大化和还原后主动核对状态，无需等待 resize 事件', async () => {
    let maximized = false;
    native.isMaximized.mockImplementation(async () => maximized);
    native.toggleMaximize.mockImplementation(async () => { maximized = !maximized; });
    await act(async () => { render(<WindowControls />); });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: '最大化窗口' })); });
    expect(screen.getByRole('button', { name: '还原窗口' })).toBeTruthy();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: '还原窗口' })); });
    expect(screen.getByRole('button', { name: '最大化窗口' })).toBeTruthy();
    expect(native.toggleMaximize).toHaveBeenCalledTimes(2);
  });

  it('较早的状态读取晚到时，不覆盖系统窗口变化后的状态', async () => {
    let resolveInitial!: (maximized: boolean) => void;
    native.isMaximized.mockImplementationOnce(() => new Promise<boolean>(resolve => { resolveInitial = resolve; }));
    await act(async () => { render(<WindowControls />); });
    native.isMaximized.mockResolvedValue(true);
    await act(async () => { state.resize?.(); });
    expect(screen.getByRole('button', { name: '还原窗口' })).toBeTruthy();
    await act(async () => { resolveInitial(false); });
    expect(screen.getByRole('button', { name: '还原窗口' })).toBeTruthy();
  });

  it('卸载时释放窗口事件监听', async () => {
    const view = render(<WindowControls />);
    await act(async () => {});
    view.unmount();
    expect(native.unlisten).toHaveBeenCalledTimes(1);
  });

  it('监听注册在卸载后才完成时仍立即释放', async () => {
    let finishRegistration!: (stop: () => void) => void;
    native.onResized.mockImplementationOnce(() => new Promise<() => void>(resolve => { finishRegistration = resolve; }));
    const view = render(<WindowControls />);
    view.unmount();
    await act(async () => { finishRegistration(native.unlisten); });
    expect(native.unlisten).toHaveBeenCalledTimes(1);
  });

  it('原生读取、监听和窗口操作失败时不产生未处理拒绝', async () => {
    native.isMaximized.mockRejectedValue(new Error('window unavailable'));
    native.onResized.mockRejectedValue(new Error('window unavailable'));
    native.minimize.mockRejectedValue(new Error('window unavailable'));
    native.toggleMaximize.mockRejectedValue(new Error('window unavailable'));
    native.close.mockRejectedValue(new Error('window unavailable'));
    await act(async () => { render(<WindowControls />); });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '最小化窗口' }));
      fireEvent.click(screen.getByRole('button', { name: '最大化窗口' }));
      fireEvent.click(screen.getByRole('button', { name: '关闭窗口' }));
    });
    expect(screen.getByRole('button', { name: '最大化窗口' })).toBeEnabled();
    expect(native.unlisten).not.toHaveBeenCalled();
  });
});
