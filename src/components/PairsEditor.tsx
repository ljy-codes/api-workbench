import { useState } from 'react';
import { FileText, Plus, ScanLine, Table2, Trash2 } from 'lucide-react';
import type { Pair } from '../types';
import { uid } from '../lib/workspace';

function firstVariableName(value: string): string | undefined {
  for (const match of value.matchAll(/\{\{([^{}]+)\}\}/g)) {
    const name = match[1].trim();
    if (name) return name;
  }
}

export function unclosedVariableQuery(value: string): { prefix: string; query: string } | null {
  const openIndex = value.lastIndexOf('{{');
  if (openIndex < 0) return null;
  if (value.indexOf('}}', openIndex + 2) >= 0) return null;
  const partial = value.slice(openIndex + 2);
  if (partial.includes('{') || partial.includes('}') || /[\r\n]/.test(partial)) return null;
  return { prefix: value.slice(0, openIndex), query: partial.trim().toLocaleLowerCase() };
}

export function serializePairsBulk(pairs: readonly Pair[], delimiter: ':' | '=' = ':'): string {
  return pairs
    .filter(p => p.key.length > 0 || p.value.length > 0)
    .map(p => `${p.enabled ? '' : '# '}${p.key}${delimiter === ':' ? ': ' : '='}${p.value}`)
    .join('\n');
}

