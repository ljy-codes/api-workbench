import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import './variable-sources.css';

interface SourceLayout {
  host: HTMLDivElement | null;
  wide: boolean;
  setOpen: (open: boolean) => void;
}

const SourceLayoutContext = createContext<SourceLayout | null>(null);

/** Measure the whole work area, so opening the inspector cannot change its breakpoint. */
export function RequestSourceLayout({ children }: { children: ReactNode }) {
  const container = useRef<HTMLDivElement>(null);
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const [wide, setWide] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const measure = () => setWide(element.getBoundingClientRect().width >= 900);
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const context = useMemo(() => ({ host, wide, setOpen }), [host, wide]);
  return <SourceLayoutContext.Provider value={context}>
    <div className="request-source-layout" ref={container} data-source-open={open && wide}>
      <div className="request-source-main">{children}</div>
      <div className="source-inspector-slot" ref={setHost} hidden={!open || !wide} />
    </div>
  </SourceLayoutContext.Provider>;
}

export function useRequestSourceLayout() {
  return useContext(SourceLayoutContext);
}
