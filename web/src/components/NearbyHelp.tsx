import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  approxKm, EVERY_RUN_HELPLINES, mapsLinks, nearestEmergencyHospitals, nearestPolice, nearestShelterWithSpace, placeShareText, smsUri, telUri,
  type OccupancyByShelter,
} from '../../../core/src/nearby';
import { api } from '../api';
import type { LatLon } from '../../../core/src/geo';
import { Stacked, useI18n } from '../i18n';
import { dt } from './districts/text';
import { Icon, type IconName } from '../icons';
import { Banner, Button, CallRow, Card, LinkButton, Skeleton } from './ds';
import en from '../i18n/nearby2.en.json';
import hi from '../i18n/nearby2.hi.json';

// "Help near you". Static place lists are bundled (loaded on demand, then cached by the service worker), so the screen
// works offline. The volunteer's position lives only in React state: it is never put in a URL, a storage key, an SMS or a request.

export interface NearbyItem {
  kind: 'hospital' | 'police' | 'shelter';
  name: string;
  distanceKm?: number;
  tel?: string;
}

type Dict = Record<string, string>;
const DICT: Record<'en' | 'hi', Dict> = { en, hi };
const fmt = (l: 'en' | 'hi', k: string, v?: Record<string, string | number>) =>
  (DICT[l][k] ?? DICT.en[k] ?? k).replace(/\{(\w+)\}/g, (_, n: string) => (v && n in v ? String(v[n]) : `{${n}}`));

/** The active language; both (active first) only for allow-listed safety keys or `dual` (lib/langPolicy.ts). */
export function Tx({ k, v, className, dual }: { k: string; v?: Record<string, string | number>; className?: string; dual?: boolean }) {
  return <Stacked k={k} dual={dual} className={className} text={(l) => fmt(l, k, v)} />;
}

/** Neighbourhood centres for people who deny location. Approximate (to about 1 km); the UI says so. */
export const AREAS: { id: string; hi: string; en: string; lat: number; lon: number }[] = [
  { id: 'kashmere', hi: 'कश्मीरी गेट', en: 'Kashmere Gate', lat: 28.6677, lon: 77.229 },
  { id: 'oldDelhi', hi: 'जामा मस्जिद / पुरानी दिल्ली', en: 'Jama Masjid / Old Delhi', lat: 28.6507, lon: 77.2334 },
  { id: 'cp', hi: 'कनॉट प्लेस', en: 'Connaught Place', lat: 28.6315, lon: 77.2167 },
  { id: 'nizamuddin', hi: 'निज़ामुद्दीन', en: 'Nizamuddin', lat: 28.5881, lon: 77.2507 },
  { id: 'saraiKale', hi: 'सराय काले खाँ', en: 'Sarai Kale Khan', lat: 28.5882, lon: 77.2582 },
  { id: 'anandVihar', hi: 'आनंद विहार', en: 'Anand Vihar', lat: 28.6469, lon: 77.3158 },
  { id: 'laxmiNagar', hi: 'लक्ष्मी नगर', en: 'Laxmi Nagar', lat: 28.6304, lon: 77.2773 },
  { id: 'saket', hi: 'साकेत', en: 'Saket', lat: 28.5245, lon: 77.2066 },
  { id: 'dwarka', hi: 'द्वारका', en: 'Dwarka', lat: 28.5921, lon: 77.046 },
  { id: 'rohini', hi: 'रोहिणी', en: 'Rohini', lat: 28.738, lon: 77.0822 },
];

interface HospitalRow { id: string; name: string; nameHi?: string | null; lat: number; lon: number; kind?: string; emergency?: boolean | null; phone?: string | null; openingHours?: string | null }
interface PoliceRow { id: string; name: string; nameHi?: string | null; lat: number; lon: number; phone?: string | null }
interface ShelterRow { id: string; name: string; lat: number; lon: number; capacity?: number | null; purpose?: string; locationKnown?: boolean }
interface Lists { hospitals: HospitalRow[]; police: PoliceRow[]; shelters: ShelterRow[] }

/** Dynamic imports: the big OSM lists become separate chunks fetched on first use, not part of the first paint. */
let listsPromise: Promise<Lists> | null = null;
function loadLists(): Promise<Lists> {
  listsPromise ??= Promise.all([
    import('../../../data/hospitals.json'),
    import('../../../data/police-stations.json'),
    import('../../../data/shelters.json'),
  ]).then(([h, p, s]) => ({
    hospitals: (h as unknown as { items: HospitalRow[] }).items,
    police: (p as unknown as { items: PoliceRow[] }).items,
    shelters: ((s as unknown as { default?: ShelterRow[] }).default ?? (s as unknown as ShelterRow[])),
  }));
  return listsPromise;
}

