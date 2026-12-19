import './wave2.css';
import '../board-extra.css';
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Bi, formatDate, formatDateTime, formatTime, useI18n, type Lang } from '../i18n';
import { Alert, Clock, ItemIcon, Phone, Point, Flag, Printer } from '../icons';
import { ITEM_TYPES, itemName } from '../items';
import { dataQualityParts, districtGaps, fmtRatio, holdsExpiringSoon, nightStrip, unmetUnits, type NightSample } from '../lib/board';
import {
  ariaSort, buildShareText, districtOptions, isFiltered, nextSort, sortGaps, GAP_KEYS,
  type BoardFilter, type GapKey, type NextAction, type SortDir,
} from '../lib/board-next';
import { b2, type V2 } from '../lib/board2';
import { districtOfPoint, districtOfSpot, pointName, spot } from '../data';
import { Cell } from '../ui';
import type { BoardView, ItemType } from '../types';

type Slice = Pick<BoardView, 'needs' | 'stock' | 'activeClaims'>;

/**
 * Hindi first, English second, each line with its own lang attribute (local to the board, so ui.ts needs no wiring).
 * A var may be a function of the line's language: used for place names, which are wrapped in lang="en" so a Hindi voice
 * does not mangle them. Plain strings and numbers fill in as usual.
 */
type Slot = string | number | ((l: Lang) => ReactNode);
export function Tx2({ k, v, inline, className }: { k: string; v?: Record<string, Slot>; inline?: boolean; className?: string }) {
  const { lang, other } = useI18n();
  const line = (l: Lang): ReactNode[] => {
    const plain: V2 = {};
    for (const [n, x] of Object.entries(v ?? {})) if (typeof x !== 'function') plain[n] = x;
    return b2(l, k, plain).split(/(\{\w+\})/).map((part, i) => {
      const m = /^\{(\w+)\}$/.exec(part);
      const slot = m ? v?.[m[1]!] : undefined;
      return typeof slot === 'function' ? <span key={i}>{slot(l)}</span> : part;
    });
  };
  const a = b2(lang, k, Object.fromEntries(Object.entries(v ?? {}).filter(([, x]) => typeof x !== 'function')) as V2);
  const b = b2(other, k, Object.fromEntries(Object.entries(v ?? {}).filter(([, x]) => typeof x !== 'function')) as V2);
  return (
    <span className={`bi${inline ? ' bi-inline' : ''}${className ? ` ${className}` : ''}`}>
      <span lang={lang} className="bi-1">{line(lang)}</span>
      {a !== b && <span lang={other} className="bi-2">{line(other)}</span>}
    </span>
  );
}

