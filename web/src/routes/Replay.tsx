/**
 * Replay of a recorded night. Plays data/replay-*.json (Task 8) when it
 * exists; until then a short sample built from the demo seed plays instead,
 * and says so. Needs are simulated on real DUSIB shelters.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { seedState } from '../mock';
import { pointName, spot } from '../data';
import { Bi, formatTime, useI18n, type Lang } from '../i18n';
import { ItemIcon, Pause, Play } from '../icons';
import { coldLevel } from '@br/core';
import type { ColdNight, ItemType } from '../types';
import '../a11y-extra.css';
import '../reports.css';
import { Cell, NightBanner, TopBar, useTheme } from '../ui';

type EvType = 'need' | 'stock' | 'claim' | 'picked' | 'delivered' | 'reduce' | 'cover' | 'warning' | 'redirect';
interface ReplayEvent {
  t: number;
  type: EvType;
  payload: Record<string, unknown>;
}

const files = import.meta.glob<{ default: unknown }>('../../../data/replay-*.json');
const START_HOUR = 21; // t = 0 is 9 PM

function sampleEvents(): ReplayEvent[] {
  const s = seedState(new Date('2026-01-15T21:00:00+05:30'));
  const ev: ReplayEvent[] = [];
  s.stock.forEach((st, i) => ev.push({ t: i * 30, type: 'stock', payload: { pointId: st.pointId, counts: st.available } }));
  s.needs.filter((n) => n.status === 'open').forEach((n, i) => {
    const item = (Object.keys(n.requested)[0] ?? 'blanket') as ItemType;
    const qty = n.requested[item] ?? 0;
    const t0 = 300 + i * 420;
    ev.push({ t: t0, type: 'need', payload: { needId: n.id, shelterId: n.shelterId, item, qty } });
    ev.push({ t: t0 + 240, type: 'claim', payload: { needId: n.id, shelterId: n.shelterId, pointId: i % 2 ? 'P1' : 'P3', item, qty } });
    ev.push({ t: t0 + 1500, type: 'picked', payload: { needId: n.id, shelterId: n.shelterId, item, qty } });
    if (i === 4) ev.push({ t: t0 + 2100, type: 'reduce', payload: { needId: n.id, shelterId: n.shelterId, item, qty: Math.round(qty / 2) } });
    ev.push({ t: t0 + 3300, type: 'delivered', payload: { needId: n.id, shelterId: n.shelterId, item, qty } });
  });
  return ev.sort((a, b) => a.t - b.t);
}

/** The recorded clock: t seconds after 9 PM, written in the same time format as the rest of the app. */
function clock(lang: Lang, t: number): string {
  const total = START_HOUR * 3600 + t;
  return formatTime(lang, new Date(2026, 0, 15, Math.floor(total / 3600) % 24, Math.floor((total % 3600) / 60)));
}

const SPEEDS = [10, 60, 300];