export function parsePairsBulk(text: string, existing: readonly Pair[] = [], preferColon = true): Pair[] {
  const lines = text.split(/\r?\n/);
  const reusable = existing.slice();
  const parsed: Pair[] = [];
  for (const rawLine of lines) {
    if (!rawLine.trim()) continue;
    let line = rawLine;
    let enabled = true;
    if (/^\s*(?:#|\/\/)\s?/.test(line)) {
      enabled = false;
      line = line.replace(/^\s*(?:#|\/\/)\s?/, '');
    }
    const colon = line.indexOf(':');
    const equals = line.indexOf('=');
    let splitAt = -1;
    if (preferColon) {
      splitAt = colon >= 0 ? colon : equals;
    } else {
      splitAt = equals >= 0 && (colon < 0 || equals < colon) ? equals : colon;
    }
    const key = (splitAt >= 0 ? line.slice(0, splitAt) : line).trim();
    const value = (splitAt >= 0 ? line.slice(splitAt + 1) : '').trim();
    if (!key && !value) continue;
    const matchIdx = reusable.findIndex(item => item.key === key);
    const id = matchIdx >= 0 ? reusable.splice(matchIdx, 1)[0].id : uid();
    parsed.push({ id, key, value, enabled });
  }
  return parsed;
}

export function PairsEditor({
  value, onChange, label = '参数', onInspectVariable, keySuggestions, variableNames,
}: {
  value: Pair[];
  onChange: (value: Pair[]) => void;
  label?: string;
  onInspectVariable?: (name: string, trigger: HTMLElement) => void;
  keySuggestions?: readonly string[];
  variableNames?: readonly string[];
}) {
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [focusedField, setFocusedField] = useState<{ id: string; field: 'key' | 'value' } | null>(null);
  const preferColon = label.includes('请求头') || label.toLowerCase().includes('header');
  const delimiter: ':' | '=' = preferColon ? ':' : '=';
  const update = (id: string, patch: Partial<Pair>) => onChange(value.map(p => p.id === id ? { ...p, ...patch } : p));

  const openBulk = () => {
    setBulkText(serializePairsBulk(value, delimiter));
    setBulkOpen(true);
  };
  const applyBulk = () => {
    onChange(parsePairsBulk(bulkText, value, preferColon));
    setBulkOpen(false);
  };

  if (bulkOpen) {
    return <div className="pairs pairs-bulk">
      <p className="hint">每行一项（支持 <code>{preferColon ? 'Key: Value' : 'key=value'}</code> 或 <code>{preferColon ? 'key=value' : 'Key: Value'}</code>；以 <code># </code> 或 <code>// </code> 开头表示暂不启用）。</p>
      <textarea
        className="pairs-bulk-textarea"
        aria-label={`批量编辑${label}文本`}
        rows={7}
        spellCheck={false}
        placeholder={preferColon ? 'Content-Type: application/json\nAuthorization: Bearer {{token}}\n# X-Debug: 1' : 'page=1\nsize=20\n# keyword={{query}}'}
        value={bulkText}
        onChange={e => setBulkText(e.target.value)}
      />
      <div className="pairs-actions">
        <button type="button" className="primary" onClick={applyBulk}>应用{label}</button>
        <button type="button" onClick={() => setBulkOpen(false)}>返回表格</button>
      </div>
    </div>;
  }

  return <div className="pairs">
    <div className="pair-row table-heading"><span>启用</span><span>名称</span><span>值</span><span /></div>
    {value.map((p, i) => {
      const keyMatches = focusedField?.id === p.id && focusedField.field === 'key' && keySuggestions?.length
        ? keySuggestions
          .filter(candidate => candidate.toLowerCase() !== p.key.trim().toLowerCase() && (!p.key.trim() || candidate.toLowerCase().includes(p.key.trim().toLowerCase())))
          .slice(0, 6)
        : [];
      const openVar = focusedField?.id === p.id && focusedField.field === 'value' && variableNames?.length
        ? unclosedVariableQuery(p.value)
        : null;
      const varMatches = openVar && variableNames
        ? variableNames.filter(name => !openVar.query || name.toLocaleLowerCase().includes(openVar.query)).slice(0, 6)
        : [];
      return <div key={p.id}>
        <div className="pair-row">
          <input type="checkbox" aria-label={`启用${label}${i + 1}`} checked={p.enabled} onChange={e => update(p.id, { enabled: e.target.checked })} />
          <input aria-label={`${label}名称${i + 1}`} placeholder="名称" value={p.key} onFocus={() => setFocusedField({ id: p.id, field: 'key' })} onBlur={() => setFocusedField(prev => prev?.id === p.id && prev.field === 'key' ? null : prev)} onChange={e => update(p.id, { key: e.target.value })} />
          {onInspectVariable && firstVariableName(p.value) ? <div className="pair-value-field">
            <input aria-label={`${label}值${i + 1}`} placeholder="值或 {{变量}}" value={p.value} onFocus={() => setFocusedField({ id: p.id, field: 'value' })} onBlur={() => setFocusedField(prev => prev?.id === p.id && prev.field === 'value' ? null : prev)} onChange={e => update(p.id, { value: e.target.value })} />
            <button type="button" className="icon-button variable-reference" aria-label={`查看${label}${i + 1}变量来源`}
              onClick={event => { const name = firstVariableName(p.value); if (name) onInspectVariable(name, event.currentTarget); }}><ScanLine size={13} /></button>
          </div> : <input aria-label={`${label}值${i + 1}`} placeholder="值或 {{变量}}" value={p.value} onFocus={() => setFocusedField({ id: p.id, field: 'value' })} onBlur={() => setFocusedField(prev => prev?.id === p.id && prev.field === 'value' ? null : prev)} onChange={e => update(p.id, { value: e.target.value })} />}
          <button className="icon-button" aria-label={`删除${label}${i + 1}`} onClick={() => onChange(value.filter(x => x.id !== p.id))}><Trash2 size={14} /></button>
        </div>
        {keyMatches.length > 0 && <div className="inline-suggestions" aria-label={`${label}名称补全`}>
          <span>常用：</span>
          {keyMatches.map(candidate => <button key={candidate} type="button" className="suggestion-chip" onMouseDown={e => e.preventDefault()} onClick={() => { update(p.id, { key: candidate }); setFocusedField(null); }}>{candidate}</button>)}
        </div>}
        {varMatches.length > 0 && openVar && <div className="inline-suggestions" aria-label={`${label}变量补全`}>
          <span>变量：</span>
          {varMatches.map(name => <button key={name} type="button" className="suggestion-chip" onMouseDown={e => e.preventDefault()} onClick={() => { update(p.id, { value: `${openVar.prefix}{{${name}}}` }); setFocusedField(null); }}>{`{{${name}}}`}</button>)}
        </div>}
      </div>;
    })}
    {!value.length && <div className="table-empty">还没有{label}，添加一项开始配置。</div>}
    <div className="pairs-actions">
      <button type="button" className="text-button" onClick={() => onChange([...value, { id: uid(), key: '', value: '', enabled: true }])}><Plus size={14} />添加{label}</button>
      <button type="button" className="text-button" aria-label={`批量编辑${label}`} title="切换为多行文本批量粘贴或编辑" onClick={openBulk}><FileText size={13} />批量编辑</button>
    </div>
  </div>;
}
void Table2;
