import { useEffect, useState } from 'react';

export interface MapColors { stop: string; warn: string; none: string; point: string; ink: string; paper: string }

const FALLBACK: MapColors = { stop: '#B3261E', warn: '#8F4A00', none: '#566271', point: '#0A4A96', ink: '#0F1720', paper: '#FFFFFF' };

function read(): MapColors {
  if (typeof document === 'undefined') return FALLBACK;
  const cs = getComputedStyle(document.documentElement);
  const v = (name: string, d: string) => cs.getPropertyValue(name).trim() || d;
  return {
    stop: v('--stop', FALLBACK.stop), warn: v('--warn', FALLBACK.warn), none: v('--ink-3', FALLBACK.none),
    point: v('--primary', FALLBACK.point), ink: v('--ink', FALLBACK.ink), paper: v('--paper', FALLBACK.paper),
  };
}

/** The design tokens as hex for Leaflet's path options, re-read when the day/night theme flips (data-theme on <html>). */
export function useTokenColors(): MapColors {
  const [c, setC] = useState<MapColors>(read);
  useEffect(() => {
    setC(read());
    const mo = new MutationObserver(() => setC(read()));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => mo.disconnect();
  }, []);
  return c;
}
