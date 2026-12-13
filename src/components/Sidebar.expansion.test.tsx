import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, expect, it, vi } from 'vitest';
import { demoWorkspace, newRequest } from '../lib/workspace';
import { Sidebar } from './Sidebar';

afterEach(cleanup);

it('服务和所有层级目录默认折叠，已有选中接口不会自动展开祖先', () => {
  const workspace = demoWorkspace();
  workspace.folders.push({ id: 'nested', serviceId: 'demo-users', parentId: 'demo-folder', name: '子目录' });
  const onSelect = vi.fn();
  render(<Sidebar workspace={workspace} selectedId="demo-list" onSelect={onSelect} onManage={vi.fn()} />);

  expect(screen.getByRole('button', { name: /用户服务/ })).toHaveAttribute('aria-expanded', 'false');
  expect(screen.getByRole('button', { name: /订单服务/ })).toHaveAttribute('aria-expanded', 'false');
  expect(screen.queryByRole('button', { name: '用户管理' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /用户服务/ }));
  expect(screen.getByRole('button', { name: '用户管理' })).toHaveAttribute('aria-expanded', 'false');
  expect(screen.queryByRole('button', { name: /获取用户列表/ })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: '用户管理' }));
  expect(screen.getByRole('button', { name: '子目录' })).toHaveAttribute('aria-expanded', 'false');
  expect(screen.getByRole('button', { name: /获取用户列表/ })).toHaveAttribute('aria-current', 'true');
  expect(onSelect).not.toHaveBeenCalled();
});

it('同一项目的服务与目录异步加载后仍默认折叠', () => {
  const workspace = demoWorkspace();
  const props = { selectedId: 'demo-list', onSelect: vi.fn(), onManage: vi.fn() };
  const { rerender } = render(<Sidebar {...props} workspace={{ ...workspace, services: [], folders: [], requests: [] }} />);
  expect(screen.queryByRole('button', { name: /用户服务/ })).toBeNull();

  rerender(<Sidebar {...props} workspace={workspace} />);
  expect(screen.getByRole('button', { name: /用户服务/ })).toHaveAttribute('aria-expanded', 'false');
  fireEvent.click(screen.getByRole('button', { name: /用户服务/ }));
  expect(screen.getByRole('button', { name: '用户管理' })).toHaveAttribute('aria-expanded', 'false');
  expect(props.onSelect).not.toHaveBeenCalled();
});

it('同项目的数据、环境和选中接口更新保留手工展开状态', () => {
  const workspace = demoWorkspace();
  const props = { onSelect: vi.fn(), onManage: vi.fn() };
  const { rerender } = render(<Sidebar {...props} workspace={workspace} selectedId="demo-list" />);
  fireEvent.click(screen.getByRole('button', { name: /用户服务/ }));
  fireEvent.click(screen.getByRole('button', { name: '用户管理' }));

  rerender(<Sidebar {...props} selectedId="demo-create" workspace={{
    ...workspace,
    revision: workspace.revision + 1,
    projects: workspace.projects.map(project => ({ ...project, activeEnvironmentId: 'demo-prod' })),
    requests: workspace.requests.map(request => ({ ...request, body: '修改后的草稿' })),
  }} />);
  expect(screen.getByRole('button', { name: /用户服务/ })).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByRole('button', { name: '用户管理' })).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByRole('button', { name: /订单服务/ })).toHaveAttribute('aria-expanded', 'false');
  expect(screen.getByRole('button', { name: 'POST 创建用户' })).toHaveAttribute('aria-current', 'true');
  expect(screen.getByText('生产环境')).toBeTruthy();
  expect(props.onSelect).not.toHaveBeenCalled();
});

it('新增服务和目录默认折叠，并保留已有目录的手工展开', () => {
  const workspace = demoWorkspace();
  const props = { selectedId: 'demo-list', onSelect: vi.fn(), onManage: vi.fn() };
  const { rerender } = render(<Sidebar {...props} workspace={workspace} />);
  fireEvent.click(screen.getByRole('button', { name: /用户服务/ }));
  fireEvent.click(screen.getByRole('button', { name: '用户管理' }));

  rerender(<Sidebar {...props} workspace={{
    ...workspace,
    services: [...workspace.services, { id: 'new-service', projectId: workspace.activeProjectId!, name: '新服务' }],
    folders: [...workspace.folders,
      { id: 'new-root', serviceId: 'demo-users', parentId: null, name: '新目录' },
      { id: 'new-nested', serviceId: 'demo-users', parentId: 'demo-folder', name: '新子目录' },
    ],
  }} />);
  expect(screen.getByRole('button', { name: /新服务/ })).toHaveAttribute('aria-expanded', 'false');
  expect(screen.getByRole('button', { name: '新目录' })).toHaveAttribute('aria-expanded', 'false');
  expect(screen.getByRole('button', { name: '新子目录' })).toHaveAttribute('aria-expanded', 'false');
  expect(screen.getByRole('button', { name: '用户管理' })).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByRole('button', { name: /获取用户列表/ })).toBeTruthy();
});

