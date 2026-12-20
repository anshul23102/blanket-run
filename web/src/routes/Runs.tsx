import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, isDemo, onSettled } from '../api';
import { spot } from '../data';
import { Bi, translate, useI18n } from '../i18n';
import { Cluster as ClusterIcon, Icon } from '../icons';
import { useLive } from '../live';
import { recordRedirect } from '../notify';
import type { Claim, Coverage, RedirectEvent, Run } from '../types';
import { FieldCards } from '../components/FieldCards';
import { Button, Ledger, SectionHeader, Sheet, Skeleton } from '../components/ds';
import { LowPowerSwitch, ReleaseSheet, UNDO_MS, Vx, useLowPower, type ReleaseReason } from '../components/RunFlow';
import { RedirectCard } from '../components/runs/RedirectCard';
import { ActiveRun, DoneBlock, type UndoAt } from '../components/runs/ActiveRun';
import { ClaimDetail, OnTheWay } from '../components/runs/CoordRuns';
import { RunRow } from '../components/runs/RunRows';
import { claimReasonKey, loadMine, MINE_KEY, nearbyCoverage, SEEN_KEY, SINCE_KEY, vibrate, type Done, type Mine } from '../components/runs/mine';
import { rt, Rt } from '../components/runs/text';
import { useRole } from '../components/shell/RoleGate';
import { st } from '../components/shell/text';
import { FireWarning, HelpSheet, minutesLeft, NetStrip, Toast, useNow, useToast } from '../ui';
import '../runs.css';

/**
 * #/runs and #/runs/:claimId. Volunteers: a ranked list of runs as ledger rows, and the one active-run panel with
 * the three taps (Take, Picked up, Delivered). Coordinators also see the runs on the way, holds ending soonest first.
 */
