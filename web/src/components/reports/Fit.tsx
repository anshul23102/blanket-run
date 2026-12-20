import { useEffect, useRef, useState, type ReactNode } from 'react';

const MM = 96 / 25.4;

/**
 * A fixed-size sheet (A4 is 210 mm, A6 is 105 mm) shown whole on a narrow screen: it is laid out at its true size and
 * shrunk with CSS zoom to the room there is. Printing resets the zoom (print.css), so paper is always true size.
 */
export function Fit({ widthMm, children, label }: { widthMm: number; children: ReactNode; label?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [z, setZ] = useState(1);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setZ(Math.min(1, Math.max(0.2, el.clientWidth / (widthMm * MM))));
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [widthMm]);
  return (
    <div className="rp-fitbox" ref={box} role={label ? 'group' : undefined} aria-label={label}>
      <div className="rp-fit" style={{ ['--z' as string]: z }}>{children}</div>
    </div>
  );
}

/**
 * Sets the printed page (`@page`) while a document is on screen. Named pages (`page: ask`) made Chrome leave a blank first
 * sheet when the sheet sits inside the app shell, so the size is set once for the whole print instead.
 */
export function usePageStyle(css: string): void {
  useEffect(() => {
    const el = document.createElement('style');
    el.setAttribute('data-br-page', '');
    el.textContent = `@page { ${css} }`;
    document.head.appendChild(el);
    return () => el.remove();
  }, [css]);
}
