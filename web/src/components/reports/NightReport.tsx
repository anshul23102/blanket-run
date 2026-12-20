import { useMemo } from 'react';
import { api, isDemo } from '../../api';
import { districtOfPoint, districtOfSpot, pointName } from '../../data';
import { Bi, formatDate, formatDateTime, formatTime, translate, useI18n } from '../../i18n';
import { dataQualityParts, districtGaps, fmtRatio, holdsExpiringSoon, nightKey, nightStrip, unitsOf, unmetUnits, type NightSample } from '../../lib/board';
import { rp } from '../../lib/reportsText';
import { useLive } from '../../live';
import type { BoardView } from '../../types';
import { useNow } from '../../ui';
import { DISTRICT_HI } from '../shelterLogic';
import { Rx } from './Rx';

function loadSample(): NightSample | null {
  try {
    return JSON.parse(localStorage.getItem('br-board-sample') ?? 'null') as NightSample | null;
  } catch {
    return null;
  }
}

/** A number we do not have: the word, never 0. */
function Unknown() {
  return <span className="rp-unknown"><Rx k="rp.unknown" inline /></span>;
}

const clock = (d: Date) => d.getHours() * 60 + d.getMinutes();

/**
 * Tonight on one A4 sheet. Counts only: no names, no pins of clusters, no photos. The same /board call the dashboard
 * uses. `date` is the night asked for in the address (#/reports/night/2026-12-20): only tonight can be made.
 */
