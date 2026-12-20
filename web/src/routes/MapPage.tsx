import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import '../map.css';
import { api, isDemo } from '../api';
import { CLUSTERS, districtOfPoint, districtOfSpot, POINTS, SHELTERS } from '../data';
import { formatTime, useI18n } from '../i18n';
import { useLive } from '../live';
import { Button, Field, Ledger, SectionHeader, Skeleton } from '../components/ds';
import { Icon, type IconName } from '../icons';
import { PlacePanel } from '../components/map/PlacePanel';
import { PlaceRow } from '../components/map/PlaceRow';
import { placeText } from '../components/map/placeText';
import { districtName, nt } from '../components/needs/text';
import { districtLabels } from '../lib/needs-view';
import {
  ALL_LAYERS, buildPlaces, filterPlaces, latestReport, locationSummary, SHELTER_KINDS, sortPlaces,
  type Layer, type ShelterKindFilter,
} from '../lib/map-view';
import type { BoardView } from '../types';

const MapCanvas = lazy(() => import('../components/map/MapCanvas'));
const PAGE = 40;
const DISTRICTS = districtLabels(SHELTERS);
const LAYER_ICON: Record<Layer, IconName> = { shelter: 'shelter', point: 'point', spot: 'street_cluster' };

/** The place id in `#/map?place=ID` (a link from the Needs page), or ''. */
function placeFromHash(): string {
  const q = location.hash.split('?')[1] ?? '';
  return new URLSearchParams(q).get('place') ?? '';
}

