/**
 * The Leaflet map, lazy-loaded so it never touches the other routes. Tiles come from OpenStreetMap as before; nothing else is
 * fetched and nothing is cached by us. Markers are pointer-only: they are aria-hidden and out of the Tab order, because the list
 * under the map carries the same places. Focusing a list row opens that place's tooltip on the map (ActiveTip), and choosing it
 * flies the map there.
 */
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { useEffect, useRef, useState } from 'react';
import { Circle, CircleMarker, MapContainer, Marker, TileLayer, Tooltip, ZoomControl, useMap } from 'react-leaflet';
import { markerRadius, needBand, type Place } from '../../lib/map-view';
import type { Lang } from '../../i18n';
import { nt } from '../needs/text';
import { useTokenColors, type MapColors } from './useTokenColors';

const DIAMOND = L.divIcon({ className: 'mp-diamond', html: '<span></span>', iconSize: [22, 22], iconAnchor: [11, 11] });

/** Markers are decoration for pointer users: out of the accessibility tree and the Tab order. */
function QuietMarkers() {
  const map = useMap();
  useEffect(() => {
    const quiet = () => {
      for (const name of ['overlayPane', 'markerPane', 'tooltipPane']) map.getPane(name)?.setAttribute('aria-hidden', 'true');
      map.getPane('overlayPane')?.querySelectorAll('path').forEach((p) => { p.setAttribute('tabindex', '-1'); p.setAttribute('focusable', 'false'); });
      map.getPane('markerPane')?.querySelectorAll('.leaflet-marker-icon').forEach((m) => { m.removeAttribute('tabindex'); m.removeAttribute('role'); });
    };
    quiet();
    map.on('layeradd zoomend moveend', quiet);
    return () => { map.off('layeradd zoomend moveend', quiet); };
  }, [map]);
  return null;
}

/**
 * Phones: one finger scrolls the page, two fingers move and zoom the map (the map is a big block on a long page, so a one-finger drag
 * must not trap the scroll). A one-finger drag on the map shows a short hint. Mouse: the wheel zooms only after the map was clicked,
 * and stops when the pointer leaves, so scrolling the page past the map never zooms it by accident.
 */
function Gestures({ hint }: { hint: () => void }) {
  const map = useMap();
  useEffect(() => {
    const c = map.getContainer();
    const coarse = L.Browser.touch && !!window.matchMedia?.('(pointer: coarse)').matches;
    const offs: (() => void)[] = [];
    if (coarse) {
      map.dragging.disable();
      let moved = false;
      const start = (e: TouchEvent) => {
        moved = false;
        if (e.touches.length >= 2) map.dragging.enable();
      };
      const move = (e: TouchEvent) => { if (e.touches.length === 1 && !moved) { moved = true; hint(); } };
      const end = (e: TouchEvent) => { if (e.touches.length === 0) map.dragging.disable(); };
      c.addEventListener('touchstart', start, { passive: true });
      c.addEventListener('touchmove', move, { passive: true });
      c.addEventListener('touchend', end, { passive: true });
      c.addEventListener('touchcancel', end, { passive: true });
      offs.push(() => { c.removeEventListener('touchstart', start); c.removeEventListener('touchmove', move); c.removeEventListener('touchend', end); c.removeEventListener('touchcancel', end); });
    } else {
      const on = () => map.scrollWheelZoom.enable();
      const off = () => map.scrollWheelZoom.disable();
      c.addEventListener('mousedown', on);
      c.addEventListener('mouseleave', off);
      offs.push(() => { c.removeEventListener('mousedown', on); c.removeEventListener('mouseleave', off); });
    }
    // The block can change size without a window resize (a side panel opens, a font loads): keep the tiles in step.
    let ro: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(() => map.invalidateSize({ animate: false })); ro.observe(c); }
    return () => { offs.forEach((f) => f()); ro?.disconnect(); };
  }, [map, hint]);
  return null;
}

const calm = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Fly to the chosen place (jump when the person asked for reduced motion). */
function FlyTo({ place }: { place: Place | null }) {
  const map = useMap();
  useEffect(() => {
    if (!place || place.lat === null || place.lon === null) return;
    const z = Math.max(map.getZoom(), place.areaOnly ? 13 : 14);
    map.flyTo([place.lat, place.lon], z, { animate: !calm(), duration: 0.6 });
  }, [map, place]);
  return null;
}