// Last occupancy snapshot, kept so the bed counts survive going offline. Contains counts only, no personal data and no position.
const OCC_KEY = 'br.nearby.occ.v1';
interface OccSnap { asOf: string | null; byShelter: OccupancyByShelter; cached: boolean }
function readOcc(): OccSnap | null {
  try {
    const raw = localStorage.getItem(OCC_KEY);
    if (!raw) return null;
    const j = JSON.parse(raw) as { asOf?: string | null; byShelter?: OccupancyByShelter };
    return j.byShelter && typeof j.byShelter === 'object' ? { asOf: j.asOf ?? null, byShelter: j.byShelter, cached: true } : null;
  } catch {
    return null;
  }
}

/** Accepts the feeds reply as the API sends it; ignores anything that is not a { code: {capacity, dayCount, nightCount} } map. */
export function parseOccupancy(reply: unknown): { asOf: string | null; byShelter: OccupancyByShelter } | null {
  const occ = (reply as { occupancy?: { asOf?: unknown; byShelter?: unknown } | null } | null)?.occupancy;
  const by = occ?.byShelter;
  if (!by || typeof by !== 'object') return null;
  const out: OccupancyByShelter = {};
  for (const [k, v] of Object.entries(by as Record<string, unknown>)) {
    if (v && typeof v === 'object') {
      const o = v as Record<string, unknown>;
      const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : null);
      out[k] = { capacity: num(o.capacity), dayCount: num(o.dayCount), nightCount: num(o.nightCount) };
    } else out[k] = null;
  }
  return Object.keys(out).length ? { asOf: typeof occ?.asOf === 'string' ? occ.asOf : null, byShelter: out } : null;
}

function useOccupancy(): OccSnap | null {
  const [snap, setSnap] = useState<OccSnap | null>(() => readOcc());
  useEffect(() => {
    let alive = true;
    api.feeds()
      .then((r) => {
        const p = parseOccupancy(r);
        if (!alive || !p) return;
        try { localStorage.setItem(OCC_KEY, JSON.stringify(p)); } catch { /* storage full or blocked: keep going */ }
        setSnap({ ...p, cached: false });
      })
      .catch(() => { /* offline: keep the cached snapshot */ });
    return () => { alive = false; };
  }, []);
  return snap;
}

const distText = (km: number, lang: 'en' | 'hi') => {
  const a = approxKm(km);
  return `${fmt(lang, 'nearby2.about')} ${fmt(lang, a.unit === 'm' ? 'nearby2.m' : 'nearby2.km', { n: a.value })}`;
};

function Chipish({ tone, children }: { tone: 'ok' | 'warn' | 'bad'; children: ReactNode }) {
  const color = tone === 'ok' ? 'var(--go, #1b7a3a)' : tone === 'bad' ? 'var(--stop, #b3261e)' : 'var(--warn, #8a5a00)';
  return <span className="tag" style={{ borderColor: color, color, display: 'inline-block' }}>{children}</span>;
}

function PlaceActions({ name, at, tel, kindIcon }: { name: string; at: LatLon; tel?: string | null; kindIcon?: IconName }) {
  const { lang } = useI18n();
  const links = mapsLinks(at, name);
  const href = tel ? telUri(tel) : null;
  const sms = smsUri(null, `${name}\n${placeShareText(name, at)}`);
  return (
    <div className="nearby-actions" style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--s-2, 8px)', marginTop: 'var(--s-2, 8px)' }}>
      {href && (
        <LinkButton variant="primary" size="sm" icon="phone" href={href} aria-label={fmt(lang, 'nearby2.call_name', { name })}>
          <Tx k="nearby2.call" />
        </LinkButton>
      )}
      <LinkButton variant="secondary" size="sm" icon={kindIcon ?? 'map'} href={links.google} target="_blank" rel="noopener noreferrer" aria-label={fmt(lang, 'nearby2.navigate_name', { name })}>
        <Tx k="nearby2.navigate" />
      </LinkButton>
      <LinkButton variant="secondary" size="sm" icon="arrow" href={links.geo} aria-label={`${fmt(lang, 'nearby2.other_map')}: ${name}`}>
        <Tx k="nearby2.other_map" />
      </LinkButton>
      <LinkButton variant="secondary" size="sm" icon="doc" href={sms} aria-label={fmt(lang, 'nearby2.sms_name', { name })}>
        <Tx k="nearby2.sms" />
      </LinkButton>
    </div>
  );
}

function Row({ icon, name, km, children, actions }: { icon: IconName; name: string; km: number; children?: ReactNode; actions: ReactNode }) {
  const { lang } = useI18n();
  return (
    <li className="nearby-row" style={{ gridTemplateColumns: '44px minmax(0, 1fr)' }}>
      <span className="nearby-icon"><Icon name={icon} size={24} /></span>
      <span className="nearby-text">
        <span className="nearby-name" lang="en">{name}</span>
        <span className="nearby-kind">{distText(km, lang)}</span>
        {children}
        {actions}
      </span>
    </li>
  );
}