export default function Runs({ rest = [] }: { rest?: string[] }) {
  const { t, lang } = useI18n(); // also re-renders on language change
  const [role] = useRole();
  const coord = role === 'coordinator';
  const focusId = rest[0] ? decodeURIComponent(rest[0]) : null;
  const [from, setFrom] = useState<{ lat: number; lon: number } | undefined>();
  const runsLive = useLive('/runs', () => api.runs(from), [from?.lat, from?.lon]);
  const [mine, setMineState] = useState<Mine[]>(loadMine);
  const [toast, showToast, closeToast] = useToast();
  const [claimNote, setClaimNote] = useState<string | null>(null);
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
          setClaimNote(claimReasonKey((res.response as { reason?: string } | undefined)?.reason));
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
      setClaimNote(null);
      setMine((prev) => [...prev.filter((m) => m.id !== base.id), { ...base, spotId: run.shelterId, km: run.distanceKm, local: res.kind === 'queued' ? 'queued' : undefined }]);
      vibrate([40]);
      showToast({ k: res.kind === 'ok' ? 'run.claimed' : 'need.sent_offline' });
      if (carryPicked) void markPicked(base.id, true);
      window.scrollTo({ top: 0, behavior: lp.low ? 'auto' : 'smooth' });
    } else if (res.kind === 'conflict') {
      vibrate([200, 100, 200]);
      setClaimNote(claimReasonKey(res.reason));
      runsLive.refresh();
      const next = runs.find((r) => r.needId !== run.needId || r.item !== run.item);
      setHighlight(next ? `${next.needId}-${next.item}` : null);
    } else {
      showToast({ k: 'err.generic', tone: 'stop' });
    }
  }

  /** Picked up and Delivered: local at once, sent after a short undo window. A pending send is flushed if the page is hidden or closed. */
  const pending = useRef<{ timer: ReturnType<typeof setTimeout>; send: () => void } | null>(null);
  const [undoAt, setUndoAt] = useState<UndoAt>(null);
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

  const showActive = !!active && (!focusId || focusId === active.id);
  const showDone = !active && !!done;
  const bar = showActive || showDone;
  const title = st(lang, 'nav.runs');

  const activePanel = showActive && active && (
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
  );

  const detail = focusId && !showActive && !showDone ? (
    coord ? <ClaimDetail id={focusId} /> : <p className="rn-missing" role="status"><Rt k="rn.c_missing" /></p>
  ) : null;

  return (
    <div className={`sh-page rn-page${lp.low ? ' lowpower-on' : ''}${bar ? ' has-bar' : ''}`}>
      <h1>{title}</h1>
      <p className="rn-sub" lang={lang}>{rt(lang, coord ? 'rn.sub_coord' : 'rn.sub_vol')}</p>
      {isDemo() && <p className="rn-demo"><Icon name="info" size={18} /><Rt k="rn.sim" /></p>}
      <NetStrip />
      <LowPowerSwitch lp={lp} />

      {activePanel}
      {released && !active && (
        <p className="rn-released" role="status"><Vx k="v2.released" /> <span><Rt k="rn.released_more" /></span></p>
      )}
      {showDone && done && <DoneBlock d={done} undoable={undoAt?.kind === 'deliver'} onUndo={undoDeliver} onClose={() => { setDone(null); if (focusId) location.hash = '#/runs'; }} />}

      {detail}
      {focusId && (!detail || coord) && (
        <p className="rn-back"><a className="sh-link" href="#/runs"><Icon name="back" size={22} /><Rt k="rn.c_back" /></a></p>
      )}

      {coord && !focusId && <OnTheWay />}

      {!focusId && (
        <section className="rn-sec" aria-labelledby="runs-title">
          <SectionHeader
            id="runs-title"
            title={<Rt k="rn.open_title" />}
            count={runsLive.data ? runs.length : undefined}
            more={
              <span className="rn-head-acts">
                <Button variant="quiet" size="sm" icon="map" onClick={nearMe}><Bi k="run.near_me" inline /></Button>
                <Button variant="quiet" size="sm" icon="refresh" onClick={runsLive.refresh} aria-label={t('gen.refresh')} />
              </span>
            }
          />
          <p className="fine rn-sec-note"><Rt k="rn.open_sub" /></p>
          {!isDemo() && <p className="fine rn-sec-note"><Rt k="rn.cluster_live_note" /></p>}
          {claimNote && (
            <p className="rn-claimnote" role="alert"><Icon name="alert" size={22} /><Rt k={claimNote} /> <Button variant="quiet" size="sm" onClick={() => setClaimNote(null)}><Bi k="gen.close" inline /></Button></p>
          )}
          {!runsLive.data && !runsLive.error && <Skeleton lines={4} />}
          {!runsLive.data && !!runsLive.error && (
            <p className="rn-err" role="alert"><Rt k="rn.error" /> <Button variant="secondary" size="sm" onClick={runsLive.refresh}><Rt k="rn.retry" /></Button></p>
          )}
          {runsLive.data && runs.length === 0 && <p className="rn-empty" role="status"><Icon name="check_circle" size={24} /><Bi k="run.none" /></p>}
          {active && runs.length > 0 && <p className="rn-finish" role="status"><Bi k="run.finish_first" /></p>}
          <Ledger as="ol" aria-label={rt(lang, 'rn.open_title')} className="rn-list">
            {runs.map((r, i) => {
              const key = `${r.needId}-${r.item}`;
              return (
                <RunRow
                  key={key}
                  r={r}
                  rank={i + 1}
                  coverage={coverage}
                  sightings={sightings}
                  highlight={highlight === key}
                  busy={busy === key}
                  disabled={!!active}
                  onClaim={() => doClaim(r)}
                />
              );
            })}
          </Ledger>
        </section>
      )}

      {!focusId && (
        <section className="rn-safety" aria-label={t('safety.hypo_check')}>
          <Button variant="secondary" block icon="thermo" onClick={() => setHypo(true)}><Bi k="safety.hypo_check" /></Button>
          <FireWarning compact />
        </section>
      )}

      {!focusId && <FieldCards fire={false} shelterId={active && spot(active.spotId).kind === 'shelter' ? active.spotId : null} />}

      <HelpSheet open={hypo} onClose={() => setHypo(false)} startOnHypo />

      <ReleaseSheet open={releasing && !!active} mins={active ? minutesLeft(active.expiresAt, now) : 0} onClose={() => setReleasing(false)} onRelease={release} />

      <Sheet open={!!confirmCover} onClose={() => setConfirmCover(null)} labelledBy="cover-q" tone="alert">
        {confirmCover && (
          <div className="rf-sheet">
            <ClusterIcon size={40} />
            <h2 id="cover-q" className="rf-sheet-h"><Bi k="run.already_covered" /></h2>
            <p className="rf-sheet-p">
              <Bi k={confirmCover.cov.dist < 30 ? 'run.already_covered_here' : 'run.already_covered_q'} vars={{ by: confirmCover.cov.by, dist: confirmCover.cov.dist }} timeVars={{ time: confirmCover.cov.at }} />
            </p>
            <Button variant="primary" block onClick={() => setConfirmCover(null)}><Bi k="run.pick_other" /></Button>
            <Button variant="secondary" block onClick={() => { const r = confirmCover.run; setConfirmCover(null); void doClaim(r, true); }}><Bi k="run.go_anyway" /></Button>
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
