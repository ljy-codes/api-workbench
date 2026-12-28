import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import CodeMirror, { Decoration, type DecorationSet, EditorView, ExternalChange, StateField } from '@uiw/react-codemirror';
import { json } from '@codemirror/lang-json';
import { codeFolding, foldEffect, foldedRanges, foldService, unfoldAll, unfoldEffect } from '@codemirror/language';
import { findJsonCommentRanges, toggleJsonLineComments } from '../lib/json-comments';
import { jsonFolds, type JsonFold } from '../lib/json-folding';
import type { JsonRange } from '../lib/json-inspection';
import { editorTheme } from './editorTheme';

function buildJsonCommentDecorations(source: string): DecorationSet {
  if (!source.includes('//') && !source.includes('/*')) return Decoration.none;
  try {
    const ranges = findJsonCommentRanges(source);
    if (!ranges.length) return Decoration.none;
    return Decoration.set(ranges.map(comment =>
      Decoration.mark({ class: 'cm-json-comment' }).range(comment.from, comment.to),
    ));
  } catch {
    return Decoration.none;
  }
}

const jsonCommentField = StateField.define<DecorationSet>({
  create(state) {
    return buildJsonCommentDecorations(state.doc.toString());
  },
  update(decorations, tr) {
    return tr.docChanged ? buildJsonCommentDecorations(tr.state.doc.toString()) : decorations;
  },
  provide: field => EditorView.decorations.from(field),
});

export interface BodyMatch { from: number; to: number }
export interface CodeEditorHandle {
  collapseAll: () => void;
  expandAll: () => void;
  revealRange: (range: JsonRange) => void;
  replaceValue: (value: string) => void;
}
const noMatches: BodyMatch[] = [];
function revealRange(view: EditorView, range: JsonRange) {
  const from = Math.max(0, Math.min(range.from, view.state.doc.length));
  const to = Math.max(from, Math.min(range.to, view.state.doc.length));
  const effects = [EditorView.scrollIntoView(from, { y: 'center' })];
  foldedRanges(view.state).between(0, view.state.doc.length, (start, end) => {
    if (start < to && end > from) effects.push(unfoldEffect.of({ from: start, to: end }));
  });
  view.dispatch({ effects, selection: { anchor: from, head: to } });
  view.focus();
}

function lineStart(source: string, line: number): number {
  let current = 1;
  for (let index = 0; index < source.length; index++) {
    if (current === line) return index;
    if (source[index] === '\n') current++;
  }
  return source.length;
}

function lineEnd(source: string, line: number): number {
  const start = lineStart(source, line);
  const newline = source.indexOf('\n', start);
  const end = newline < 0 ? source.length : newline;
  return source[end - 1] === '\r' ? end - 1 : end;
}