/** A place name: the English name carries lang="en"; a street spot has a Hindi name too. */
export const spotNode = (id: string) => (l: Lang): ReactNode => {
  const s = spot(id);
  return l === 'hi' && s.kind === 'cluster' && s.nameHi ? <span lang="hi">{s.nameHi}</span> : <span lang="en">{s.name}</span>;
};
export const pointNode = (id: string) => (): ReactNode => <span lang="en">{pointName(id)}</span>;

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
  const { t } = useI18n();
  const o = data.outcomes;
  const unmet = unmetUnits(data.needs);
  const holds = holdsExpiringSoon(data.activeClaims, now);
  const c = o?.clustersCoveredBefore11 ?? null;
  const ct = o?.clustersTotal ?? null;
  const behind = !!o?.coldWaveNight && clock(new Date(now)) >= 22 * 60 + 30 && c !== null && ct !== null && ct > 0 && c / ct < 0.5;
  const met = o?.needsMetWithin24h;
  const openN = data.needs.filter((n) => n.status === 'open').length;
  const inProgress = met?.total != null && met.met != null ? Math.min(openN, Math.max(0, met.total - met.met)) : null;
  return (
    <ul className="tiles" aria-label={t('report.outcomes')}>
      <li className="tile">
        <p className="tile-label"><Bi k="board.tile_unmet" /></p>
        <p className="tile-value"><Cell size="lg">{unmet}</Cell></p>
        <p className="tile-sub"><Bi k="board.tile_unmet_sub" inline /></p>
        <p className="tile-asof"><Bi k="board.as_of" timeVars={{ time: asOf }} inline /></p>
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
        <p className="tile-asof"><Bi k="board.as_of" timeVars={{ time: asOf }} inline /></p>
      </li>
      <li className="tile">
        <p className="tile-label"><Bi k="board.tile_met24" /></p>
        <p className="tile-value">
          {met?.met == null || met?.total == null || met.total <= 0 ? <Unknown /> : <Cell size="lg">{fmtRatio(met.met, met.total)}</Cell>}
        </p>
        <p className="tile-sub">{inProgress ? <Bi k="board.in_progress" vars={{ n: inProgress }} inline /> : <Bi k="board.tile_met24_sub" inline />}</p>
        <p className="tile-asof"><Bi k="board.as_of" timeVars={{ time: asOf }} inline /></p>
      </li>
      <li className={`tile${holds > 0 ? ' tile-warn' : ''}`}>
        <p className="tile-label"><Bi k="board.tile_holds" /></p>
        <p className="tile-value"><Cell size="lg" tone={holds > 0 ? 'warn' : undefined}>{holds}</Cell></p>
        <p className="tile-sub"><Bi k="board.tile_holds_sub" inline /></p>
        <p className="tile-asof"><Bi k="board.as_of" timeVars={{ time: asOf }} inline /></p>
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

/** Needs against stock by district. Sortable by any column (headers are buttons, aria-sort says which). Coordinators only. */
export function GapTable({ data, selectedDistrict, onPickDistrict }: { data: Slice; selectedDistrict?: string; onPickDistrict?: (district: string) => void }) {
  const base = useMemo(
    () => districtGaps({ needs: data.needs, stock: data.stock, claims: data.activeClaims, districtOfSpot, districtOfPoint }),
    [data.needs, data.stock, data.activeClaims],
  );
  const { t, lang } = useI18n();
  const [sort, setSort] = useState<{ key: GapKey; dir: SortDir }>({ key: 'gap', dir: 'desc' });
  const [said, setSaid] = useState('');
  const rows = useMemo(() => sortGaps(base, sort.key, sort.dir), [base, sort]);
  const colKey: Record<GapKey, string> = {
    district: 'board.gap_district', unmet: 'board.gap_unmet', stock: 'board.gap_stock', gap: 'board.gap_gap', shelters: 'board.gap_spots', claims: 'board.gap_claims',
  };
  const click = (k: GapKey) => {
    const n = nextSort(sort, k);
    setSort(n);
    setSaid(`${t(colKey[k])}: ${b2(lang, n.dir === 'asc' ? 'b2.sort_asc' : 'b2.sort_desc')}`);
  };
  const name = (d: string) => (d === 'unknown' ? <span lang={lang}>{t('board.unknown')}</span> : <span lang="en">{d}</span>);
  const head = (k: GapKey, num: boolean) => (
    <th scope="col" className={num ? 'num' : undefined} aria-sort={ariaSort(sort, k)}>
      <button type="button" className="gap-sort" onClick={() => click(k)}>
        <Bi k={colKey[k]} inline />
        <span className="gap-arrow" aria-hidden="true">{sort.key === k ? (sort.dir === 'asc' ? '▲' : '▼') : '↕'}</span>
      </button>
    </th>
  );
  return (
    <section className="gaps" aria-labelledby="gap-title">
      <h2 id="gap-title" className="col-title"><Bi k="board.gap_title" /></h2>
      {rows.length === 0 ? (
        <p className="muted"><Bi k="board.gap_none" /></p>
      ) : (
        <>
          <p className="muted gap-hint no-print"><Tx2 k="b2.gap_hint" inline /></p>
          <div className="gap-scroll" role="region" aria-label={t('board.gap_title')} tabIndex={0}>
            <table className="gap-table">
              <thead>
                <tr>{GAP_KEYS.map((k) => <Fragment key={k}>{head(k, k !== 'district')}</Fragment>)}</tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.district} className={`${r.gap > 0 ? 'gap-short' : ''}${selectedDistrict === r.district ? ' gap-picked' : ''}`}>
                    <th scope="row">
                      {onPickDistrict && r.district !== 'unknown' ? (
                        <button type="button" className="gap-pick" aria-pressed={selectedDistrict === r.district} aria-label={b2(lang, 'b2.pick_district', { name: r.district })} onClick={() => onPickDistrict(r.district)}>
                          <span lang="en">{r.district}</span>
                        </button>
                      ) : name(r.district)}
                    </th>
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
          <p className="sr-only" role="status" aria-live="polite">{said}</p>
        </>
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
  const when = q.asOf ? formatDateTime(lang, q.asOf) : lang === 'en' ? unknown.toLowerCase() : unknown;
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
  const keys = ITEM_TYPES.filter((k) => available[k] !== undefined);
  return (
    <span className="stock-cells">
      {keys.map((k) => (
        <span key={k} className="stock-cell"><ItemIcon item={k} size={18} /><b>{available[k]}</b></span>
      ))}
    </span>
  );
}

/* ---------- next best action ---------- */

const KIND_ICON = { expiring: Clock, need: Flag, lowstock: Point, silent: Phone } as const;

/** "What do I do next": at most four lines from code (priority score, clock, stock counts), the first one largest. */
export function NextBest({ actions, onGo }: { actions: NextAction[]; onGo: (target: string) => void }) {
  return (
    <section className="next" aria-labelledby="next-title">
      <h2 id="next-title" className="next-title"><Tx2 k="b2.next_title" inline /></h2>
      {actions.length === 0 ? (
        <p className="next-none"><Tx2 k="b2.next_none" /></p>
      ) : (
        <ol className="next-list">
          {actions.map((a, i) => {
            const Ic = KIND_ICON[a.kind];
            return (
              <li key={a.key} className={`next-item next-${a.kind}${i === 0 ? ' next-first' : ''}`}>
                <span className="next-kind"><Ic size={20} /><Tx2 k={`b2.kind_${a.kind}`} inline /></span>
                <p className="next-text"><NextText a={a} /></p>
                <button type="button" className="btn btn-ghost btn-small next-go" onClick={() => onGo(a.target)}>
                  <Tx2 k="b2.next_go" inline />
                </button>
              </li>
            );
          })}
        </ol>
      )}
      <p className="muted next-note"><Tx2 k="b2.next_note" inline /></p>
    </section>
  );
}

function NextText({ a }: { a: NextAction }) {
  switch (a.kind) {
    case 'expiring':
      return <Tx2 k="b2.act_expiring" v={{ n: a.count, min: a.minutes }} />;
    case 'need':
      return <Tx2 k="b2.act_need" v={{ name: spotNode(a.spotId), score: a.score, units: a.units }} />;
    case 'lowstock':
      return (
        <>
          <Tx2 k="b2.act_lowstock" v={{ name: pointNode(a.pointId), item: (l) => itemName(a.item as ItemType, l).toLowerCase(), have: a.have, want: a.want }} />
          {a.more > 0 && <> <Tx2 k="b2.act_lowstock_more" v={{ n: a.more }} inline /></>}
        </>
      );
    case 'silent':
      return <Tx2 k="b2.act_silent" v={{ n: a.count, name: spotNode(a.spotId) }} />;
  }
}

/* ---------- filters ---------- */

export function BoardFilters({ needs, stock, filter, onChange, shown, controls }: {
  needs: BoardView['needs']; stock: BoardView['stock']; filter: BoardFilter; onChange: (f: BoardFilter) => void; shown: number; controls: string;
}) {
  const { lang } = useI18n();
  const districts = useMemo(() => districtOptions({ needs, stock, districtOfSpot, districtOfPoint }), [needs, stock]);
  const on = isFiltered(filter);
  return (
    <section className="bfilters no-print" aria-labelledby="bf-title">
      <h2 id="bf-title" className="bf-title"><Tx2 k="b2.filters" inline /></h2>
      <div className="bf-row">
        <label className="bf-field">
          <span className="bf-label"><Tx2 k="b2.filter_district" inline /></span>
          <select value={filter.district} aria-controls={controls} onChange={(e) => onChange({ ...filter, district: e.target.value })}>
            <option value="">{b2(lang, 'b2.filter_all_districts')}</option>
            {districts.map((d) => <option key={d} value={d} lang="en">{d}</option>)}
          </select>
        </label>
        <label className="bf-field">
          <span className="bf-label"><Tx2 k="b2.filter_item" inline /></span>
          <select value={filter.item} aria-controls={controls} onChange={(e) => onChange({ ...filter, item: e.target.value })}>
            <option value="">{b2(lang, 'b2.filter_all_items')}</option>
            {ITEM_TYPES.map((k) => <option key={k} value={k} lang={lang}>{itemName(k, lang)}</option>)}
          </select>
        </label>
        {on && (
          <button type="button" className="btn btn-ghost btn-small bf-clear" onClick={() => onChange({ district: '', item: '' })}>
            <Tx2 k="b2.filter_clear" inline />
          </button>
        )}
      </div>
      {on && <p className="muted bf-on"><Tx2 k="b2.filter_on" inline /></p>}
      <p className="sr-only" role="status" aria-live="polite">{on ? b2(lang, 'b2.filter_result', { n: shown }) : ''}</p>
    </section>
  );
}

/* ---------- share tonight's status ---------- */

/** Counts-only status for the NGO's WhatsApp group: Hindi and English in one message, a copy button with a confirmation. */
export function ShareStatus({ data, now, demo }: { data: Slice; now: number; demo: boolean }) {
  const { lang, other } = useI18n();
  const [state, setState] = useState<'idle' | 'ok' | 'fail'>('idle');
  const area = useRef<HTMLTextAreaElement>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const text = useMemo(() => {
    const gaps = districtGaps({ needs: data.needs, stock: data.stock, claims: data.activeClaims, districtOfSpot, districtOfPoint });
    const one = (l: Lang) =>
      buildShareText({ lang: l, needs: data.needs, stock: data.stock, claims: data.activeClaims, gaps, now, demo, time: formatTime(l, now), date: formatDate(l, now) });
    return `${one(lang)}\n\n${one(other)}`;
  }, [data, now, demo, lang, other]);
  const copy = async () => {
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      try {
        area.current?.focus();
        area.current?.select();
        ok = document.execCommand('copy');
      } catch {
        ok = false;
      }
    }
    setState(ok ? 'ok' : 'fail');
    if (!ok) {
      area.current?.focus();
      area.current?.select();
    }
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState('idle'), 8000);
  };
  return (
    <section className="share no-print" aria-labelledby="share-title">
      <h2 id="share-title" className="col-title"><Tx2 k="b2.share_title" /></h2>
      <p className="muted"><Tx2 k="b2.share_hint" inline /></p>
      <label className="share-label" htmlFor="share-text"><Tx2 k="b2.share_label" inline /></label>
      <textarea id="share-text" ref={area} className="share-text" readOnly rows={10} value={text} />
      <div className="share-actions">
        <button type="button" className="btn btn-primary" onClick={() => void copy()}><Tx2 k="b2.share_copy" inline /></button>
        <a className="btn btn-ghost" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer"><Tx2 k="b2.share_wa" inline /></a>
      </div>
      <p className={`share-msg${state === 'fail' ? ' share-fail' : ''}`} role="status" aria-live="polite">
        {state === 'ok' && <Tx2 k="b2.share_copied" inline />}
        {state === 'fail' && <Tx2 k="b2.share_failed" inline />}
      </p>
    </section>
  );
}

/** A small disclosure used around the poster link and the tokens link at the foot of the board. */
export function PrintLinks({ onPoster }: { onPoster: () => void }) {
  const { lang } = useI18n();
  return (
    <section className="printlinks no-print" aria-labelledby="pl-title">
      <h2 id="pl-title" className="col-title"><Printer size={20} /><Bi k="gen.print" /></h2>
      <div className="share-actions">
        <button type="button" className="btn btn-ghost" onClick={onPoster}><Tx2 k="b2.poster_open" inline /></button>
        <a className="btn btn-ghost" href="#/token"><Tx2 k="b2.print_tokens" inline /></a>
        <a className="btn btn-ghost" href="#/slip">{lang === 'hi' ? 'सामान की पर्ची (प्रिंट)' : 'Delivery slip (print)'}</a>
      </div>
    </section>
  );
}
