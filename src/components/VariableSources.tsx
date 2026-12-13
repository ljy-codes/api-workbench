import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import type { Preview } from '../types';
import './variable-sources.css';

const sourceLabels: Record<string, string> = {
  project: '项目', service: '服务', environment: '环境', binding: '服务与环境绑定', request: '接口', temporary: '本次临时',
};

export function variableSourceLabel(source: string) {
  return sourceLabels[source] ?? '来源暂不可识别';
}

export interface VariableSourcesProps {
  preview: Preview | null;
  stale?: boolean;
  target?: string;
  disabledReason?: string;
  busy?: boolean;
  onGenerate: () => void;
  onClose?: () => void;
  focusOnMount?: boolean;
  focusOrigin?: HTMLElement | null;
}

export function VariableSources({ preview, stale = false, target, disabledReason, busy, onGenerate, onClose, focusOnMount, focusOrigin }: VariableSourcesProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  const selected = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const focusHeading = () => {
      if (!document.querySelector('dialog[open]')) heading.current?.focus({ preventScroll: true });
    };
    if (focusOnMount) focusHeading();
    if (target) selected.current?.scrollIntoView?.({ block: 'nearest' });
    // Native WebKit may finish a button's default focus after the React effect.
    // Retry once after that click, but never steal focus after the user has
    // deliberately moved to another editor or opened a modal.
    const frame = focusOnMount ? requestAnimationFrame(() => {
      if (document.activeElement === focusOrigin || document.activeElement === heading.current) focusHeading();
    }) : undefined;
    return () => { if (frame !== undefined) cancelAnimationFrame(frame); };
  }, [target, focusOnMount, focusOrigin]);
  const variables = preview?.resolvedVariables ?? [];
  const missingTarget = preview && target && !variables.some(variable => variable.name === target);
  return <section className="variable-sources" aria-label="变量来源" onKeyDown={event => {
    if (event.key === 'Escape' && onClose && !event.defaultPrevented && !document.querySelector('dialog[open]')) {
      event.preventDefault();
      event.stopPropagation();
      onClose();
    }
  }}>
    <header className="variable-sources-header">
      <div><h3 ref={heading} tabIndex={-1}>变量来源</h3><p>当前配置预览{preview && ` · ${preview.environmentName}`}</p></div>
      {onClose && <button type="button" className="icon-button" aria-label="关闭变量来源" onClick={onClose}><X size={15} /></button>}
    </header>
    <div className="variable-sources-body">
      <p className="hint">生效来源与脱敏值；不代表历史响应发出时的变量值。</p>
      {!preview ? <p className="source-empty" role="status">{stale ? '配置已变化，请重新预览。' : '尚无有效预览，请生成脱敏预览。'}</p>
        : <>
          {missingTarget && <p className="source-empty" role="status">本次预览无变量「{target}」的结果。</p>}
          {variables.length ? <div className="source-variable-list">{variables.map(variable => <div
            className="source-variable" key={variable.name} data-selected={variable.name === target}
            ref={variable.name === target ? selected : undefined}>
            <div className="source-variable-title"><code>{variable.name}</code><span className="badge">{variableSourceLabel(variable.source)}</span></div>
            <code className="source-variable-value">{variable.isSecret ? '••••••' : variable.value === '' ? '（空字符串）' : variable.value}</code>
            {variable.isSecret && <small>敏感值已隐藏</small>}
          </div>)}</div> : <p className="source-empty" role="status">当前预览无可展示变量。</p>}
        </>}
    </div>
    <footer className="variable-sources-actions">
      <button type="button" onClick={onGenerate} disabled={!!disabledReason || busy}>{busy ? '正在准备…' : '生成脱敏预览'}</button>
      {disabledReason && <p className="hint">{disabledReason}</p>}
    </footer>
  </section>;
}