/** One permanent tooltip on the place that has keyboard focus or hover in the list. */
function ActiveTip({ place, text }: { place: Place | null; text: string }) {
  const map = useMap();
  useEffect(() => {
    if (!place || place.lat === null || place.lon === null) return;
    const tip = L.tooltip({ permanent: true, direction: 'top', offset: [0, -10], className: 'mp-tip' }).setLatLng([place.lat, place.lon]).setContent(text);
    tip.addTo(map);
    return () => { tip.remove(); };
  }, [map, place, text]);
  return null;
}

function fillFor(p: Place, c: MapColors): string {
  const b = needBand(p.unmet);
  return b === 'high' ? c.stop : b === 'some' ? c.warn : c.none;
}

export default function MapCanvas({
  places, selected, active, onSelect, lang, labelOf,
}: {
  places: Place[]; selected: Place | null; active: Place | null; onSelect: (id: string) => void; lang: Lang; labelOf: (p: Place) => string;
}) {
  const colors = useTokenColors();
  const [tileFail, setTileFail] = useState(false);
  const [touchHint, setTouchHint] = useState(false);
  const hintTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const hint = useRef(() => { setTouchHint(true); clearTimeout(hintTimer.current); hintTimer.current = setTimeout(() => setTouchHint(false), 2500); }).current;
  useEffect(() => () => clearTimeout(hintTimer.current), []);
  const tiles = useRef({ ok: 0, bad: 0 }).current;
  const drawn = places.filter((p) => p.lat !== null && p.lon !== null);
  return (
    <>
    <MapContainer center={[28.625, 77.215]} zoom={11} scrollWheelZoom={false} keyboard={false} zoomControl={false} className="mp-map" attributionControl>
      <QuietMarkers />
      <Gestures hint={hint} />
      <ZoomControl position="topright" zoomInTitle={nt(lang, 'm.zoom_in')} zoomOutTitle={nt(lang, 'm.zoom_out')} />
      <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' maxZoom={18} crossOrigin="anonymous"
        eventHandlers={{
          // crossOrigin: the service worker can cache CORS tile responses (opaque ones are not cached), so tiles seen once work offline.
          tileload: () => { tiles.ok++; setTileFail(false); },
          tileerror: () => { tiles.bad++; if (tiles.ok === 0 && tiles.bad >= 3) setTileFail(true); },
        }} />
      {drawn.map((p) => {
        const at: [number, number] = [p.lat!, p.lon!];
        const tip = labelOf(p);
        const click = { click: () => onSelect(p.id) };
        if (p.layer === 'point') {
          return <Marker key={p.id} position={at} icon={DIAMOND} keyboard={false} eventHandlers={click}><Tooltip>{tip}</Tooltip></Marker>;
        }
        if (p.areaOnly) {
          return (
            <Circle key={p.id} center={at} radius={700} pathOptions={{ color: colors.ink, weight: 2, dashArray: '2 6', fillColor: colors.warn, fillOpacity: 0.22, className: 'mp-blur' }} eventHandlers={click}>
              <Tooltip>{tip}</Tooltip>
            </Circle>
          );
        }
        if (p.layer === 'spot') {
          const c = fillFor(p, colors);
          return (
            <CircleMarker key={p.id} center={at} radius={markerRadius(p.unmet) + 3} pathOptions={{ color: c, weight: 3, dashArray: '4 3', fillColor: c, fillOpacity: 0.3 }} eventHandlers={click}>
              <Tooltip>{tip}</Tooltip>
            </CircleMarker>
          );
        }
        const c = fillFor(p, colors);
        return (
          <CircleMarker key={p.id} center={at} radius={markerRadius(p.unmet)} pathOptions={{ color: colors.ink, weight: 1.5, fillColor: c, fillOpacity: p.unmet > 0 ? 0.95 : 0.6 }} eventHandlers={click}>
            <Tooltip>{tip}</Tooltip>
          </CircleMarker>
        );
      })}
      {selected && selected.lat !== null && selected.lon !== null && !selected.areaOnly && (
        <CircleMarker center={[selected.lat, selected.lon]} radius={markerRadius(selected.unmet) + 7} interactive={false} pathOptions={{ color: colors.ink, weight: 3, fill: false }} />
      )}
      <FlyTo place={selected} />
      <ActiveTip place={active} text={active ? labelOf(active) : ''} />
    </MapContainer>
    {tileFail && <p className="mp-overlay mp-overlay-warn" role="status" lang={lang}>{nt(lang, 'm.tiles_failed')}</p>}
    {touchHint && <p className="mp-overlay mp-overlay-hint" role="status" lang={lang}>{nt(lang, 'm.touch_hint')}</p>}
    </>
  );
}

