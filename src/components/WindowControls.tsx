import { getCurrentWindow } from '@tauri-apps/api/window';
import { Copy, Minus, Square, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { desktop } from '../lib/ipc';
import './window-controls.css';

export function WindowControls() {
  const [maximized, setMaximized] = useState(false);
  const refreshRef = useRef<(() => Promise<void>) | undefined>(undefined);

  useEffect(() => {
    if (!desktop) return;
    let nativeWindow: ReturnType<typeof getCurrentWindow>;
    try { nativeWindow = getCurrentWindow(); } catch { return; }

    let active = true;
    let revision = 0;
    let unlisten: (() => void) | undefined;
    const refresh = async () => {
      const currentRevision = ++revision;
      try {
        const next = await nativeWindow.isMaximized();
        if (active && currentRevision === revision) setMaximized(next);
      } catch {
        // Keep the last known state if the native window is closing or unavailable.
      }
    };
    refreshRef.current = refresh;
    void refresh();
    void (async () => {
      try {
        const stop = await nativeWindow.onResized(() => { void refresh(); });
        if (!active) { stop(); return; }
        unlisten = stop;
        // Cover state changes between the initial query and listener registration.
        void refresh();
      } catch {
        // A successful window action can still refresh the state below.
      }
    })();
    return () => {
      active = false;
      revision += 1;
      refreshRef.current = undefined;
      unlisten?.();
    };
  }, []);

  if (!desktop) return null;

  const perform = async (operation: (window: ReturnType<typeof getCurrentWindow>) => Promise<void>) => {
    try { await operation(getCurrentWindow()); } catch {
      // Window operations can reject during native shutdown; do not reject into React.
    }
  };
  const minimize = () => { void perform(window => window.minimize()); };
  const toggleMaximize = () => { void perform(async window => {
    await window.toggleMaximize();
    await refreshRef.current?.();
  }); };
  const close = () => { void perform(window => window.close()); };

  return <div className="window-controls window-controls-flat" aria-label="窗口控制">
    <button type="button" className="window-control" aria-label="最小化窗口" title="最小化" onClick={minimize}><Minus size={16} strokeWidth={1.75} /></button>
    <button type="button" className="window-control" aria-label={maximized ? '还原窗口' : '最大化窗口'} title={maximized ? '还原' : '最大化'} onClick={toggleMaximize}>{maximized ? <Copy size={16} strokeWidth={1.75} /> : <Square size={16} strokeWidth={1.75} />}</button>
    <button type="button" className="window-control window-control-close" aria-label="关闭窗口" title="关闭" onClick={close}><X size={16} strokeWidth={1.75} /></button>
  </div>;
}
