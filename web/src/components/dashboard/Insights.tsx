import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon, ItemIcon } from '../../icons';
import { formatDate, formatTime, useI18n, type Lang } from '../../i18n';
import { itemName } from '../../items';
import { districtGaps } from '../../lib/board';
import { buildShareText } from '../../lib/board-next';
import { claimFunnel, priorityBuckets, stockCover } from '../../lib/attention';
import { districtOfPoint, districtOfSpot } from '../../data';
import { LinkButton, Button, Meter, SectionHeader, type Tone } from '../ds';
import type { BoardView } from '../../types';
import { dt, dusibStrip, fmtN } from './model';
import { RealTag, SimTag } from './SimTag';

const day = (iso: string): Date => new Date(`${iso}T12:00:00`);

/** Nights of cover per item. A rough guide (stock now over tonight's ask): the note says so. */
export function StockCoverPanel({ data, demo }: { data: BoardView; demo: boolean }) {
  const { lang } = useI18n();
  const T = (k: string, v?: Record<string, string | number>) => dt(lang, k, v);
  const rows = stockCover(data.stock, data.needs).slice(0, 8);
  return (
    <section className="dash-sec" aria-labelledby="dash-stock-h">
      <SectionHeader id="dash-stock-h" title={<span lang={lang}>{T('dash.stock_h')}</span>} more={demo ? <SimTag /> : <a href="#/stock" lang={lang}>{T('dash.stock_open')}</a>} />
      {rows.length === 0 ? (
        <p className="fine" lang={lang}>{T('dash.stock_none')}</p>
      ) : (
        <ul className="dash-meters">
          {rows.map((r) => {
            const tone: Tone | undefined = r.nights === null ? undefined : r.nights < 1 ? 'stop' : r.nights < 2 ? 'warn' : 'go';
            const sub = r.nights === null ? T('dash.stock_noask', { have: fmtN(r.have) }) : T('dash.stock_have', { have: fmtN(r.have), asked: fmtN(r.asked) });
            return (
              <li key={r.item}>
                <Meter
                  label={
                    <span className="dash-meter-label">
                      <ItemIcon item={r.item} size={22} />
                      <span><span lang={lang}>{itemName(r.item, lang)}</span><span className="fine dash-meter-sub" lang={lang}>{sub}</span></span>
                    </span>
                  }
                  value={r.have}
                  max={Math.max(r.asked, r.have, 1)}
                  tone={tone}
                  valueText={<span lang={lang}>{r.nights === null ? '-' : T('dash.stock_nights', { n: r.nights })}</span>}
                />
              </li>
            );
          })}
        </ul>
      )}
      <p className="fine dash-note" lang={lang}>{T('dash.stock_note')}</p>
    </section>
  );
}

