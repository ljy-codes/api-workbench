import { ChevronDown, Copy, Crosshair, FolderClosed, FolderPlus, ListCollapse, Pencil, Plus, Search, Server, Trash2, Waypoints } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import type { RequestDefinition, Workspace } from '../types';
import type { EntityEditTarget } from './EntityEditor';
import './sidebar-dock.css';

type CreateTarget = { kind: 'folder' | 'request'; serviceId: string; parentId: string | null };
type NodeKind = 'service' | 'folder' | 'request';
type TreeMenu = { projectId: string | null; serviceId: string; parentId: string | null; nodeKind: NodeKind; nodeId: string; nodeName: string; x: number; y: number };

export function Sidebar({
  workspace: w, selectedId, onSelect, onManage, onCreate, onEdit, onDuplicate, onDelete, disabled = false,
}: {
  workspace: Workspace;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onManage: () => void;
  onCreate?: (target: CreateTarget) => void;
  onEdit?: (target: EntityEditTarget) => void;
  onDuplicate?: (requestId: string) => void;
  onDelete?: (kind: NodeKind, id: string, name: string) => void;
  disabled?: boolean;
}) {
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [context, setContext] = useState<TreeMenu | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const treeRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const project = w.projects.find(p => p.id === w.activeProjectId);
  const environment = w.environments.find(e => e.projectId === project?.id && e.id === project?.activeEnvironmentId);
  const term = search.trim().toLocaleLowerCase();
  const toggle = (id: string) => {
    if (term) return;
    setExpanded(prev => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  };
  const isExpanded = (id: string) => !!term || expanded.has(id);
  const services = w.services.filter(s => s.projectId === w.activeProjectId);
  const hasMenuActions = !!(onCreate || onEdit || onDuplicate || onDelete);
  const menu = !disabled && hasMenuActions && context?.projectId === w.activeProjectId
    && services.some(s => s.id === context.serviceId)
    && (!context.parentId || w.folders.some(f => f.id === context.parentId && f.serviceId === context.serviceId)) ? context : null;
  useEffect(() => {
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (disabled) return;
      const target = event.target;
      if (target instanceof HTMLElement && target.closest('input, textarea, select, [contenteditable="true"], .cm-editor')) return;
      if (event.key === '/' || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k')) {
        event.preventDefault();
        searchRef.current?.focus();
      } else if (event.key === 'Escape') {
        setSearch('');
        searchRef.current?.blur();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [disabled]);
  useEffect(() => { setContext(null); }, [w.activeProjectId, disabled]);
  useLayoutEffect(() => {
    setSearch('');
    setExpanded(new Set());
  }, [w.activeProjectId]);
  useLayoutEffect(() => {
    if (!menu || !menuRef.current) return;
    const element = menuRef.current;
    const rect = element.getBoundingClientRect();
    element.style.left = `${Math.max(8, Math.min(menu.x, window.innerWidth - rect.width - 8))}px`;
    element.style.top = `${Math.max(8, Math.min(menu.y, window.innerHeight - rect.height - 8))}px`;
    element.querySelector<HTMLButtonElement>('[role=menuitem]')?.focus({ preventScroll: true });
    const dismiss = () => setContext(null);
    const pointerDown = (event: PointerEvent) => { if (!element.contains(event.target as Node)) dismiss(); };
    const keyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); dismiss(); triggerRef.current?.focus({ preventScroll: true }); }
      else if (event.key === 'Tab') dismiss();
    };
    document.addEventListener('pointerdown', pointerDown);
    document.addEventListener('keydown', keyDown);
    window.addEventListener('scroll', dismiss, true);
    window.addEventListener('resize', dismiss);
    window.addEventListener('blur', dismiss);
    return () => {
      document.removeEventListener('pointerdown', pointerDown);
      document.removeEventListener('keydown', keyDown);
      window.removeEventListener('scroll', dismiss, true);
      window.removeEventListener('resize', dismiss);
      window.removeEventListener('blur', dismiss);
    };
  }, [menu]);
  const openMenu = (button: HTMLButtonElement, serviceId: string, parentId: string | null, nodeKind: NodeKind, nodeId: string, nodeName: string, x?: number, y?: number) => {
    if (disabled || !hasMenuActions) return;
    triggerRef.current = button;
    const rect = button.getBoundingClientRect();
    setContext({ projectId: w.activeProjectId, serviceId, parentId, nodeKind, nodeId, nodeName, x: x || rect.left, y: y || rect.bottom });
  };
  const contextHandlers = (serviceId: string, parentId: string | null, nodeKind: NodeKind, nodeId: string, nodeName: string) => ({
    onContextMenu: (event: MouseEvent<HTMLButtonElement>) => {
      if (!hasMenuActions) return;
      event.preventDefault();
      openMenu(event.currentTarget, serviceId, parentId, nodeKind, nodeId, nodeName, event.clientX, event.clientY);
    },
    onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => {
      if (hasMenuActions && (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10'))) {
        event.preventDefault();
        openMenu(event.currentTarget, serviceId, parentId, nodeKind, nodeId, nodeName);
      }
    },
  });
  const collapseAll = () => {
    setSearch('');
    setContext(null);
    setExpanded(new Set());
  };
  const selectedRequest = w.requests.find(r => r.id === selectedId && services.some(s => s.id === r.serviceId));
  const revealSelected = () => {
    if (!selectedRequest) return;
    const ancestors = new Set<string>([selectedRequest.serviceId]);
    let folderId = selectedRequest.folderId;
    while (folderId && !ancestors.has(folderId)) {
      ancestors.add(folderId);
      folderId = w.folders.find(f => f.id === folderId && f.serviceId === selectedRequest.serviceId)?.parentId ?? null;
    }
    setSearch('');
    setContext(null);
    setExpanded(prev => new Set([...prev, ...ancestors]));
    requestAnimationFrame(() => {
      const target = treeRef.current?.querySelector<HTMLElement>('[aria-current="true"]');
      if (target && typeof target.scrollIntoView === 'function') target.scrollIntoView({ block: 'nearest' });
    });
  };
  const expandMenuAncestors = (serviceId: string, startParentId: string | null) => {
    const ancestors = new Set([serviceId]);
    let parentId = startParentId;
    while (parentId && !ancestors.has(parentId)) {
      ancestors.add(parentId);
      parentId = w.folders.find(f => f.id === parentId && f.serviceId === serviceId)?.parentId ?? null;
    }
    setExpanded(prev => new Set([...prev, ...ancestors]));
  };
  const create = (kind: CreateTarget['kind']) => {
    if (!menu) return;
    expandMenuAncestors(menu.serviceId, menu.parentId);
    setSearch('');
    setContext(null);
    onCreate?.({ kind, serviceId: menu.serviceId, parentId: menu.parentId });
  };
  const editNode = () => {
    if (!menu) return;
    const target: EntityEditTarget = { kind: menu.nodeKind, id: menu.nodeId, serviceId: menu.serviceId, parentId: menu.parentId };
    setContext(null);
    onEdit?.(target);
  };
  const duplicateNode = () => {
    if (!menu || menu.nodeKind !== 'request') return;
    expandMenuAncestors(menu.serviceId, menu.parentId);
    setSearch('');
    setContext(null);
    onDuplicate?.(menu.nodeId);
  };
  const deleteNode = () => {
    if (!menu) return;
    const { nodeKind, nodeId, nodeName } = menu;
    setContext(null);
    onDelete?.(nodeKind, nodeId, nodeName);
  };
  const nodeKindLabels: Record<NodeKind, string> = { service: '服务', folder: '目录', request: '接口' };
  const matches = w.requests.filter(r => services.some(s => s.id === r.serviceId)).filter(r => [r.name, r.path, r.method, w.services.find(s => s.id === r.serviceId)?.name].join(' ').toLocaleLowerCase().includes(term));
  const requestCount = w.requests.filter(r => services.some(s => s.id === r.serviceId)).length;
  const requestNode = (r: RequestDefinition) => <button key={r.id} className={`request-node ${selectedId === r.id ? 'selected' : ''}`} aria-current={selectedId === r.id ? 'true' : undefined} title={`${r.name}\n${r.method} ${r.path}`} disabled={disabled} onClick={() => onSelect(r.id)} {...contextHandlers(r.serviceId, r.folderId, 'request', r.id, r.name)}><span className={`method method-${r.method}`}>{r.method}</span><span className="ellipsis">{r.name}</span></button>;
  const requests = (serviceId: string, folderId: string | null) => matches.filter(r => r.serviceId === serviceId && r.folderId === folderId).map(requestNode);
  const folders = (serviceId: string, parentId: string | null, seen = new Set<string>()) => w.folders.filter(f => f.serviceId === serviceId && f.parentId === parentId && !seen.has(f.id)).map(f =>
    <div className="folder-group" key={f.id}>
      <button className="folder-node" title={f.name} onClick={() => toggle(f.id)} aria-expanded={isExpanded(f.id)} {...contextHandlers(serviceId, f.id, 'folder', f.id, f.name)}><ChevronDown size={12} className={isExpanded(f.id) ? '' : 'collapsed'} /><FolderClosed size={14} /><span className="ellipsis">{f.name}</span></button>
      {isExpanded(f.id) && <div className="folder-children">{requests(serviceId, f.id)}{folders(serviceId, f.id, new Set([...seen, f.id]))}</div>}
    </div>);
  return <aside className="sidebar" data-layout="dock">
    <header className="sidebar-heading">
      <div className="sidebar-title"><h2>接口集合 <small aria-label={`${requestCount} 个接口`}>{requestCount}</small></h2><div className="sidebar-actions">{selectedRequest && <button className="icon-button" aria-label="定位当前接口" title="展开并定位到当前选中接口" disabled={disabled} onClick={revealSelected}><Crosshair size={14} /></button>}<button className="icon-button" aria-label="一键收起" title="收起全部服务和目录，并清除搜索" disabled={disabled || !services.length} onClick={collapseAll}><ListCollapse size={15} /></button><button className="icon-button" aria-label="管理接口集合" title="管理接口集合" disabled={disabled} onClick={onManage}><Plus size={16} /></button></div></div>
      <label className="search-field"><Search size={14} /><input ref={searchRef} aria-label="搜索接口" value={search} disabled={disabled} onChange={e => setSearch(e.target.value)} placeholder="搜索接口…" /><kbd>/</kbd></label>
    </header>
    <div className="service-tree" ref={treeRef}>
      {services.filter(s => !term || matches.some(r => r.serviceId === s.id)).map(s => <section key={s.id} className="service-group">
        <button className="service-node" title={`${s.name}\n${w.bindings.find(b => b.serviceId === s.id && b.environmentId === project?.activeEnvironmentId)?.baseUrl || '当前环境未配置地址'}`} onClick={() => toggle(s.id)} aria-expanded={isExpanded(s.id)} {...contextHandlers(s.id, null, 'service', s.id, s.name)}><ChevronDown size={13} className={isExpanded(s.id) ? '' : 'collapsed'} /><Server size={15} /><span className="ellipsis">{s.name}</span><small>{w.requests.filter(r => r.serviceId === s.id).length}</small></button>
        {isExpanded(s.id) && (term ? matches.filter(r => r.serviceId === s.id).map(requestNode) : <>{requests(s.id, null)}{folders(s.id, null)}</>)}
      </section>)}
      {!services.length && <div className="sidebar-empty"><Server size={24} /><p>从第一个服务开始</p><button className="text-button" disabled={disabled} onClick={onManage}>创建项目与服务 →</button></div>}
      {term && !matches.some(r => services.some(s => s.id === r.serviceId)) && <p className="muted padded">没有匹配的接口</p>}
    </div>
    <section className="sidebar-scope" aria-label="当前范围">
      <span className="sidebar-scope-label">当前范围</span>
      <strong className="sidebar-scope-project ellipsis" title={project?.name ?? '尚未选择项目'}>{project?.name ?? '尚未选择项目'}</strong>
      <div className="sidebar-scope-environment" data-production={!!environment?.isProduction} data-missing={!environment}>
        <span className={`status-dot ${environment?.isProduction ? 'production' : ''}`} />
        <span className="ellipsis" title={environment?.name ?? '未选择环境'}>{environment?.name ?? '未选择环境'}</span>
        {environment?.isProduction && <span className="scope-production">生产</span>}
      </div>
      <span className="sidebar-scope-hint">{project ? '草稿与响应按环境隔离' : '创建项目后开始调试'}</span>
    </section>
    {menu && createPortal(<div ref={menuRef} className="tree-context-menu" role="menu" aria-label="添加目录或接口" style={{ left: menu.x, top: menu.y }} onContextMenu={event => event.preventDefault()} onKeyDown={event => {
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('[role=menuitem]')];
      const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : (index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
      buttons[next]?.focus();
    }}>
      {onCreate && <><button role="menuitem" onClick={() => create('folder')}><FolderPlus size={15} />添加目录</button><button role="menuitem" onClick={() => create('request')}><Waypoints size={15} />添加接口</button></>}
      {onEdit && <button role="menuitem" onClick={editNode}><Pencil size={14} />编辑{nodeKindLabels[menu.nodeKind]}</button>}
      {onDuplicate && menu.nodeKind === 'request' && <button role="menuitem" onClick={duplicateNode}><Copy size={14} />复制接口</button>}
      {onDelete && <button role="menuitem" className="danger-text" onClick={deleteNode}><Trash2 size={14} />删除{nodeKindLabels[menu.nodeKind]}</button>}
    </div>, document.body)}
  </aside>;
}
