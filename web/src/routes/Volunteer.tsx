import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, onSettled } from '../api';
import { pointName, pointOf, spot } from '../data';
import { Bi, formatTime, itemQty, translate, useI18n } from '../i18n';
import { Arrow, Check, Cluster as ClusterIcon, Droplet, Eye, ItemIcon, MapIcon, Point, Refresh, Shelter as ShelterIcon, Sleep, Thermo, WomanVolunteer, WomenChildren } from '../icons';
import { useLive } from '../live';
import { metres } from '../mock';
import { recordRedirect } from '../notify';
import { ListenButton } from '../components/ListenButton';
import { runSentence } from '../lib/speak';
import type { Claim, Coverage, ItemType, RedirectEvent, Run, Sighting } from '../types';
import { AlertBanner } from '../components/AlertBanner';
import { FieldCards } from '../components/FieldCards';
import { NavigateButton } from '../components/NavigateButton';
import { En, HoldMeter, PlaceLine, LowPowerSwitch, NightSafety, ReleaseSheet, UNDO_MS, Vx, peopleCovered, useLowPower, vt, type ReleaseReason } from '../components/RunFlow';
import { routeShareText, waShareUrl } from '../lib/share';
import { EveryRunHelplines, Tx } from '../components/NearbyHelp';
import { HospitalHint, KindTag, SightingButtons, SightingLine } from '../components/Sightings';
import { clusterKind, displayPoint } from '../lib/clusters';
import { useFeeds } from '../lib/feeds';
import { Cell, FireWarning, HelpSheet, minutesLeft, NetStrip, Sheet, Toast, TopBar, useNow, useTheme, useToast } from '../ui';

/** A claim as this phone remembers it. */
type Mine = Claim & { spotId: string; km?: number; local?: 'queued'; before?: Claim['status'] };
/** What was just delivered, kept for the thank-you card and its short undo window. */
type Done = { id: string; item: ItemType; qty: number; counted?: number; undoUntil: number };
const MINE_KEY = 'br-my-claims';
const SINCE_KEY = 'br-vol-since';
const SEEN_KEY = 'br-redirects-seen';
const COVER_RADIUS_M = 200;
const TONIGHT_MS = 12 * 3600_000;

const vibrate = (p: number[]) => {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(p);
};

function loadMine(): Mine[] {
  try {
    return JSON.parse(localStorage.getItem(MINE_KEY) ?? '[]') as Mine[];
  } catch {
    return [];
  }
}

function nearbyCoverage(spotId: string, coverage: Coverage[] = [], now = Date.now()): (Coverage & { dist: number }) | null {
  const s = spot(spotId);
  if (s.lat === null || s.lon === null) return null;
  const hits = coverage
    .filter((c) => now - new Date(c.at).getTime() < TONIGHT_MS)
    .map((c) => ({ ...c, dist: metres({ lat: s.lat!, lon: s.lon! }, c) }))
    .filter((c) => c.dist <= COVER_RADIUS_M)
    .sort((a, b) => a.dist - b.dist);
  return hits[0] ?? null;
}