it('切换项目清空搜索和展开状态，返回项目时仍从折叠开始', () => {
  const workspace = demoWorkspace();
  workspace.projects.push({ id: 'other-project', name: '另一项目', activeEnvironmentId: null });
  workspace.services.push({ id: 'other-service', projectId: 'other-project', name: '另一服务' });
  workspace.folders.push({ id: 'other-folder', serviceId: 'other-service', parentId: null, name: '另一目录' });
  const props = { selectedId: 'demo-list', onSelect: vi.fn(), onManage: vi.fn() };
  const { rerender } = render(<Sidebar {...props} workspace={workspace} />);
  fireEvent.click(screen.getByRole('button', { name: /用户服务/ }));
  fireEvent.click(screen.getByRole('button', { name: '用户管理' }));
  fireEvent.change(screen.getByLabelText('搜索接口'), { target: { value: '用户' } });

  rerender(<Sidebar {...props} workspace={{ ...workspace, activeProjectId: 'other-project' }} />);
  expect(screen.getByLabelText('搜索接口')).toHaveValue('');
  expect(screen.getByRole('button', { name: /另一服务/ })).toHaveAttribute('aria-expanded', 'false');
  expect(screen.queryByRole('button', { name: '另一目录' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /另一服务/ }));
  fireEvent.click(screen.getByRole('button', { name: '另一目录' }));
  rerender(<Sidebar {...props} workspace={workspace} />);
  expect(screen.getByRole('button', { name: /用户服务/ })).toHaveAttribute('aria-expanded', 'false');
  expect(screen.queryByRole('button', { name: '用户管理' })).toBeNull();
  expect(props.onSelect).not.toHaveBeenCalled();
});

it('搜索临时展开匹配服务，清空后恢复原手工状态', () => {
  const props = { workspace: demoWorkspace(), selectedId: 'demo-list', onSelect: vi.fn(), onManage: vi.fn() };
  render(<Sidebar {...props} />);
  const search = screen.getByLabelText('搜索接口');
  fireEvent.change(search, { target: { value: '列表' } });
  expect(screen.getByRole('button', { name: /用户服务/ })).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByRole('button', { name: /获取用户列表/ })).toBeTruthy();
  fireEvent.change(search, { target: { value: '' } });
  expect(screen.getByRole('button', { name: /用户服务/ })).toHaveAttribute('aria-expanded', 'false');
  expect(screen.queryByRole('button', { name: /获取用户列表/ })).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: /用户服务/ }));
  fireEvent.click(screen.getByRole('button', { name: '用户管理' }));
  fireEvent.change(search, { target: { value: '列表' } });
  fireEvent.change(search, { target: { value: '' } });
  expect(screen.getByRole('button', { name: '用户管理' })).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByRole('button', { name: /获取用户列表/ })).toHaveAttribute('aria-current', 'true');
  expect(props.onSelect).not.toHaveBeenCalled();
});

it.each([false, true])('搜索期间点击展开箭头不会改写原手工状态，原展开=%s', initiallyExpanded => {
  render(<Sidebar workspace={demoWorkspace()} selectedId="demo-list" onSelect={vi.fn()} onManage={vi.fn()} />);
  if (initiallyExpanded) {
    fireEvent.click(screen.getByRole('button', { name: /用户服务/ }));
    fireEvent.click(screen.getByRole('button', { name: '用户管理' }));
  }
  const search = screen.getByLabelText('搜索接口');
  fireEvent.change(search, { target: { value: '列表' } });
  fireEvent.click(screen.getByRole('button', { name: /用户服务/ }));
  expect(screen.getByRole('button', { name: /用户服务/ })).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByRole('button', { name: /获取用户列表/ })).toBeTruthy();
  fireEvent.change(search, { target: { value: '' } });

  expect(screen.getByRole('button', { name: /用户服务/ })).toHaveAttribute('aria-expanded', String(initiallyExpanded));
  if (initiallyExpanded) {
    expect(screen.getByRole('button', { name: '用户管理' })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', { name: /获取用户列表/ })).toHaveAttribute('aria-current', 'true');
  } else {
    expect(screen.queryByRole('button', { name: '用户管理' })).toBeNull();
    expect(screen.queryByRole('button', { name: /获取用户列表/ })).toBeNull();
  }
});

it('从搜索结果右键新建时清词并展开完整祖先链', () => {
  const workspace = demoWorkspace();
  workspace.folders.push({ id: 'nested', serviceId: 'demo-users', parentId: 'demo-folder', name: '子目录' });
  workspace.requests.push({ ...newRequest('demo-users', 'nested', 'nested-request'), name: '深层接口' });
  const onCreate = vi.fn(), onSelect = vi.fn();
  render(<Sidebar workspace={workspace} selectedId="demo-list" onSelect={onSelect} onManage={vi.fn()} onCreate={onCreate} />);
  fireEvent.change(screen.getByLabelText('搜索接口'), { target: { value: '深层接口' } });
  fireEvent.contextMenu(screen.getByRole('button', { name: 'GET 深层接口' }));
  fireEvent.click(screen.getByRole('menuitem', { name: '添加接口' }));

  expect(screen.getByLabelText('搜索接口')).toHaveValue('');
  for (const name of [/用户服务/, '用户管理', '子目录']) {
    expect(screen.getByRole('button', { name })).toHaveAttribute('aria-expanded', 'true');
  }
  expect(onCreate).toHaveBeenCalledWith({ kind: 'request', serviceId: 'demo-users', parentId: 'nested' });
  expect(onSelect).not.toHaveBeenCalled();
});