export function NightReport({ date }: { date?: string }) {
  const { lang, t } = useI18n();
  const { data, updatedAt, error } = useLive<BoardView>('/board', api.board);
  const now = useNow(60_000);
  const demo = isDemo();
  const sample = useMemo(loadSample, []);
  const tonight = nightKey(new Date(now));

  if (date && date !== tonight) {
    return (
      <div className="rp-empty" role="status">
        <p><Rx k="rp.other_date" v={{ date }} /></p>
        <a className="btn btn-secondary btn-md" href="#/reports"><Rx k="rp.go_tonight" /></a>
      </div>
    );
  }
  if (!data || !updatedAt) {
    return <p className="rp-empty" role={error ? 'alert' : 'status'}><Rx k={error ? 'rp.no_data' : 'rp.loading'} /></p>;
  }

  const o = data.outcomes;
  const openN = data.needs.filter((n) => n.status === 'open').length;
  const unmet = unmetUnits(data.needs);
  const holds = holdsExpiringSoon(data.activeClaims, now);
  const c = o?.clustersCoveredBefore11 ?? null;
  const ct = o?.clustersTotal ?? null;
  const behind = !!o?.coldWaveNight && clock(new Date(now)) >= 22 * 60 + 30 && c !== null && ct !== null && ct > 0 && c / ct < 0.5;
  const met = o?.needsMetWithin24h;
  const gaps = districtGaps({ needs: data.needs, stock: data.stock, claims: data.activeClaims, districtOfSpot, districtOfPoint });
  const strip = nightStrip(data.snapshots, sample, unmet);
  const dq = dataQualityParts(data.dataQuality);
  const dName = (d: string) => (d === 'unknown' ? rp(lang, 'rp.unknown') : lang === 'hi' && DISTRICT_HI[d] ? DISTRICT_HI[d] : d);
  const num = (v: number | null) => (v === null ? <Unknown /> : v);
  const ratio = (a: number | null | undefined, b: number | null | undefined) => (a == null || b == null || b <= 0 ? <Unknown /> : fmtRatio(a, b));
  const when = dq.asOf ? formatDateTime(lang, dq.asOf) : t('board.unknown').toLowerCase();
  const dqLine = dq.reporting === null || dq.total === null
    ? t('board.dq_official_unknown', { time: when })
    : t('board.dq_official', { reporting: dq.reporting, total: dq.total, time: when });
  const level = translate(lang, `night.${data.night.level}`);

  return (
    <article className="rp-paper" aria-labelledby="rp-night-title">
      <header className="rp-head">
        <p className="rp-brand"><Bi k="home.title" inline /></p>
        <h2 id="rp-night-title" className="rp-title"><Bi k="report.title" inline /></h2>
        <p className="rp-meta" lang={lang}>
          {rp(lang, 'rp.night_of', { date: formatDate(lang, now) })} · {rp(lang, 'rp.made_at', { time: formatTime(lang, updatedAt) })}
          {demo && <> · <b>{rp(lang, 'rp.demo')}</b></>}
        </p>
        <p className="rp-meta" lang={lang}>
          {rp(lang, 'rp.level')}: <b>{level}</b> · {rp(lang, 'rp.lowest', { t: data.night.minTempC })}
          {data.night.wet && <> · {rp(lang, 'rp.wet')}</>}
        </p>
      </header>

      <section aria-labelledby="rp-counts">
        <h2 id="rp-counts"><Bi k="report.tonight" inline /></h2>
        <ul className="rp-kpis">
          <li className="rp-kpi"><b className="num">{openN}</b><span><Bi k="report.open_requests" inline /></span></li>
          <li className="rp-kpi"><b className="num">{unmet}</b><span><Bi k="report.units_short" inline /></span></li>
          <li className="rp-kpi"><b className="num">{data.activeClaims.length}</b><span><Bi k="report.on_the_way" inline /></span></li>
          <li className="rp-kpi"><b className="num">{data.stock.reduce((s, x) => s + unitsOf(x.available), 0)}</b><span><Bi k="report.stock_units" inline /></span></li>
        </ul>
      </section>

      <section aria-labelledby="rp-out">
        <h2 id="rp-out"><Bi k="report.outcomes" inline /></h2>
        <table className="tbl rp-table">
          <thead><tr><th scope="col"><Rx k="rp.measure" inline /></th><th scope="col" className="r"><Rx k="rp.value" inline /></th></tr></thead>
          <tbody>
            <tr><th scope="row"><Bi k="board.tile_unmet" inline /></th><td className="r num">{unmet}</td></tr>
            <tr>
              <th scope="row"><Bi k="board.tile_clusters" inline />{behind && <> · <b><Bi k="board.behind" inline /></b></>}</th>
              <td className="r num">{ratio(c, ct)}</td>
            </tr>
            <tr><th scope="row"><Bi k="board.tile_met24" inline /></th><td className="r num">{ratio(met?.met, met?.total)}</td></tr>
            <tr><th scope="row"><Bi k="board.tile_holds" inline /></th><td className="r num">{holds}</td></tr>
          </tbody>
        </table>
        <p className="rp-fine"><Bi k="board.strip_title" inline /> · {t('board.strip_9')} <b className="num">{num(strip.nine)}</b> → {t('board.strip_11')} <b className="num">{num(strip.eleven)}</b> → {t('board.strip_now')} <b className="num">{strip.now}</b></p>
      </section>

      <section aria-labelledby="rp-gaps">
        <h2 id="rp-gaps"><Rx k="rp.gaps_h" inline /></h2>
        {gaps.length === 0 ? (
          <p className="rp-fine"><Rx k="rp.gaps_empty" inline /></p>
        ) : (
          <table className="tbl rp-table">
            <thead>
              <tr>
                <th scope="col"><Rx k="rp.col_district" inline /></th>
                <th scope="col" className="r"><Rx k="rp.col_asking" inline /></th>
                <th scope="col" className="r"><Rx k="rp.col_short" inline /></th>
                <th scope="col" className="r"><Rx k="rp.col_stock" inline /></th>
                <th scope="col" className="r"><Rx k="rp.col_way" inline /></th>
              </tr>
            </thead>
            <tbody>
              {gaps.map((g) => (
                <tr key={g.district}>
                  <th scope="row" lang={lang === 'hi' && DISTRICT_HI[g.district] ? 'hi' : 'en'}>{dName(g.district)}</th>
                  <td className="r num">{g.shelters}</td>
                  <td className="r num">{g.unmet}</td>
                  <td className="r num">{g.stock}</td>
                  <td className="r num">{g.claims}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section aria-labelledby="rp-stock">
        <h2 id="rp-stock"><Bi k="report.stock_by_point" inline /></h2>
        <table className="tbl rp-table">
          <thead>
            <tr>
              <th scope="col"><Rx k="rp.col_point" inline /></th>
              <th scope="col" className="r"><Rx k="rp.col_blankets" inline /></th>
              <th scope="col" className="r"><Rx k="rp.col_all" inline /></th>
            </tr>
          </thead>
          <tbody>
            {data.stock.map((s) => (
              <tr key={s.pointId}>
                <th scope="row" lang="en">{pointName(s.pointId)}</th>
                <td className="r num">{s.available.blanket ?? 0}</td>
                <td className="r num">{unitsOf(s.available)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section aria-labelledby="rp-notes">
        <h2 id="rp-notes"><Bi k="report.notes" inline /></h2>
        <p className="rp-note" lang={lang}>{dqLine}</p>
        {dq.missing !== null && dq.missing > 0 && <p className="rp-note" lang={lang}>{t('board.dq_missing', { n: dq.missing })}</p>}
        <p className="rp-note"><Bi k="board.dq_blank" inline /></p>
        {data.idRefusals !== undefined && <p className="rp-note" lang={lang}>{t('board.dq_refusals', { n: data.idRefusals })}</p>}
      </section>

      <footer className="rp-foot">
        <span><Rx k="rp.counts_only" inline /></span>
        <span><Bi k="report.counts_only" inline /></span>
      </footer>
    </article>
  );
}
