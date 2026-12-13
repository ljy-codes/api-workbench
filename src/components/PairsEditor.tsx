import { Plus, ScanLine, Trash2 } from 'lucide-react';
import type { Pair } from '../types';
import { uid } from '../lib/workspace';

function firstVariableName(value: string): string | undefined {
  for (const match of value.matchAll(/\{\{([^{}]+)\}\}/g)) {
    const name = match[1].trim();
    if (name) return name;
  }
}

export function PairsEditor({ value, onChange, label = '参数', onInspectVariable }: { value: Pair[]; onChange: (value: Pair[]) => void; label?: string; onInspectVariable?: (name: string, trigger: HTMLElement) => void }) {
  const update = (id: string, patch: Partial<Pair>) => onChange(value.map(p => p.id === id ? { ...p, ...patch } : p));
  return <div className="pairs">
    <div className="pair-row table-heading"><span>启用</span><span>名称</span><span>值</span><span /></div>
    {value.map((p, i) => <div className="pair-row" key={p.id}>
      <input type="checkbox" aria-label={`启用${label}${i + 1}`} checked={p.enabled} onChange={e => update(p.id, { enabled: e.target.checked })} />
      <input aria-label={`${label}名称${i + 1}`} placeholder="名称" value={p.key} onChange={e => update(p.id, { key: e.target.value })} />
      {onInspectVariable && firstVariableName(p.value) ? <div className="pair-value-field">
        <input aria-label={`${label}值${i + 1}`} placeholder="值或 {{变量}}" value={p.value} onChange={e => update(p.id, { value: e.target.value })} />
        <button type="button" className="icon-button variable-reference" aria-label={`查看${label}${i + 1}变量来源`}
          onClick={event => { const name = firstVariableName(p.value); if (name) onInspectVariable(name, event.currentTarget); }}><ScanLine size={13} /></button>
      </div> : <input aria-label={`${label}值${i + 1}`} placeholder="值或 {{变量}}" value={p.value} onChange={e => update(p.id, { value: e.target.value })} />}
      <button className="icon-button" aria-label={`删除${label}${i + 1}`} onClick={() => onChange(value.filter(x => x.id !== p.id))}><Trash2 size={14} /></button>
    </div>)}
    {!value.length && <div className="table-empty">还没有{label}，添加一项开始配置。</div>}
    <button className="text-button" onClick={() => onChange([...value, { id: uid(), key: '', value: '', enabled: true }])}><Plus size={14} />添加{label}</button>
  </div>;
}
