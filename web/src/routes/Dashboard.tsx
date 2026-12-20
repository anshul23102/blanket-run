import { useEffect, useMemo, useState } from 'react';
import { priority } from '@br/core';
import { api, isDemo } from '../api';
import { districtOfSpot, SPOTS, spot } from '../data';
import { formatDateTime, useI18n } from '../i18n';
import { Icon } from '../icons';
import { useLive } from '../live';
import { useFeeds } from '../lib/feeds';
import { recordSample, unmetUnits, type NightSample } from '../lib/board';
import { useNow } from '../ui';
import { AlertBanner } from '../components/AlertBanner';
import { Banner, ErrorState, SectionHeader, Skeleton } from '../components/ds';
import { AttentionQueue, Scores, TonightSoFar } from '../components/dashboard/Top';
import { DistrictHeatPanel, DusibStripPanel, Freshness } from '../components/dashboard/Official';
import { AnalyticsPanel, SharePanel, StockCoverPanel } from '../components/dashboard/Insights';
import { SimTag } from '../components/dashboard/SimTag';
import { dt, dusibStrip } from '../components/dashboard/model';
import type { BoardNeed, BoardView } from '../types';
import '../dashboard.css';

const SAMPLE_KEY = 'br-dash-sample';
function loadSample(): NightSample | null {
  try {
    return JSON.parse(localStorage.getItem(SAMPLE_KEY) ?? 'null') as NightSample | null;
  } catch {
    return null;
  }
}

function useOnline(): boolean {
  const [on, setOn] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  useEffect(() => {
    const up = () => setOn(true);
    const down = () => setOn(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down); };
  }, []);
  return on;
}

/**
 * #/dashboard: "how bad is tonight, and what do I do first". The Night Strip is in the shell, so it is not repeated here.
 * Order: official warnings, four numbers, what to do first, tonight so far, official DUSIB report, districts, stock cover,
 * analytics, share, data freshness. Demo mode labels every app figure "Simulated"; the DUSIB figures are real and say so.
 */
export default function Dashboard() {
  const { lang } = useI18n();
  const T = (k: string, v?: Record<string, string | number>) => dt(lang, k, v);
  const demo = isDemo();
  const online = useOnline();
  const now = useNow(15_000);
  const feeds = useFeeds();
  const { data, error, updatedAt, refresh } = useLive<BoardView>('/board', api.board);
  const [sample, setSample] = useState<NightSample | null>(loadSample);

  /* No server snapshots yet? This device keeps its own first reading near 9 PM and 11 PM (never overwritten, never invented). */
  useEffect(() => {
    if (!data) return;
    const next = recordSample(loadSample(), new Date(), unmetUnits(data.needs));
    try { localStorage.setItem(SAMPLE_KEY, JSON.stringify(next)); } catch { /* private mode: the strip just shows "unknown" */ }
    setSample(next);
  }, [data]);

  const score = useMemo(
    () => (n: BoardNeed) => {
      const s = SPOTS.get(n.shelterId);
      return data && s ? priority(n, s, data.night) : 0;
    },
    [data],
  );
  const sensitiveSpot = useMemo(() => (id: string) => spot(id).sensitive === true, []);

  /* Reporting on the last full night (16 Dec), from the saved official export: the same dated figure as the Official panel. Made-up board numbers are never shown. */
  const view = useMemo<BoardView | null>(() => {
    if (!data) return null;
    if (!demo) return data;
    const d = dusibStrip();
    return { ...data, dataQuality: d.latest ? { officialAsOf: null, shelterReporting: { reporting: d.latest.reporting, total: d.listed } } : undefined };
  }, [data, demo]);

  const openN = view ? view.needs.filter((n) => n.status === 'open').length : 0;
  const stale = !!view && (!!error || !online);

  return (
    <div className="dash">
      <header className="dash-head">
        <h1 lang={lang}>{T('dash.title')}</h1>
        <p className="dash-sub" lang={lang}>{T('dash.sub')}</p>
        {updatedAt && (
          <p className="fine dash-asof" lang={lang}>
            {T('dash.updated', { time: formatDateTime(lang, updatedAt) })}
            {demo && <> <SimTag /></>}
          </p>
        )}
      </header>

      {demo && <Banner tone="info" word={false}><span lang={lang}>{T('dash.sim_note')}</span></Banner>}
      {stale && updatedAt && (
        <Banner tone="warn" role="status"><span lang={lang}>{!online ? T('dash.offline') : T('dash.err_stale', { time: formatDateTime(lang, updatedAt) })}</span></Banner>
      )}

      <section className="dash-sec" aria-labelledby="dash-alerts-h">
        <SectionHeader id="dash-alerts-h" title={<span lang={lang}>{T('dash.alerts_h')}</span>} />
        <AlertBanner alerts={feeds.alerts} demo={feeds.demo} unavailable={!feeds.available} compact />
      </section>

      {!view && !error && (
        <div className="dash-wait" aria-live="polite">
          <Skeleton lines={4} />
          <p className="fine" lang={lang}>{T('dash.loading')}</p>
        </div>
      )}
      {!view && !!error && <ErrorState onRetry={refresh} />}

      {view && (
        <>
          <Scores data={view} now={now} demo={demo} />
          {openN === 0 && (
            <div className="dash-calm" role="status">
              <Icon name="check_circle" size={28} />
              <div>
                <p className="dash-calm-t" lang={lang}>{T('dash.empty_t')}</p>
                <p className="fine" lang={lang}>{T('dash.empty_b')}</p>
              </div>
            </div>
          )}
          <div className="dash-cols">
            <div className="dash-col-main">
              <AttentionQueue data={view} now={now} score={score} sensitiveSpot={sensitiveSpot} demo={demo} />
            </div>
            <div className="dash-col-side">
              <TonightSoFar data={view} sample={sample} demo={demo} />
              <DusibStripPanel />
            </div>
          </div>
          <DistrictHeatPanel needs={view.needs} districtOfSpot={districtOfSpot} demo={demo} />
          <div className="dash-cols dash-cols-even">
            <StockCoverPanel data={view} demo={demo} />
            <AnalyticsPanel data={view} score={score} demo={demo} />
          </div>
          <div className="dash-cols dash-cols-even">
            <SharePanel data={view} now={now} demo={demo} />
            <Freshness data={view} updatedAt={updatedAt} now={now} demo={demo} />
          </div>
        </>
      )}
      {!view && (
        <div className="dash-cols">
          <div className="dash-col-main"><DusibStripPanel /></div>
        </div>
      )}
    </div>
  );
}