/** #/map: shelters, collection points and street spots on one map, with the same places in a list for screen readers and keyboards. */
export default function MapPage() {
  const { lang } = useI18n();
  const { data, error, updatedAt, refresh } = useLive<BoardView>('/board', api.board);
  const L = (k: string, v?: Record<string, string | number>) => nt(lang, k, v);
  const [layers, setLayers] = useState<ReadonlySet<Layer>>(ALL_LAYERS);
  const [kind, setKind] = useState<ShelterKindFilter>('all');
  const [district, setDistrict] = useState('');
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const [selectedId, setSelectedId] = useState(placeFromHash);
  const [activeId, setActiveId] = useState<string | null>(null);
  const side = useRef<HTMLDivElement>(null);
  const fromMap = useRef(false);
  // A pin chosen on the map: on a phone the details sit under the map, so bring them into view (list choices already scroll the person there).
  const pickOnMap = useCallback((id: string) => { fromMap.current = true; setSelectedId(id); }, []);

  useEffect(() => {
    const on = () => { const id = placeFromHash(); if (id) setSelectedId(id); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  useEffect(() => {
    if (!fromMap.current || !selectedId) return;
    fromMap.current = false;
    const el = side.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.top > window.innerHeight * 0.6) el.scrollIntoView({ block: 'nearest', behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [selectedId]);

  const places = useMemo(
    () => buildPlaces({ shelters: SHELTERS, points: POINTS, clusters: CLUSTERS, needs: data?.needs ?? [], districtOfPoint, districtOfSpot }),
    [data],
  );
  const visible = useMemo(() => sortPlaces(filterPlaces(places, { layers, kind, district, q })), [places, layers, kind, district, q]);
  const drawn = useMemo(() => visible.filter((p) => p.located), [visible]);
  const byId = useMemo(() => new Map(places.map((p) => [p.id, p])), [places]);
  const selected = selectedId ? byId.get(selectedId) ?? null : null;
  const active = activeId ? byId.get(activeId) ?? null : null;
  const loc = useMemo(() => locationSummary(SHELTERS), []);
  const reported = useMemo(() => latestReport(SHELTERS), []);
  const labelOf = (p: (typeof places)[number]) => (p.unmet > 0 ? `${placeText(p, lang)}: ${L('m.missing', { n: p.unmet })}` : placeText(p, lang));

  const toggle = (l: Layer) => {
    setLayers((cur) => { const n = new Set(cur); if (n.has(l)) n.delete(l); else n.add(l); return n; });
    setLimit(PAGE);
  };
  const skip = (e: React.MouseEvent) => {
    e.preventDefault();
    const h = document.getElementById('mp-list-h');
    if (h) { h.tabIndex = -1; h.focus(); h.scrollIntoView({ block: 'start' }); }
  };

  return (
    <div className="mp-page">
      <header className="mp-head">
        <h1 lang={lang}>{L('m.title')}</h1>
        <p className="mp-sub" lang={lang}>{L('m.sub')}</p>
      </header>

      <div className="mp-live" role="status" data-state={data && !error ? 'on' : 'off'}>
        <i className="mp-live-dot" aria-hidden="true" />
        <span lang={lang}>
          {data && !error && updatedAt
            ? L('m.live_on', { time: formatTime(lang, new Date(updatedAt).toISOString()) })
            : error ? L('m.live_off') : '…'}
          {isDemo() && data ? ` ${L('m.live_demo')}` : ''}
        </span>
        <button type="button" className="mp-live-btn" onClick={refresh} lang={lang}>{L('m.live_refresh')}</button>
      </div>

      <div className="mp-controls">
        <div role="group" aria-label={L('m.layers')} className="mp-layers">
          {(['shelter', 'point', 'spot'] as Layer[]).map((l) => (
            <button key={l} type="button" className="mp-toggle" aria-pressed={layers.has(l)} onClick={() => toggle(l)}>
              <Icon name={layers.has(l) ? 'check' : LAYER_ICON[l]} size={20} />
              <span lang={lang}>{L(`m.l_${l}`)}</span>
              <span className="mp-toggle-n">{places.filter((p) => p.layer === l).length}</span>
            </button>
          ))}
        </div>
        <div className="mp-selects">
          <Field label={<span lang={lang}>{L('m.kind')}</span>}>
            {(p) => (
              <select {...p} className="mp-select" value={kind} onChange={(e) => { setKind(e.target.value as ShelterKindFilter); setLimit(PAGE); }}>
                {SHELTER_KINDS.map((k) => <option key={k} value={k}>{L(`m.k_${k}`)}</option>)}
              </select>
            )}
          </Field>
          <Field label={<span lang={lang}>{L('m.district')}</span>}>
            {(p) => (
              <select {...p} className="mp-select" value={district} onChange={(e) => { setDistrict(e.target.value); setLimit(PAGE); }}>
                <option value="">{L('m.any_district')}</option>
                {DISTRICTS.map((d) => <option key={d} value={d}>{districtName(lang, d)}</option>)}
              </select>
            )}
          </Field>
          <Field label={<span lang={lang}>{L('m.search')}</span>} hint={<span lang={lang}>{L('m.search_hint')}</span>}>
            {(p) => <input {...p} className="mp-select" type="search" value={q} onChange={(e) => { setQ(e.target.value); setLimit(PAGE); }} autoComplete="off" />}
          </Field>
        </div>
      </div>

      <a className="mp-skip" href="#mp-list-h" onClick={skip} lang={lang}>{L('m.skip')}</a>

      <div className="mp-stage">
        <div className="mp-mapwrap" role="group" aria-label={L('m.map_label')}>
          <Suspense fallback={<div className="mp-wait" role="status"><Skeleton lines={4} /><span className="sr-only">{L('m.loading')}</span></div>}>
            <MapCanvas places={drawn} selected={selected} active={active} onSelect={pickOnMap} lang={lang} labelOf={labelOf} />
          </Suspense>
        </div>
        <div className="mp-side" ref={side}>
          {selected ? (
            <PlacePanel p={selected} onClose={() => setSelectedId('')} />
          ) : (
            <section className="mp-legend" aria-labelledby="mp-leg-h">
              <h2 id="mp-leg-h" lang={lang}>{L('m.legend')}</h2>
              <ul>
                <li><i className="mp-sw mp-sw-shelter" aria-hidden="true" /><span lang={lang}>{L('m.leg_shelter')}</span></li>
                <li><i className="mp-sw mp-sw-point" aria-hidden="true" /><span lang={lang}>{L('m.leg_point')}</span></li>
                <li><i className="mp-sw mp-sw-spot" aria-hidden="true" /><span lang={lang}>{L('m.leg_spot')}</span></li>
                <li><i className="mp-sw mp-sw-area" aria-hidden="true" /><span lang={lang}>{L('m.leg_area')}</span></li>
                <li><i className="mp-sw mp-sw-high" aria-hidden="true" /><span lang={lang}>{L('m.leg_high')}</span></li>
                <li><i className="mp-sw mp-sw-some" aria-hidden="true" /><span lang={lang}>{L('m.leg_some')}</span></li>
                <li><i className="mp-sw mp-sw-none" aria-hidden="true" /><span lang={lang}>{L('m.leg_none')}</span></li>
              </ul>
            </section>
          )}
        </div>
      </div>

      <div className="mp-notes">
        <p lang={lang}><Icon name="info" size={18} />{L('m.note_coords', { known: loc.known, total: loc.total, unknown: loc.unknown })}</p>
        <p lang={lang}>{reported ? L('m.note_sim', { date: reported }) : L('m.note_sim_nodate')}</p>
        <p lang={lang}>{L('m.note_blur')}</p>
        <p lang={lang}>{L('m.note_tiles')}</p>
        {!!error && !data && <p className="mp-warn" role="status" lang={lang}><Icon name="alert" size={18} />{L('m.error_title')}. {L('m.error_body')}</p>}
      </div>

      <section className="mp-list" aria-labelledby="mp-list-h">
        <SectionHeader id="mp-list-h" title={<span lang={lang}>{L('m.list')}</span>} count={visible.length} />
        <p className="fine" lang={lang}>{L('m.list_count', { n: visible.length })}</p>
        {visible.length === 0 ? (
          <p className="mp-none" lang={lang}>{L('m.list_none')}</p>
        ) : (
          <>
            <Ledger aria-label={L('m.list')}>
              {visible.slice(0, limit).map((p) => (
                <PlaceRow key={p.id} p={p} current={p.id === selectedId} onPick={setSelectedId} onActive={setActiveId} />
              ))}
            </Ledger>
            {visible.length > limit && (
              <div className="mp-more">
                <p className="fine" lang={lang}>{L('m.shown_of', { shown: limit, n: visible.length })}</p>
                <Button variant="secondary" onClick={() => setLimit((n) => n + PAGE)}><span lang={lang}>{L('m.more', { n: Math.min(PAGE, visible.length - limit) })}</span></Button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
