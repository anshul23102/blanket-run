import { useMemo } from 'react';
import { POINTS, pointName } from '../../data';
import { useI18n } from '../../i18n';
import { Icon, ItemIcon } from '../../icons';
import { itemName } from '../../items';
import { Button, Ledger, LedgerRow, Num, SectionHeader, Skeleton, StatusTag, type Tone } from '../ds';
import { sk, St } from './text';
import { columnsFor, coverRows, demandFromNeeds, pointRows, stockTotals, type CoverLevel } from './stockLogic';
import { useStock } from './useStock';
import '../../stock.css';

const TONE: Record<CoverLevel, Tone> = { short: 'stop', low: 'warn', ok: 'go', idle: 'idle' };
const TAG: Record<CoverLevel, string> = { short: 'sk.tag_short', low: 'sk.tag_low', ok: 'sk.tag_ok', idle: 'sk.tag_idle' };

/** `#/stock`: nights of cover by item (lowest first) and every collection point as a table, items by column. */
export function StockView({ canRead }: { canRead: boolean }) {
  const { lang } = useI18n();
  const data = useStock(canRead);
  const demand = useMemo(() => demandFromNeeds(data.needs), [data.needs]);
  const totals = useMemo(() => stockTotals(data.stock), [data.stock]);
  const cover = useMemo(() => coverRows(totals, demand), [totals, demand]);
  const cols = useMemo(() => columnsFor(totals, demand), [totals, demand]);
  const rows = useMemo(() => pointRows(POINTS.map((p) => p.id), data.stock), [data.stock]);

  if (!data.readable) {
    return (
      <section className="sk-sec">
        <p className="sk-note" role="status"><St k="sk.no_read" /></p>
      </section>
    );
  }
  if (data.loading) return <Skeleton lines={5} />;
  if (data.error) {
    return (
      <p className="sk-err" role="alert"><St k="sk.error" /> <Button variant="secondary" size="sm" onClick={data.refresh}><St k="sk.retry" /></Button></p>
    );
  }
  return (
    <>
      <section className="sk-sec" aria-labelledby="sk-cover-h">
        <SectionHeader id="sk-cover-h" title={<St k="sk.cover_h" />} count={cover.length} />
        <p className="fine"><St k="sk.cover_note" /> <St k="sk.cover_legend" /></p>
        {cover.length === 0 ? (
          <p className="sk-note"><St k="sk.now_none" /></p>
        ) : (
          <Ledger as="ol" aria-label={sk(lang, 'sk.cover_h')}>
            {cover.map((c) => (
              <LedgerRow
                key={c.item}
                density="dense"
                tone={TONE[c.level]}
                title={<span lang={lang}>{itemName(c.item, lang)}</span>}
                tag={<StatusTag tone={TONE[c.level]}><St k={TAG[c.level]} /></StatusTag>}
                why={c.nights === null ? <St k="sk.cover_none" /> : <span lang={lang}>{sk(lang, 'sk.cover_line', { s: c.stock, d: c.demand })}</span>}
                action={c.nights === null ? undefined : <span className="sk-nights" lang={lang}><Num>{c.nights}</Num> <span className="fine">{sk(lang, 'sk.nights_unit', { n: c.nights })}</span></span>}
              />
            ))}
          </Ledger>
        )}
      </section>

      <section className="sk-sec" aria-labelledby="sk-points-h">
        <SectionHeader id="sk-points-h" title={<St k="sk.points_h" />} count={rows.length} />
        <p className="fine"><St k="sk.points_note" /></p>
        <div className="sk-scroll" role="region" tabIndex={0} aria-label={sk(lang, 'sk.table_label')}>
          <table className="tbl sk-table">
            <thead>
              <tr>
                <th scope="col" className="sk-sticky"><St k="sk.col_point" /></th>
                <th scope="col" className="r"><St k="sk.col_total" /></th>
                {cols.map((k) => (
                  <th scope="col" className="r sk-col" key={k}>
                    <ItemIcon item={k} size={28} />
                    <span lang={lang}>{itemName(k, lang)}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} data-empty={!r.logged || r.total === 0 || undefined}>
                  <th scope="row" className="sk-sticky">
                    <a href={`#/stock/${r.id}`}><span lang="en">{pointName(r.id)}</span></a>
                    {!r.logged && <span className="fine sk-row-note"><St k="sk.row_empty" /></span>}
                  </th>
                  <td className="r"><Num>{r.logged ? r.total : '–'}</Num></td>
                  {cols.map((k) => <td className="r" key={k}><Num>{r.logged ? (r.counts[k] ?? 0) : '–'}</Num></td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="fine sk-open"><Icon name="info" size={18} /><St k="sk.sim" /></p>
      </section>
    </>
  );
}