function Group({ id, titleKey, icon, children }: { id: string; titleKey: string; icon: IconName; children: ReactNode }) {
  return (
    <section aria-labelledby={id} style={{ marginTop: 'var(--s-4, 16px)' }}>
      <h3 id={id} className="section-title" style={{ fontSize: 'var(--fs-4, 1.1rem)' }}><Icon name={icon} size={22} /> <Tx k={titleKey} /></h3>
      {children}
    </section>
  );
}

/** Pure view of what to show for a position. Exported for tests. */
export function pickNearby(pos: LatLon, lists: Lists, occ: { asOf: string | null; byShelter: OccupancyByShelter } | null) {
  return {
    hospitals: nearestEmergencyHospitals(pos, lists.hospitals, 3),
    police: nearestPolice(pos, lists.police, 2),
    shelters: nearestShelterWithSpace(pos, lists.shelters, occ ? { byShelter: occ.byShelter, asOf: occ.asOf } : null, 3),
  };
}

function Live() {
  const { lang } = useI18n();
  const [lists, setLists] = useState<Lists | null>(null);
  const [pos, setPos] = useState<{ p: LatLon; label: string | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [denied, setDenied] = useState(false);
  const occ = useOccupancy();

  useEffect(() => { let alive = true; void loadLists().then((l) => alive && setLists(l)); return () => { alive = false; }; }, []);

  function locate() {
    if (!('geolocation' in navigator)) { setDenied(true); return; }
    setBusy(true); setDenied(false);
    navigator.geolocation.getCurrentPosition(
      (g) => { setPos({ p: { lat: g.coords.latitude, lon: g.coords.longitude }, label: null }); setBusy(false); },
      () => { setDenied(true); setBusy(false); },
      { enableHighAccuracy: false, maximumAge: 60_000, timeout: 10_000 },
    );
  }

  const shown = useMemo(() => (lists && pos ? pickNearby(pos.p, lists, occ) : null), [lists, pos, occ]);
  const asOfText = occ?.asOf ? occ.asOf.slice(0, 10) : null;

  return (
    <>
      <Banner tone="info" word={false}><Tx k="nearby2.privacy" /></Banner>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--s-2, 8px)', margin: 'var(--s-3, 12px) 0' }}>
        <Button variant="primary" icon="pin" loading={busy} onClick={locate}><Tx k={busy ? 'nearby2.locating' : 'nearby2.locate'} /></Button>
        {pos && <Button variant="secondary" size="sm" onClick={() => { setPos(null); }}><Tx k="nearby2.clear" /></Button>}
      </div>
      {denied && <Banner tone="warn" role="status"><Tx k="nearby2.denied" /></Banner>}
      <label className="picker">
        <span className="picker-label"><Tx k="nearby2.area_label" /></span>
        <select
          value={pos?.label ?? ''}
          onChange={(e) => {
            const a = AREAS.find((x) => x.id === e.target.value);
            setPos(a ? { p: { lat: a.lat, lon: a.lon }, label: a.id } : null);
          }}
        >
          <option value="">{fmt(lang, 'nearby2.area_none')}</option>
          {AREAS.map((a) => <option key={a.id} value={a.id}>{lang === 'hi' ? a.hi : a.en}</option>)}
        </select>
      </label>

      {!lists && <Skeleton lines={3} />}
      {lists && !pos && <p className="muted"><Tx k="nearby2.offline" /></p>}

      {shown && pos && (
        <div aria-live="polite">
          <p className="muted nearby-body">
            {pos.label
              ? <Tx k="nearby2.near_here" v={{ where: (() => { const a = AREAS.find((x) => x.id === pos.label)!; return lang === 'hi' ? a.hi : a.en; })() }} />
              : <Tx k="nearby2.near_gps" />}
            {' '}<Tx k="nearby2.straight" />
          </p>

          <Group id="nb-h" titleKey="nearby2.hospital_h" icon="hospital">
            {shown.hospitals.length === 0 ? <p><Tx k="nearby2.none" /></p> : (
              <ul className="nearby-list">
                {shown.hospitals.map((c) => (
                  <Row key={c.place.id} icon="hospital" name={c.place.name} km={c.place.km}
                    actions={<PlaceActions name={c.place.name} at={c.place} tel={c.place.phone} />}>
                    {c.emergency === 'confirmed'
                      ? <Chipish tone="ok"><Tx k="nearby2.emerg_yes" /></Chipish>
                      : <Chipish tone="warn"><Tx k="nearby2.emerg_unverified" /></Chipish>}
                    {c.open24x7 && <span className="nearby-kind"><Tx k="nearby2.open24" /></span>}
                    {!c.place.phone && <span className="nearby-kind"><Tx k="nearby2.no_phone" /></span>}
                  </Row>
                ))}
              </ul>
            )}
          </Group>

          <Group id="nb-p" titleKey="nearby2.police_h" icon="police">
            {shown.police.length === 0 ? <p><Tx k="nearby2.none" /></p> : (
              <ul className="nearby-list">
                {shown.police.map((p) => (
                  <Row key={p.id} icon="police" name={p.name} km={p.km} actions={<PlaceActions name={p.name} at={p} tel={p.phone} />}>
                    <Chipish tone="warn"><Tx k="nearby2.police_unverified" /></Chipish>
                    {!p.phone && <span className="nearby-kind"><Tx k="nearby2.no_phone" /></span>}
                  </Row>
                ))}
              </ul>
            )}
          </Group>

          <Group id="nb-s" titleKey="nearby2.shelter_h" icon="shelter">
            {shown.shelters.length === 0 ? <p><Tx k="nearby2.none" /></p> : (
              <ul className="nearby-list">
                {shown.shelters.map((c) => (
                  <Row key={c.place.id} icon="shelter" name={c.place.name} km={c.place.km} actions={<PlaceActions name={c.place.name} at={c.place} />}>
                    {c.status === 'space' && <Chipish tone="ok"><Tx k="nearby2.space" v={{ n: c.place.freeBeds ?? 0 }} /></Chipish>}
                    {c.status === 'full' && <Chipish tone="bad"><Tx k="nearby2.full" /></Chipish>}
                    {c.status === 'unknown' && <Chipish tone="warn"><Tx k="nearby2.bed_unknown" /></Chipish>}
                  </Row>
                ))}
              </ul>
            )}
            <p className="muted nearby-kind">
              {asOfText ? <Tx k="nearby2.asof" v={{ when: asOfText }} /> : <Tx k="nearby2.asof_none" />}
              {occ?.cached && <>{' · '}<Tx k="nearby2.cached" /></>}
            </p>
            {lists && lists.shelters.some((x) => x.locationKnown === false) && (
              <p className="muted nearby-kind" lang={lang}>
                {dt(lang, 'nb.unlocated', { n: lists.shelters.filter((x) => x.locationKnown === false).length, total: lists.shelters.length })}
              </p>
            )}
            <CallRow number="14461" tone="go" />
          </Group>
        </div>
      )}

      <Group id="nb-l" titleKey="nearby2.helplines_h" icon="phone">
        <EveryRunHelplines bare />
      </Group>
      <p className="muted nearby-kind"><Tx k="nearby2.source" /></p>
    </>
  );
}