/** The recorded-night player: used on #/reports/replay and on the old #/replay page. */
export function ReplayPlayer() {
  const { t, lang } = useI18n();
  const [events, setEvents] = useState<ReplayEvent[] | null>(null);
  const [fileNight, setFileNight] = useState<ColdNight | null>(null);
  const [isSample, setIsSample] = useState(false);
  const [pos, setPos] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(60);
  const last = useRef<number | null>(null);

  useEffect(() => {
    const loaders = Object.values(files);
    if (loaders.length === 0) {
      setEvents(sampleEvents());
      setIsSample(true);
      return;
    }
    loaders[0]!().then((m) => {
      const raw = m.default as ReplayEvent[] | { events: ReplayEvent[]; night?: ColdNight };
      if (!Array.isArray(raw) && raw.night) setFileNight(raw.night);
      setEvents((Array.isArray(raw) ? raw : raw.events).slice().sort((a, b) => a.t - b.t));
    }).catch(() => {
      setEvents(sampleEvents());
      setIsSample(true);
    });
  }, []);

  const end = events?.at(-1)?.t ?? 1;
  useEffect(() => {
    if (!playing) {
      last.current = null;
      return;
    }
    let raf = 0;
    const step = (ts: number) => {
      if (last.current !== null) {
        const dt = ((ts - last.current) / 1000) * speed;
        setPos((p) => {
          const n = Math.min(end, p + dt);
          if (n >= end) setPlaying(false);
          return n;
        });
      }
      last.current = ts;
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed, end]);

  /** Resolve where each event happened: claims carry needId, deliveries carry claimId or a cluster. */
  const resolved = useMemo(() => {
    const needSpot = new Map<string, string>();
    const claimInfo = new Map<string, { needId?: string; item?: ItemType; qty?: number; spot?: string }>();
    return (events ?? []).map((e) => {
      const p = e.payload;
      if (e.type === 'need' && p.needId && p.shelterId) needSpot.set(String(p.needId), String(p.shelterId));
      const to = p.to as { clusterId?: string; shelterId?: string; needId?: string } | undefined;
      let spotId = (p.shelterId ?? p.clusterId ?? to?.clusterId ?? to?.shelterId ?? p.headingTo) as string | undefined;
      if (!spotId && to?.needId) spotId = needSpot.get(to.needId);
      if (!spotId && p.needId) spotId = needSpot.get(String(p.needId));
      if (e.type === 'claim' && p.claimId) claimInfo.set(String(p.claimId), { needId: p.needId as string, item: p.item as ItemType, qty: p.qty as number, spot: spotId });
      const ci = p.claimId ? claimInfo.get(String(p.claimId)) : undefined;
      if (!spotId && ci) spotId = ci.spot;
      const requested = p.requested as Record<string, number> | undefined;
      const item = (p.item ?? ci?.item ?? (requested ? Object.keys(requested)[0] : undefined)) as ItemType | undefined;
      const qty = (p.qty ?? ci?.qty ?? (requested && item ? requested[item] : undefined)) as number | undefined;
      return { ...e, spotId, item, qty, needId: (p.needId ?? p.fromNeedId ?? ci?.needId) as string | undefined };
    });
  }, [events]);
  const shownR = useMemo(() => resolved.filter((e) => e.t <= pos), [resolved, pos]);
  const stats = useMemo(() => {
    const want = new Map<string, number>();
    const got = new Map<string, number>();
    let delivered = 0;
    let redirects = 0;
    for (const e of shownR) {
      const id = e.needId ?? '';
      if (e.type === 'need') {
        const req = e.payload.requested as Record<string, number> | undefined;
        want.set(id, req ? Object.values(req).reduce((a, b) => a + b, 0) : Number(e.qty ?? 0));
      }
      if (e.type === 'delivered') {
        delivered += Number(e.qty ?? 0);
        if (id) got.set(id, (got.get(id) ?? 0) + Number(e.qty ?? 0));
      }
      if (e.type === 'redirect') redirects++;
    }
    let open = 0;
    for (const [id, w] of want) if ((got.get(id) ?? 0) < w) open++;
    return { open, delivered, redirects };
  }, [shownR]);

  const night: ColdNight = fileNight ?? { date: '2026-01-15', minTempC: 2.9, departureC: null, wet: false, level: coldLevel(2.9, null) };

  return (
    <div className="replay rp-replay">
      <div className="replay-body">
        <div className="replay-main">
        <p className="rp-lede"><Bi k="replay.sub" /> <span className="stag" data-s="warn">{t('demo.simulated')}</span></p>
        {isSample && <p className="rp-fine"><Bi k="replay.missing" /></p>}
        <NightBanner night={night} past />

        <div className="player">
          <button type="button" className="btn btn-primary btn-lg player-play" onClick={() => { if (pos >= end) setPos(0); setPlaying((p) => !p); }}>
            {playing ? <Pause size={26} /> : <Play size={26} />}
            <Bi k={playing ? 'replay.pause' : 'replay.play'} />
          </button>
          <Cell size="lg" label={t('replay.clock')}>{clock(lang, pos)}</Cell>
          <input
            type="range"
            className="scrub"
            min={0}
            max={end}
            step={30}
            value={pos}
            onChange={(e) => setPos(Number(e.target.value))}
            aria-label={t('replay.time')}
            aria-valuetext={clock(lang, pos)}
          />
          <div className="seg" role="group" aria-label={t('replay.speed')}>
            {SPEEDS.map((s) => (
              <button key={s} type="button" className={speed === s ? 'on' : ''} aria-pressed={speed === s} aria-label={`${s}× ${t('replay.speed')}`} onClick={() => setSpeed(s)}><span aria-hidden="true">{s}×</span></button>
            ))}
          </div>
        </div>

        <ul className="replay-stats">
          <li><Cell size="lg">{stats.open}</Cell><Bi k="replay.open_needs" /></li>
          <li><Cell size="lg" tone="clear">{stats.delivered}</Cell><Bi k="replay.delivered" /></li>
          <li><Cell size="lg" tone="warn">{stats.redirects}</Cell><Bi k="replay.redirects" /></li>
        </ul>
        </div>

        <div className="replay-feed">
        <h2 className="rp-h2"><Bi k="replay.events" /> <Cell size="sm">{shownR.length}</Cell></h2>
        <ol className="feed" aria-live="off">
          {shownR.filter((e) => e.type !== 'stock' || e.t > 0).slice(-14).reverse().map((e, i) => {
            const sp = e.spotId ? spot(e.spotId) : null;
            const tone = e.type === 'delivered' || e.type === 'cover' ? 'delivered' : e.type === 'reduce' || e.type === 'redirect' || e.type === 'warning' ? 'problem' : e.type === 'picked' ? 'on_way' : e.type === 'claim' ? 'claimed' : 'open';
            return (
              <li key={`${e.t}-${i}`} className={`feed-row feed-${e.type}`}>
                <span className="feed-time">{clock(lang, e.t)}</span>
                <span className={`status status-${tone}`} lang={lang}>{t(`replay.ev.${e.type}`)}</span>
                {e.item && <ItemIcon item={e.item} size={24} />}
                {e.qty !== undefined && <Cell size="sm">{String(e.qty)}</Cell>}
                <span className="feed-where">{sp ? (lang === 'hi' && sp.nameHi ? sp.nameHi : sp.name) : e.payload.pointId ? pointName(String(e.payload.pointId)) : ''}</span>
              </li>
            );
          })}
        </ol>
        </div>
      </div>
    </div>
  );
}

/** #/replay: the old address, kept as a deep link. The same player lives at #/reports/replay. */
export default function Replay() {
  const [theme, toggleTheme] = useTheme('replay', 'night');
  return (
    <div className="screen replay-screen rp-bare">
      <TopBar titleKey="replay.title" theme={theme} onTheme={toggleTheme} onBack={() => (location.hash = '#/reports/replay')} />
      <div className="rp-bare-body"><ReplayPlayer /></div>
    </div>
  );
}
