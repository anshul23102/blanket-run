import './wave2.css';
import { Bi, useI18n } from '../i18n';
import { Alert, ItemIcon } from '../icons';
import { dataQualityParts, districtGaps, fmtRatio, holdsExpiringSoon, nightStrip, unmetUnits, type NightSample } from '../lib/board';
import { districtOfPoint, districtOfSpot } from '../data';
import { Cell, fmtTime } from '../ui';
import type { BoardView } from '../types';

/** A number we do not have: the word, never 0. */
export function Unknown() {
  return <span className="unknown"><Bi k="board.unknown" inline /></span>;
}

const clock = (d: Date) => d.getHours() * 60 + d.getMinutes();

/**
 * Four outcome tiles, each with its denominator and an "as of" time (research/10 5.1).
 * The 11 PM tile turns to "Behind target" after 10:30 PM on a cold-wave night if under half the spots are covered:
 * shown with an icon and words, never colour alone.
 */
export function OutcomeTiles({ data, asOf, now }: { data: BoardView; asOf: number; now: number }) {
  const o = data.outcomes;
  const unmet = unmetUnits(data.needs);
  const holds = holdsExpiringSoon(data.activeClaims, now);
  const c = o?.clustersCoveredBefore11 ?? null;
  const ct = o?.clustersTotal ?? null;
  const behind = !!o?.coldWaveNight && clock(new Date(now)) >= 22 * 60 + 30 && c !== null && ct !== null && ct > 0 && c / ct < 0.5;
  const met = o?.needsMetWithin24h;
  const openN = data.needs.filter((n) => n.status === 'open').length;
  const asOfT = fmtTime(asOf);
  const inProgress = met?.total != null && met.met != null ? Math.min(openN, Math.max(0, met.total - met.met)) : null;
  return (
    <ul className="tiles" aria-label="Outcomes">
      <li className="tile">
        <p className="tile-label"><Bi k="board.tile_unmet" /></p>
        <p className="tile-value"><Cell size="lg">{unmet}</Cell></p>
        <p className="tile-sub"><Bi k="board.tile_unmet_sub" inline /></p>
        <p className="tile-asof"><Bi k="board.as_of" vars={{ time: asOfT }} inline /></p>
      </li>
      <li className={`tile${behind ? ' tile-behind' : ''}`}>
        <p className="tile-label"><Bi k="board.tile_clusters" /></p>
        <p className="tile-value">
          {c === null || ct === null || ct <= 0 ? <Unknown /> : <Cell size="lg" tone={behind ? 'stop' : undefined}>{fmtRatio(c, ct)}</Cell>}
        </p>
        <p className="tile-sub">
          {behind && <span className="tile-flag"><Alert size={16} /><Bi k="board.behind" inline /></span>}
          {o?.coldWaveNight && <Bi k="board.cold_wave_tag" inline />}
        </p>
        <p className="tile-asof"><Bi k="board.as_of" vars={{ time: asOfT }} inline /></p>
      </li>
      <li className="tile">
        <p className="tile-label"><Bi k="board.tile_met24" /></p>
        <p className="tile-value">
          {met?.met == null || met?.total == null || met.total <= 0 ? <Unknown /> : <Cell size="lg">{fmtRatio(met.met, met.total)}</Cell>}
        </p>
        <p className="tile-sub">{inProgress ? <Bi k="board.in_progress" vars={{ n: inProgress }} inline /> : <Bi k="board.tile_met24_sub" inline />}</p>
        <p className="tile-asof"><Bi k="board.as_of" vars={{ time: asOfT }} inline /></p>
      </li>
      <li className={`tile${holds > 0 ? ' tile-warn' : ''}`}>
        <p className="tile-label"><Bi k="board.tile_holds" /></p>
        <p className="tile-value"><Cell size="lg" tone={holds > 0 ? 'warn' : undefined}>{holds}</Cell></p>
        <p className="tile-sub"><Bi k="board.tile_holds_sub" inline /></p>
        <p className="tile-asof"><Bi k="board.as_of" vars={{ time: asOfT }} inline /></p>
      </li>
    </ul>
  );
}