/** Priority spread, claim funnel and the night-by-night trend. The trend appears only where the data exists. */
export function AnalyticsPanel({ data, score, demo }: { data: BoardView; score: (n: BoardView['needs'][number]) => number; demo: boolean }) {
  const { lang } = useI18n();
  const T = (k: string, v?: Record<string, string | number>) => dt(lang, k, v);
  const pb = priorityBuckets(data.needs, score);
  const f = claimFunnel(data.needs, data.activeClaims);
  const d = dusibStrip();
  const maxP = Math.max(1, ...d.nights.map((x) => x.people));
  const prio: { k: string; n: number; tone: Tone }[] = [
    { k: 'dash.an_prio_high', n: pb.high, tone: 'stop' },
    { k: 'dash.an_prio_mid', n: pb.mid, tone: 'warn' },
    { k: 'dash.an_prio_low', n: pb.low, tone: 'info' },
  ];
  const fun: { k: string; n: number }[] = [
    { k: 'dash.an_f_req', n: f.requested },
    { k: 'dash.an_f_taken', n: f.taken },
    { k: 'dash.an_f_picked', n: f.picked },
    { k: 'dash.an_f_deliv', n: f.delivered },
  ];
  return (
    <section className="dash-sec" aria-labelledby="dash-an-h">
      <SectionHeader id="dash-an-h" title={<span lang={lang}>{T('dash.an_h')}</span>} />

      <h3 className="dash-h3" lang={lang}>{T('dash.an_prio_h')}{demo && <> <SimTag /></>}</h3>
      <ul className="dash-meters">
        {prio.map((p) => (
          <li key={p.k}>
            <Meter label={<span lang={lang}>{T(p.k)}</span>} value={p.n} max={Math.max(1, pb.total)} tone={p.n > 0 ? p.tone : undefined} valueText={<span lang={lang}>{T('dash.an_prio_v', { n: p.n })}</span>} />
          </li>
        ))}
      </ul>

      <h3 className="dash-h3" lang={lang}>{T('dash.an_funnel_h')}{demo && <> <SimTag /></>}</h3>
      <ul className="dash-meters">
        {fun.map((x) => (
          <li key={x.k}>
            <Meter label={<span lang={lang}>{T(x.k)}</span>} value={x.n} max={Math.max(1, f.requested)} tone={x.k === 'dash.an_f_deliv' ? 'go' : undefined} valueText={fmtN(x.n)} />
          </li>
        ))}
      </ul>
      <p className="fine" lang={lang}>{T('dash.an_f_note')}</p>

      <h3 className="dash-h3" lang={lang}>{T('dash.an_trend_dusib')} <RealTag /></h3>
      <ul className="dash-meters">
        {d.nights.map((n) => (
          <li key={n.night}>
            <Meter
              label={<span lang={lang}>{formatDate(lang, day(n.night))}</span>}
              value={n.people}
              max={maxP}
              partial={n.partial}
              valueText={<span lang={lang}>{T(n.partial ? 'dash.an_trend_partial' : 'dash.an_trend_v', { p: fmtN(n.people), r: fmtN(n.reporting) })}</span>}
            />
          </li>
        ))}
      </ul>
      <p className="fine" lang={lang}>{T('dash.an_trend_note')} {T('dash.dusib_label', { date: formatDate(lang, day(d.savedOn)) })}.</p>

      <h3 className="dash-h3" lang={lang}>{T('dash.an_trend_own')}</h3>
      <p className="dash-nodata" lang={lang}><Icon name="info" size={18} />{T('dash.an_trend_none')}</p>
    </section>
  );
}

/** Counts-only status for the group chat: Hindi and English in one message (a mixed group), with a copy button and a WhatsApp link. */
export function SharePanel({ data, now, demo }: { data: BoardView; now: number; demo: boolean }) {
  const { lang, other } = useI18n();
  const T = (k: string, v?: Record<string, string | number>) => dt(lang, k, v);
  const [state, setState] = useState<'idle' | 'ok' | 'fail'>('idle');
  const area = useRef<HTMLTextAreaElement>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const text = useMemo(() => {
    const gaps = districtGaps({ needs: data.needs, stock: data.stock, claims: data.activeClaims, districtOfSpot, districtOfPoint });
    const one = (l: Lang) => buildShareText({ lang: l, needs: data.needs, stock: data.stock, claims: data.activeClaims, gaps, now, demo, time: formatTime(l, now), date: formatDate(l, now) });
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
    if (!ok) { area.current?.focus(); area.current?.select(); }
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState('idle'), 8000);
  };
  return (
    <section className="dash-sec no-print" aria-labelledby="dash-share-h">
      <SectionHeader id="dash-share-h" title={<span lang={lang}>{T('dash.share_h')}</span>} more={demo ? <SimTag /> : undefined} />
      <p className="fine" lang={lang}>{T('dash.share_hint')}</p>
      <label className="dash-share-label" htmlFor="dash-share-text" lang={lang}>{T('dash.share_label')}</label>
      <textarea id="dash-share-text" ref={area} className="dash-share-text" readOnly rows={9} value={text} />
      <div className="dash-share-actions">
        <Button variant="secondary" icon="copy" onClick={() => void copy()}><span lang={lang}>{T('dash.share_copy')}</span></Button>
        <LinkButton variant="secondary" icon="share" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer"><span lang={lang}>{T('dash.share_wa')}</span></LinkButton>
      </div>
      <p className={`fine dash-share-msg${state === 'fail' ? ' is-fail' : ''}`} role="status" aria-live="polite" lang={lang}>
        {state === 'ok' && T('dash.share_copied')}
        {state === 'fail' && T('dash.share_failed')}
      </p>
    </section>
  );
}

