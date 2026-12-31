import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import App from './App';

afterEach(cleanup);
it('主导航可直接在右侧工作区打开和切换请求时间线，页面内快捷键不触发网络请求', async () => {
  const network = vi.spyOn(globalThis, 'fetch');
  render(<App />);
  const nav = screen.getByRole('navigation', { name: '主导航' });
  expect(nav.querySelector('[aria-label="变量配置"]')).toBeNull();
  expect(nav.querySelector('[aria-label="工作区管理"]')).toBeNull();
  const button = screen.getByRole('button', { name: '请求时间线' });
  fireEvent.click(button);
  const page = await screen.findByRole('region', { name: '请求时间线' });
  expect(screen.queryByRole('dialog', { name: '请求时间线' })).toBeNull();
  expect(button.getAttribute('aria-current')).toBe('page');
  expect(document.querySelector('.sidebar-container')?.hasAttribute('hidden')).toBe(true);
  expect(page.textContent).toContain('还没有执行记录');
  fireEvent.keyDown(window, { key: 'Enter', ctrlKey: true });
  fireEvent.click(screen.getByRole('button', { name: '接口工作台' }));
  expect(screen.queryByRole('region', { name: '请求时间线' })).toBeNull();
  expect(document.querySelector('.sidebar-container')?.hasAttribute('hidden')).toBe(false);
  expect(network).not.toHaveBeenCalled();
  network.mockRestore();
});