/** "9 PM 420 → 11 PM 260 → now 140 units short": text and numbers, not a chart. */
export function NightStrip({ data, sample }: { data: BoardView; sample: NightSample | null }) {
  const s = nightStrip(data.snapshots, sample, unmetUnits(data.needs));
  const cells: { k: string; v: number | null }[] = [
    { k: 'board.strip_9', v: s.nine },
    { k: 'board.strip_11', v: s.eleven },
    { k: 'board.strip_now', v: s.now },
  ];
  const missing = s.nine === null || s.eleven === null;
  return (
    <section className="strip" aria-labelledby="strip-title">
      <h2 id="strip-title" className="strip-title"><Bi k="board.strip_title" inline /></h2>
      <ol className="strip-row">
        {cells.map((c, i) => (
          <li key={c.k}>
            {i > 0 && <span className="strip-arrow" aria-hidden="true">→</span>}
            <span className="strip-when"><Bi k={c.k} inline /></span>
            <span className="strip-num">{c.v === null ? <Unknown /> : <Cell size="md">{c.v}</Cell>}</span>
          </li>
        ))}
      </ol>
      <p className="muted strip-note"><Bi k="board.strip_caption" inline /></p>
      {missing && <p className="muted strip-note"><Bi k="board.strip_missing" inline /></p>}
    </section>
  );
}

/** Needs against stock by district, biggest gap first. Coordinators only (the board is a coordinator screen). */
export function GapTable({ data }: { data: BoardView }) {
  const rows = districtGaps({ needs: data.needs, stock: data.stock, claims: data.activeClaims, districtOfSpot, districtOfPoint });
  const { lang } = useI18n();
  const name = (d: string) => (d === 'unknown' ? (lang === 'hi' ? 'पता नहीं' : 'unknown') : d);
  return (
    <section className="gaps" aria-labelledby="gap-title">
      <h2 id="gap-title" className="col-title"><Bi k="board.gap_title" /></h2>
      {rows.length === 0 ? (
        <p className="muted"><Bi k="board.gap_none" /></p>
      ) : (
        <div className="gap-scroll">
          <table className="gap-table">
            <thead>
              <tr>
                <th scope="col"><Bi k="board.gap_district" /></th>
                <th scope="col" className="num"><Bi k="board.gap_unmet" /></th>
                <th scope="col" className="num"><Bi k="board.gap_stock" /></th>
                <th scope="col" className="num"><Bi k="board.gap_gap" /></th>
                <th scope="col" className="num"><Bi k="board.gap_spots" /></th>
                <th scope="col" className="num"><Bi k="board.gap_claims" /></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.district} className={r.gap > 0 ? 'gap-short' : ''}>
                  <th scope="row">{name(r.district)}</th>
                  <td className="num">{r.unmet}</td>
                  <td className="num">{r.stock}</td>
                  <td className="num">
                    {r.gap > 0 ? <span className="gap-flag"><Alert size={16} />{r.gap}</span> : <span>0</span>}
                  </td>
                  <td className="num">{r.shelters}</td>
                  <td className="num">{r.claims}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="muted gap-note"><Bi k="board.gap_note" inline /></p>
    </section>
  );
}

/** "Official data: DUSIB, 254 of 383 reporting, as of 10:01 AM". Unknown is shown as "unknown", never 0. */
export function DataQualityStrip({ data, demo, defaultOpen = true }: { data: BoardView; demo?: boolean; defaultOpen?: boolean }) {
  const { t, lang } = useI18n();
  const q = dataQualityParts(data.dataQuality);
  const unknown = t('board.unknown');
  const when = q.asOf ? `${fmtTime(q.asOf)}, ${new Date(q.asOf).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}` : unknown;
  const line = q.reporting === null || q.total === null
    ? t('board.dq_official_unknown', { time: when })
    : t('board.dq_official', { reporting: q.reporting, total: q.total, time: when });
  return (
    <details className="dq" open={defaultOpen}>
      <summary>
        <Bi k="board.dq_title" inline />
        {demo && <span className="tag">{t('board.demo_figures')}</span>}
      </summary>
      <p className="dq-line" lang={lang}>{line}</p>
      {q.missing !== null && q.missing > 0 && <p className="dq-sub" lang={lang}>{t('board.dq_missing', { n: q.missing })}</p>}
      <p className="muted dq-sub"><Bi k="board.dq_blank" inline /></p>
      {data.idRefusals !== undefined && <p className="dq-sub" lang={lang}>{t('board.dq_refusals', { n: data.idRefusals })}</p>}
    </details>
  );
}

/** Used by the report: stock units per item at one point. */
export function StockCells({ available }: { available: Record<string, number | undefined> }) {
  const keys = (['blanket', 'ground_sheet', 'jacket_adult', 'jacket_child', 'socks', 'cap'] as const).filter((k) => available[k] !== undefined);
  return (
    <span className="stock-cells">
      {keys.map((k) => (
        <span key={k} className="stock-cell"><ItemIcon item={k} size={18} /><b>{available[k]}</b></span>
      ))}
    </span>
  );
}