/**
 * Ambulance, police, women and child helplines. Put on every run card and cluster card.
 * One tap each; Blanket Run never places the call.
 */
export function EveryRunHelplines({ bare = false }: { bare?: boolean }) {
  const list = (
    <div className="quick" style={{ display: 'grid', gap: 'var(--s-2, 8px)' }}>
      {EVERY_RUN_HELPLINES.map((n, i) => <CallRow key={n} number={n} tone={i < 2 ? 'stop' : 'warn'} />)}
      <p className="muted nearby-kind"><Tx k="nearby2.not_call" /></p>
    </div>
  );
  if (bare) return list;
  return (
    <Card as="section" aria-labelledby="every-run-h" className="every-run">
      <h3 id="every-run-h" className="section-title"><Icon name="alert" size={22} /> <Tx k="nearby2.every_run" /></h3>
      {list}
    </Card>
  );
}

/**
 * Without `items` it is the live screen. With `items` (older callers) it renders those rows unchanged.
 */
export function NearbyHelp({ items }: { items?: NearbyItem[] }) {
  const { lang } = useI18n();
  const rows = items && items.length > 0 ? items : null;
  return (
    <Card as="section" className="nearby" aria-labelledby="nearby-h">
      <h2 id="nearby-h" className="section-title"><Icon name="pin" size={24} /><Tx k="nearby2.title" /></h2>
      {rows ? (
        <ul className="nearby-list">
          {rows.map((r, i) => {
            const href = r.tel ? telUri(r.tel) : null;
            return (
              <li key={`${r.kind}-${i}`} className="nearby-row">
                <span className="nearby-icon"><Icon name={r.kind === 'shelter' ? 'shelter' : r.kind === 'police' ? 'police' : 'hospital'} size={24} /></span>
                <span className="nearby-text">
                  <span className="nearby-name">{r.name}</span>
                  {r.distanceKm !== undefined && <span className="nearby-kind">{distText(r.distanceKm, lang)}</span>}
                </span>
                {href && (
                  <a className="icon-btn icon-btn-filled nearby-call" href={href} aria-label={fmt(lang, 'nearby2.call_name', { name: r.name })}>
                    <Icon name="phone" size={22} />
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <Live />
      )}
    </Card>
  );
}