export default function Volunteer() {
  const { t } = useI18n(); // also re-renders on language change
  const [theme, toggleTheme] = useTheme('volunteer', 'night');
  const [from, setFrom] = useState<{ lat: number; lon: number } | undefined>();
  const runsLive = useLive('/runs', () => api.runs(from), [from?.lat, from?.lon]);
  const [mine, setMineState] = useState<Mine[]>(loadMine);
  const [toast, showToast, closeToast] = useToast();
  const [redirect, setRedirect] = useState<{ ev: RedirectEvent; old: Mine } | null>(null);
  const [confirmCover, setConfirmCover] = useState<{ run: Run; cov: Coverage & { dist: number } } | null>(null);
  const [released, setReleased] = useState(false);
  const [hypo, setHypo] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [highlight, setHighlight] = useState<string | null>(null);
  const lp = useLowPower();
  const now = useNow(lp.low ? 60_000 : 15_000);
  const [releasing, setReleasing] = useState(false);
  const [done, setDone] = useState<Done | null>(null);

  const setMine = useCallback((fn: (m: Mine[]) => Mine[]) => {
    setMineState((prev) => {
      const next = fn(prev);
      localStorage.setItem(MINE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const active = mine.find((c) => c.status === 'held' || c.status === 'picked') ?? null;

  /* Server truth for my claims (when the API offers it), merged with what this phone knows. */
  const mineLive = useLive('/claims/mine', api.myClaims);
  useEffect(() => {
    const server = mineLive.data;
    if (!server || server.length === 0) return;
    setMine((prev) => prev.map((m) => {
      const s = server.find((x) => x.id === m.id);
      if (!s) return m;
      // Never step backwards (an optimistic "picked" inside its undo window stays picked), and
      // leave 'redirected' to the redirect event, which also shows the full-screen card.
      const rank = { held: 0, picked: 1, delivered: 2, expired: 2, redirected: 2 } as const;
      if (s.status === 'redirected' || m.status === 'redirected' || rank[s.status] < rank[m.status]) return { ...m, local: undefined };
      return { ...m, status: s.status, local: undefined };
    }));
  }, [mineLive.data, setMine]);

  /* Redirects arrive on the volunteer channel. */
  const since = useRef(localStorage.getItem(SINCE_KEY) ?? new Date(Date.now() - 3600_000).toISOString());
  const events = useLive('/vol', () => api.volEvents(since.current));
  useEffect(() => {
    const evs = events.data;
    if (!evs || evs.length === 0) return;
    const seen = new Set<string>(JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]') as string[]);
    for (const ev of evs) {
      since.current = ev.at > since.current ? ev.at : since.current;
      const old = loadMine().find((m) => m.id === ev.claimId);
      if (old && !seen.has(ev.claimId) && old.status !== 'delivered') {
        seen.add(ev.claimId);
        localStorage.setItem(SEEN_KEY, JSON.stringify([...seen]));
        setMine((prev) => prev.map((m) => (m.id === ev.claimId ? { ...m, status: 'redirected', before: m.status } : m)));
        setRedirect({ ev, old: { ...old, before: old.before ?? old.status } });
        vibrate([200, 100, 200]);
        recordRedirect(ev.claimId, ev.at);
      }
    }
    localStorage.setItem(SINCE_KEY, since.current);
  }, [events.data, setMine]);

  /* A claim that sat in the outbox and later met a 409. */
  useEffect(
    () =>
      onSettled((req, res) => {
        if (req.kind !== 'claim') return;
        const id = (req.body as { claimId: string }).claimId;
        if (res.status === 'rejected') {
          setMine((prev) => prev.filter((m) => m.id !== id));
          showToast({ k: 'run.taken_by_other', tone: 'warn' });
          runsLive.refresh();
        } else {
          setMine((prev) => prev.map((m) => (m.id === id ? { ...m, local: undefined } : m)));
        }
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  /* Keep the screen awake while carrying items (Chrome Android). */
  useEffect(() => {
    if (!active || lp.low || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    navigator.wakeLock.request('screen').then((l) => (lock = l)).catch(() => {});
    return () => void lock?.release().catch(() => {});
  }, [active?.id, lp.low]);

  const coverage = runsLive.data?.coverage;
  const sightings = runsLive.data?.sightings;
  const feeds = useFeeds();
  const runs = useMemo(() => {
    const list = runsLive.data?.runs ?? [];
    // Five distinct destinations: the best run for each need (its other items show once it is claimed).
    const seen = new Set<string>();
    return list
      .filter((r) => !mine.some((m) => m.needId === r.needId && m.item === r.item && (m.status === 'held' || m.status === 'picked')))
      .filter((r) => (seen.has(r.needId) ? false : (seen.add(r.needId), true)))
      .slice(0, 5);
  }, [runsLive.data, mine]);

  async function doClaim(run: Run, skipCoverCheck = false, carryPicked = false, qty = run.qty) {
    if (!skipCoverCheck && spot(run.shelterId).kind === 'cluster') {
      const cov = nearbyCoverage(run.shelterId, coverage);
      if (cov) {
        setConfirmCover({ run, cov });
        return;
      }
    }
    setBusy(`${run.needId}-${run.item}`);
    const res = await api.claim({ pointId: run.pointId, needId: run.needId, item: run.item, qty });
    setBusy(null);
    if (res.kind === 'ok' || res.kind === 'queued') {
      const base: Claim = res.kind === 'ok'
        ? res.claim
        : { id: res.claimId, volunteerId: '', pointId: run.pointId, needId: run.needId, item: run.item, qty, status: 'held', createdAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 45 * 60_000).toISOString() };
      setReleased(false);
    setMine((prev) => [...prev.filter((m) => m.id !== base.id), { ...base, spotId: run.shelterId, km: run.distanceKm, local: res.kind === 'queued' ? 'queued' : undefined }]);
      vibrate([40]);
      showToast({ k: res.kind === 'ok' ? 'run.claimed' : 'need.sent_offline' });
      if (carryPicked) void markPicked(base.id, true);
      window.scrollTo({ top: 0, behavior: lp.low ? 'auto' : 'smooth' });
    } else if (res.kind === 'conflict') {
      vibrate([200, 100, 200]);
      showToast({ k: 'run.taken_full', tone: 'warn' });
      runsLive.refresh();
      const next = runs.find((r) => r.needId !== run.needId || r.item !== run.item);
      setHighlight(next ? `${next.needId}-${next.item}` : null);
    } else {
      showToast({ k: 'err.generic', tone: 'stop' });
    }
  }

  /** Picked up and Delivered: local at once, sent after a short undo window. A pending send is flushed if the page is hidden or closed. */
  const pending = useRef<{ timer: ReturnType<typeof setTimeout>; send: () => void } | null>(null);
  const [undoAt, setUndoAt] = useState<{ kind: 'pick' | 'deliver'; until: number } | null>(null);
  const flush = useCallback(() => {
    const p = pending.current;
    if (!p) return;
    clearTimeout(p.timer);
    pending.current = null;
    p.send();
  }, []);
  useEffect(() => {
    const hide = () => { if (document.visibilityState === 'hidden') flush(); };
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', flush);
    return () => { document.removeEventListener('visibilitychange', hide); window.removeEventListener('pagehide', flush); flush(); };
  }, [flush]);
  function defer(kind: 'pick' | 'deliver', send: () => void) {
    flush();
    const timer = setTimeout(() => { pending.current = null; setUndoAt(null); send(); }, UNDO_MS);
    pending.current = { timer, send };
    setUndoAt({ kind, until: Date.now() + UNDO_MS });
  }
  function cancelPending() {
    if (pending.current) clearTimeout(pending.current.timer);
    pending.current = null;
    setUndoAt(null);
  }

  async function markPicked(id: string, immediate = false) {
    setMine((prev) => prev.map((m) => (m.id === id ? { ...m, status: 'picked' } : m)));
    vibrate([40]);
    if (immediate) {
      void api.picked(id);
      return;
    }
    defer('pick', () => void api.picked(id));
    showToast({ k: 'run.picked_up', undo: undoPick(id) });
  }
  const undoPick = (id: string) => () => {
    cancelPending();
    setMine((prev) => prev.map((m) => (m.id === id ? { ...m, status: 'held' } : m)));
  };

  /** Delivered is one tap with a 6 s undo, not a question: the undo is the safety net. */
  function markDelivered(c: Mine, quiet?: { asleep: number; woke: number }) {
    setMine((prev) => prev.map((m) => (m.id === c.id ? { ...m, status: 'delivered' } : m)));
    vibrate([40, 60, 40]);
    const counted = quiet ? quiet.asleep + quiet.woke : undefined;
    setDone({ id: c.id, item: c.item, qty: c.qty, counted, undoUntil: Date.now() + UNDO_MS });
    defer('deliver', () => {
      void api.delivered(c.id, quiet ? { ...quiet, by: localStorage.getItem('br-group') ?? translate('en', 'board.volunteer_demo') } : undefined).then(() => runsLive.refresh());
    });
  }
  function undoDeliver() {
    if (!done) return;
    cancelPending();
    setMine((prev) => prev.map((m) => (m.id === done.id ? { ...m, status: 'picked' } : m)));
    setDone(null);
  }

  /** "I can't make it": there is no cancel endpoint, so this hands the run back on this phone only; the server hold ends by itself. */
  function release(_reason: ReleaseReason) {
    if (!active) return;
    const id = active.id;
    setReleasing(false);
    setMine((prev) => prev.filter((m) => m.id !== id));
    setReleased(true);
  }

  function nearMe() {
    navigator.geolocation?.getCurrentPosition(
      (p) => setFrom({ lat: p.coords.latitude, lon: p.coords.longitude }),
      () => setFrom(undefined),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300_000 },
    );
  }

  return (
    <div className={`screen phone volunteer${lp.low ? ' lowpower-on' : ''}`}>
      <TopBar titleKey="role.volunteer" theme={theme} onTheme={toggleTheme} />
      <NetStrip />
      <LowPowerSwitch lp={lp} />
      {feeds.alerts.length > 0 && <AlertBanner alerts={feeds.alerts} demo={feeds.demo} compact />}

      {active && (
        <ActiveRun
          c={active}
          now={now}
          coverage={coverage}
          sightings={sightings}
          onPicked={() => markPicked(active.id)}
          onDeliver={() => markDelivered(active)}
          onRelease={() => setReleasing(true)}
          undoAt={undoAt}
          onUndo={() => (undoAt?.kind === 'deliver' ? undoDeliver() : undoPick(active.id)())}
          onQuietDone={(q) => markDelivered(active, q)}
        />
      )}

      {released && !active && <p className="note" role="status"><Vx k="v2.released" /></p>}
      {!active && done && <DoneCard d={done} undoable={undoAt?.kind === 'deliver'} onUndo={undoDeliver} onClose={() => setDone(null)} />}

      <section className="runs" aria-labelledby="runs-title">
        <div className="runs-head">
          <h2 id="runs-title" className="section-title"><Bi k="run.top" /></h2>
          <button type="button" className="btn btn-small" onClick={nearMe}><MapIcon size={20} /><Bi k="run.near_me" inline /></button>
          <button type="button" className="icon-btn" onClick={runsLive.refresh} aria-label={t('gen.refresh')}><Refresh size={22} /></button>
        </div>
        {runsLive.data && runs.length === 0 && <p className="empty"><Check size={22} /><Bi k="run.none" /></p>}
        {active && runs.length > 0 && <p className="note" role="status"><Bi k="run.finish_first" /></p>}
        <ol className="run-list">
          {runs.map((r) => {
            const key = `${r.needId}-${r.item}`;
            return (
              <li key={key}>
                <RunCard
                  r={r}
                  coverage={coverage}
                  sightings={sightings}
                  highlight={highlight === key}
                  busy={busy === key}
                  disabled={!!active}
                  onClaim={() => doClaim(r)}
                />
              </li>
            );
          })}
        </ol>
      </section>

      <section className="safety-row">
        <button type="button" className="btn btn-ghost btn-block" onClick={() => setHypo(true)}>
          <Thermo size={24} /><Bi k="safety.hypo_check" />
        </button>
        <FireWarning compact />
      </section>

      <FieldCards fire={false} shelterId={active && spot(active.spotId).kind === 'shelter' ? active.spotId : null} />

      <HelpSheet open={hypo} onClose={() => setHypo(false)} startOnHypo />

      <ReleaseSheet open={releasing && !!active} mins={active ? minutesLeft(active.expiresAt, now) : 0} onClose={() => setReleasing(false)} onRelease={release} />

      <Sheet open={!!confirmCover} onClose={() => setConfirmCover(null)} labelledBy="cover-q" tone="alert">
        {confirmCover && (
          <div className="confirm">
            <ClusterIcon size={56} />
            <h2 id="cover-q" className="confirm-q"><Bi k="run.already_covered" /></h2>
            <p className="lede">
              <Bi k={confirmCover.cov.dist < 30 ? 'run.already_covered_here' : 'run.already_covered_q'} vars={{ by: confirmCover.cov.by, dist: confirmCover.cov.dist }} timeVars={{ time: confirmCover.cov.at }} />
            </p>
            <button type="button" className="btn btn-ghost btn-block" onClick={() => setConfirmCover(null)}><Bi k="run.pick_other" /></button>
            <button type="button" className="btn btn-warn btn-block" onClick={() => { const r = confirmCover.run; setConfirmCover(null); void doClaim(r, true); }}>
              <Bi k="run.go_anyway" />
            </button>
          </div>
        )}
      </Sheet>

      {redirect && (
        <RedirectCard
          ev={redirect.ev}
          old={redirect.old}
          onAccept={async () => {
            const { ev, old } = redirect;
            setRedirect(null);
            if (ev.newRun) await doClaim(ev.newRun, true, old.before === 'picked', Math.min(ev.newRun.qty, old.qty));
          }}
          onClose={() => setRedirect(null)}
        />
      )}

      <Toast msg={toast} onClose={closeToast} />
    </div>
  );
}

function Route({ pointId, spotId }: { pointId: string; spotId: string }) {
  const { lang } = useI18n();
  const s = spot(spotId);
  return (
    <div className="route">
      <div className="route-leg">
        <Point size={22} />
        <span className="route-place"><En>{pointName(pointId)}</En></span>
      </div>
      <Arrow size={20} className="route-arrow" />
      <div className="route-leg">
        {s.kind === 'cluster' ? <ClusterIcon size={22} /> : <ShelterIcon size={22} />}
        <span className="route-place">{s.kind === 'cluster' && lang === 'hi' && s.nameHi ? <span lang="hi">{s.nameHi}</span> : <span lang="en">{s.name}</span>}</span>
      </div>
    </div>
  );
}

function ClusterLines({ spotId, item, coverage, sightings }: { spotId: string; item: ItemType; coverage?: Coverage[]; sightings?: Sighting[] }) {
  const { t, lang } = useI18n();
  const s = spot(spotId);
  if (s.kind !== 'cluster' || !s.approxPeople) return null;
  const cov = coverage?.filter((c) => c.spotId === spotId).sort((a, b) => b.at.localeCompare(a.at))[0];
  const kind = clusterKind({ kind: s.clusterKind });
  return (
    <>
      {kind !== 'street' && <p className="need-kind"><KindTag kind={kind} /></p>}
      {kind === 'hospital' && <HospitalHint />}
      {s.sensitive && (
        <p className="sens-note" role="note"><WomenChildren size={22} /><span><Bi k="cluster.sensitive_note" /><span className="muted" lang={lang}> {t('cluster.sensitive_ask')}</span></span></p>
      )}
      <SightingLine sightings={sightings} clusterId={spotId} />
      <p className="load" lang={lang}>{t('run.load', { n: s.approxPeople, item: itemQty(item, Math.ceil(s.approxPeople * 1.1), lang) })} · <span className="muted">{t('demo.cluster')}</span></p>
      {cov && <p className="cov cov-yes" lang={lang}>{t('run.covered_tonight', { by: cov.by, time: formatTime(lang, cov.at) })}</p>}
    </>
  );
}

function RunCard({ r, coverage, sightings, highlight, busy, disabled, onClaim }: { r: Run; coverage?: Coverage[]; sightings?: Sighting[]; highlight: boolean; busy: boolean; disabled: boolean; onClaim: () => void }) {
  const { t, lang } = useI18n();
  const s = spot(r.shelterId);
  return (
    <article className={`run${highlight ? ' run-next' : ''}`}>
      <div className="run-top">
        <ItemIcon item={r.item} size={52} />
        <div className="run-what">
          <Cell size="lg" label={itemQty(r.item, r.qty, lang)}>{r.qty}</Cell>
          <Bi k={`item.${r.item}`} />
        </div>
        <div className="run-km">
          <Cell size="sm">{r.distanceKm}</Cell>
          <span className="muted">{t('run.km')}</span>
        </div>
      </div>
      <Route pointId={r.pointId} spotId={r.shelterId} />
      <ClusterLines spotId={r.shelterId} item={r.item} coverage={coverage} sightings={sightings} />
      {(r.flags?.womanVolunteer || r.flags?.washShelterBlankets) && (
        <ul className="flags" aria-label={t('run.notes')}>
          {r.flags.womanVolunteer && <li className="flag-chip"><WomanVolunteer size={20} /><Bi k="run.flag_woman" /></li>}
          {r.flags.washShelterBlankets && <li className="flag-chip"><Droplet size={20} /><Bi k="run.flag_wash" /></li>}
        </ul>
      )}
      {s.kind === 'cluster' && <SightingButtons clusterId={r.shelterId} />}
      <div className="run-foot">
        <span className="tag" title={t('run.priority')}>{t('run.priority')} {r.priority}</span>
        {s.purpose === 'family' || s.purpose === 'women' ? <WomenChildren size={20} /> : null}
      </div>
      <button type="button" className="btn btn-primary btn-block" onClick={onClaim} disabled={busy || disabled} aria-busy={busy}>
        <Bi k="run.claim_short" />
      </button>
    </article>
  );
}

function ActiveRun({ c, now, coverage, sightings, undoAt, onPicked, onDeliver, onRelease, onUndo, onQuietDone }: {
  c: Mine; now: number; coverage?: Coverage[]; sightings?: Sighting[]; undoAt: { kind: 'pick' | 'deliver'; until: number } | null;
  onPicked: () => void; onDeliver: () => void; onRelease: () => void; onUndo: () => void; onQuietDone: (q: { asleep: number; woke: number }) => void;
}) {
  const { t, lang } = useI18n();
  const s = spot(c.spotId);
  const mins = minutesLeft(c.expiresAt, now);
  const p = pointOf(c.pointId);
  // A women/children cluster is only ever pointed to by area (2 decimals, about 1 km) for a volunteer.
  const pin = s.lat !== null ? displayPoint({ lat: s.lat, lon: s.lon! }, s.sensitive, 'volunteer') : null;
  const dest = c.status === 'held' ? p && { lat: p.lat, lon: p.lon } : pin ? { lat: pin.lat, lon: pin.lon } : null;
  const blurred = c.status !== 'held' && !!pin?.blurred;
  const isCluster = s.kind === 'cluster';
  const share = dest ? waShareUrl(routeShareText({ label: s.name, lat: dest.lat, lng: dest.lon }, 'hi')) : undefined;
  const undoSecs = useUndoSeconds(undoAt?.until);
  const nextKey = c.status === 'held' ? 'v2.next_pick' : isCluster ? 'v2.next_quiet' : c.km ? 'v2.next_drop_km' : 'v2.next_drop';
  return (
    <section className="active" aria-labelledby="active-title">
      <h2 id="active-title" className="section-title"><Bi k="run.current" /></h2>
      <div className="active-card">
        <div className="run-top">
          <ItemIcon item={c.item} size={60} />
          <div className="run-what">
            <Cell size="xl">{c.qty}</Cell>
            <Bi k={`item.${c.item}`} />
          </div>
          {c.status === 'held' && (
            <div className="run-km">
              <Cell size="sm" tone={mins <= 10 ? 'stop' : mins <= 20 ? 'warn' : undefined} label={t('run.hold_countdown', { n: mins })}>{mins}</Cell>
              <span className="muted">{t('run.hold_left')}</span>
            </div>
          )}
        </div>
        <HoldMeter mins={mins} status={c.status === 'picked' ? 'picked' : 'held'} onKeep={onPicked} onRelease={onRelease} />
        <p className="next-step" aria-live="polite">
          <span className="next-label"><Vx k="v2.next_label" /></span>
          <span className="next-line">
            <PlaceLine k={nextKey} nameEn={isCluster || c.status === 'picked' ? s.name : pointName(c.pointId)} nameHi={isCluster || c.status === 'picked' ? s.nameHi : null} v={{ n: c.qty, item: itemQty(c.item, c.qty, lang).replace(/^\d+\s*/, ''), km: c.km ?? '' }} />
          </span>
        </p>
        <ListenButton text={runSentence({ [c.item]: c.qty }, s.nameHi ?? s.name)} lang={lang} />
        <ol className="steps" aria-label={t('run.progress')}>
          <li className="step step-done"><Check size={18} /><Bi k="step.claimed" /></li>
          <li className={`step${c.status === 'picked' ? ' step-done' : ' step-now'}`}><Bi k="run.picked_up" /></li>
          <li className={`step${c.status === 'picked' ? ' step-now' : ''}`}><Bi k="run.delivered" /></li>
        </ol>
        <p className="active-where">
          <Bi k={c.status === 'held' ? 'run.pickup_point' : 'run.drop_to'} />
        </p>
        <Route pointId={c.pointId} spotId={c.spotId} />
        <ClusterLines spotId={c.spotId} item={c.item} coverage={coverage} sightings={sightings} />
        {c.local === 'queued' && <p className="note"><Bi k="need.sent_offline" /></p>}
        {blurred && <p className="note"><Bi k="cluster.pin_blurred" inline /></p>}
        {c.status === 'picked' && <NightSafety now={now} shareHref={share} />}
        {dest && <NavigateButton lat={dest.lat} lon={dest.lon} label={s.name} />}
        {isCluster && <SightingButtons clusterId={c.spotId} />}
        <details className="dq">
          <summary><Tx k="nearby2.every_run" /></summary>
          <EveryRunHelplines bare />
        </details>
        {c.status === 'held'
          ? <button type="button" className="btn btn-ghost btn-block" onClick={onRelease}><Vx k="v2.cant_make" /></button>
          : <p className="muted"><Vx k="v2.picked_cannot" /></p>}
      </div>
      <div className={`vol-bar${undoAt ? ' has-undo' : ''}`}>
        {c.status === 'held' && (
          <button type="button" className="btn btn-primary btn-block btn-xl" onClick={onPicked}>
            <Bi k="run.picked_up" />
          </button>
        )}
        {c.status === 'picked' && !isCluster && (
          <button type="button" className="btn btn-go btn-block btn-xl" onClick={onDeliver}>
            <Check size={26} /><Bi k="run.delivered" />
          </button>
        )}
        {c.status === 'picked' && isCluster && <QuietMode max={c.qty} onDone={onQuietDone} />}
        {undoAt?.kind === 'pick' && (
          <button type="button" className="btn btn-ghost btn-undo btn-xl" onClick={onUndo}><Vx k="v2.undo_in" v={{ n: undoSecs }} /></button>
        )}
      </div>
    </section>
  );
}

/** Whole seconds left in an undo window, ticking once a second only while the window is open. */
function useUndoSeconds(until?: number): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!until) return;
    const tick = () => setN(Math.max(0, Math.ceil((until - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [until]);
  return n;
}

/** After "Delivered": plain words on what it covers, and the undo while it is still open. */
function DoneCard({ d, undoable, onUndo, onClose }: { d: Done; undoable: boolean; onUndo: () => void; onClose: () => void }) {
  const { lang } = useI18n();
  const secs = useUndoSeconds(undoable ? d.undoUntil : undefined);
  const n = peopleCovered(d.qty, d.counted);
  return (
    <section className="done-card" role="status" aria-labelledby="done-title">
      <h2 id="done-title"><Vx k="v2.done_title" /></h2>
      <p lang={lang}>{vt(lang, 'v2.done_items', { n: d.qty, item: itemQty(d.item, d.qty, lang).replace(/^\d+\s*/, '') })}</p>
      <p className="done-people"><Vx k={d.counted !== undefined ? 'v2.done_counted' : 'v2.done_people'} v={{ n }} /></p>
      <div className="vol-bar has-undo">
        <button type="button" className="btn btn-primary btn-block btn-xl" onClick={onClose}><Check size={24} /><Vx k="v2.done_next" /></button>
        {undoable && secs > 0 && <button type="button" className="btn btn-ghost btn-undo btn-xl" onClick={onUndo}><Vx k="v2.undo_in" v={{ n: secs }} /></button>}
      </div>
    </section>
  );
}

/** Quiet mode at a street cluster: one big tap per person covered. Counts only. */
function QuietMode({ max, onDone }: { max: number; onDone: (q: { asleep: number; woke: number }) => void }) {
  const { t, lang } = useI18n();
  const [woke, setWoke] = useState(false);
  const [counts, setCounts] = useState({ asleep: 0, woke: 0 });
  const total = counts.asleep + counts.woke;
  const tap = () => {
    if (total >= max) return;
    vibrate([25]);
    setCounts((c) => (woke ? { ...c, woke: c.woke + 1 } : { ...c, asleep: c.asleep + 1 }));
  };
  return (
    <div className="quiet">
      <p className="quiet-head"><Sleep size={22} /><Bi k="run.quiet_title" inline /><span className="muted" lang={lang}>{t('run.quiet_note')}</span></p>
      <button type="button" className="btn btn-quiet btn-block" onClick={tap} disabled={total >= max}>
        <span className="quiet-plus">+1</span>
        <Bi k={woke ? 'quiet.btn_woke' : 'quiet.btn_asleep'} />
        <Cell size="lg">{total}</Cell>
      </button>
      <div className="quiet-row">
        <button type="button" className={`switch${woke ? ' switch-on' : ''}`} role="switch" aria-checked={woke} onClick={() => setWoke((w) => !w)}>
          <span className="switch-track" aria-hidden="true"><span className="switch-thumb" /></span>
          <Eye size={20} />
          <Bi k="run.quiet_woke" />
        </button>
        <span className="muted quiet-split">
          <Sleep size={16} /> {counts.asleep} · <Eye size={16} /> {counts.woke}
        </span>
      </div>
      <button type="button" className="btn btn-go btn-block btn-xl" onClick={() => onDone(counts)} disabled={total === 0}>
        <Check size={26} /><Bi k="run.delivered" /><Cell size="sm">{total}/{max}</Cell>
      </button>
    </div>
  );
}

function RedirectCard({ ev, old, onAccept, onClose }: { ev: RedirectEvent; old: Mine; onAccept: () => void; onClose: () => void }) {
  const { t, lang } = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), []);
  const next = ev.newRun ? spot(ev.newRun.shelterId) : null;
  const place = next ? (lang === 'hi' && next.nameHi ? next.nameHi : next.name) : '';
  return (
    <div className="redirect" role="alertdialog" aria-modal="true" aria-labelledby="redirect-title" tabIndex={-1} ref={ref}>
      <div className="redirect-in">
        <p className="redirect-kicker"><Bi k="run.plan_changed" /></p>
        <div className="redirect-from">
          <s>{spot(old.spotId).name}</s>
        </div>
        {next && ev.newRun ? (
          <>
            <h2 id="redirect-title" className="redirect-title">
              <span lang={lang}>{t('run.go_instead', { place })}</span>
            </h2>
            <div className="redirect-what">
              <ItemIcon item={ev.newRun.item} size={56} />
              <Cell size="xl">{Math.min(ev.newRun.qty, old.qty)}</Cell>
              <Cell size="sm">{ev.newRun.distanceKm}</Cell>
              <span className="muted">{t('run.km')}</span>
            </div>
            {next.kind === 'cluster' && next.approxPeople && <p className="load" lang={lang}>{t('run.load', { n: next.approxPeople, item: itemQty(ev.newRun.item, Math.ceil(next.approxPeople * 1.1), lang) })}</p>}
            <p className="lede"><Bi k="run.redirect_why" /></p>
            <button type="button" className="btn btn-primary btn-block btn-xl" onClick={onAccept}><Bi k="run.go_instead_btn" /></button>
          </>
        ) : (
          <>
            <h2 id="redirect-title" className="redirect-title"><Bi k="run.no_new_run" /></h2>
            <button type="button" className="btn btn-primary btn-block btn-xl" onClick={onClose}><Bi k="gen.close" /></button>
          </>
        )}
      </div>
    </div>
  );
}