const CodeEditor = forwardRef<CodeEditorHandle, {
  value: string; isJson: boolean; disabled?: boolean; readOnly?: boolean; label?: string;
  matches?: BodyMatch[]; onChange?: (value: string) => void;
  reveal?: JsonRange; onSelectPosition?: (position: number) => void; structuralFolding?: boolean;
  precomputedFolds?: Map<number, JsonFold> | null;
}>(function CodeEditor({
  value, isJson, disabled = false, readOnly = false, label = '请求正文', matches = noMatches, onChange, reveal, onSelectPosition, structuralFolding = false, precomputedFolds,
}, ref) {
  const editor = useRef<EditorView | null>(null);
  const folds = useMemo(() => (readOnly || structuralFolding) && isJson ? (precomputedFolds ?? jsonFolds(value)) : null, [value, isJson, readOnly, structuralFolding, precomputedFolds]);
  useImperativeHandle(ref, () => ({
    collapseAll() {
      const view = editor.current;
      if (!view || !folds) return;
      // Keep an object root visible as a structural overview. Array roots fold
      // too, since thousands of collapsed array elements are still too much.
      const ranges = [...folds.values()]
        .filter(fold => fold.depth > 0 || fold.kind === '[')
        .sort((a, b) => a.from - b.from);
      unfoldAll(view);
      view.dispatch({
        effects: [...ranges.map(fold => foldEffect.of({ from: fold.from, to: fold.to })), EditorView.scrollIntoView(0)],
        selection: { anchor: 0 },
      });
    },
    expandAll() { if (editor.current) unfoldAll(editor.current); },
    revealRange(range) { if (editor.current) revealRange(editor.current, range); },
    replaceValue(value) {
      const view = editor.current;
      if (!view || view.state.doc.toString() === value) return;
      // Explicit format actions must finish before folding/searching. The React
      // wrapper otherwise defers prop updates for 200ms after a user edit.
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: value },
        selection: { anchor: 0 }, annotations: ExternalChange.of(true),
      });
    },
  }), [folds]);
  useEffect(() => { if (editor.current) unfoldAll(editor.current); }, [value, isJson]);
  useEffect(() => { if (editor.current && reveal) revealRange(editor.current, reveal); }, [reveal, value]);
  const extensions = useMemo(() => [
    ...(isJson ? [json()] : []),
    ...(folds ? [
      foldService.of((_state, from) => {
        const range = folds.get(from);
        return range ? { from: range.from, to: range.to } : null;
      }),
      codeFolding({
        preparePlaceholder: (state, range) => {
          const fold = folds.get(state.doc.lineAt(range.from).from);
          return fold ? `${fold.count} ${fold.kind === '[' ? '项' : '个字段'}` : '…';
        },
        placeholderDOM: (_view, onclick, summary: string) => {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'cm-foldPlaceholder';
          button.textContent = summary;
          button.title = '点击展开';
          button.setAttribute('aria-label', `展开 ${summary}`);
          button.onclick = onclick;
          return button;
        },
      }),
    ] : []),
    EditorView.contentAttributes.of({ 'aria-label': label, ...(readOnly ? { tabindex: '0' } : {}) }),
    ...(isJson && !readOnly && !disabled ? [EditorView.domEventHandlers({
      keydown(event, view) {
        if (!(event.key === '/' && (event.ctrlKey || event.metaKey))) return false;
        const selection = view.state.selection.main;
        const source = view.state.doc.toString();
        const firstLine = view.state.doc.lineAt(selection.from).number;
        const lastLine = view.state.doc.lineAt(selection.to).number;
        const next = toggleJsonLineComments(source, selection.from, selection.to);
        const nextFrom = lineStart(next, firstLine);
        const nextTo = lineEnd(next, lastLine);
        view.dispatch({
          changes: { from: 0, to: view.state.doc.length, insert: next },
          selection: { anchor: nextFrom, head: nextTo },
        });
        event.preventDefault();
        return true;
      },
    })] : []),
    ...(isJson && !readOnly ? [jsonCommentField] : []),
    EditorView.decorations.of(Decoration.set(matches.map(match =>
      Decoration.mark({ class: 'cm-searchMatch', tagName: 'mark' }).range(match.from, match.to),
    ))),
  ], [disabled, isJson, label, matches, readOnly, folds]);
  const basicSetup = useMemo(() => ({
    lineNumbers: true, foldGutter: true, highlightActiveLine: !readOnly,
    highlightActiveLineGutter: !readOnly, searchKeymap: !readOnly,
  }), [readOnly]);
  // A disabled fieldset does not disable contenteditable or CodeMirror commands.
  return <CodeMirror className="code-editor" aria-disabled={disabled} value={value}
    readOnly={disabled || readOnly} editable={!disabled && !readOnly} height="100%"
    onCreateEditor={view => { editor.current = view; if (reveal) revealRange(view, reveal); }}
    onUpdate={update => { if (update.selectionSet && readOnly && isJson) onSelectPosition?.(update.state.selection.main.from); }}
    theme={editorTheme} basicSetup={basicSetup} extensions={extensions} onChange={onChange} />;
});

export default CodeEditor;
