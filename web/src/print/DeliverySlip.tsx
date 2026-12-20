/**
 * Printable delivery slip (one A4 page, black and white, Hindi first). Counts only.
 * NOT an official DUSIB form and NOT an 80G certificate; the slip says both. Mount it anywhere:
 *   <DeliverySlip from="..." to="..." items={{ blanket: 20 }} at={isoTime} simulated />
 */
import { Stacked, useI18n } from '../i18n';
import { itemName } from '../items';
import { SLIP_MIN_ROWS, slipRows, slipText, slipTotal, slipWhen, type SlipInput } from '../lib/slip';
import '../slip.css';

/** The active language; both only for allow-listed slip lines (disclaimers, title) or `dual`. See lib/langPolicy.ts. */
export function SlipTx({ k, v, className, dual }: { k: string; v?: Record<string, string | number>; className?: string; dual?: boolean }) {
  return <Stacked k={k} dual={dual} className={className} text={(l) => slipText(l, k, v)} />;
}

/** `actions` false hides the print row: the Reports page has its own single print button. */
export function DeliverySlip({ items, from, to, at, simulated, onBack, actions = true }: SlipInput & { onBack?: () => void; actions?: boolean }) {
  const { lang } = useI18n();
  const rows = slipRows(items);
  const total = slipTotal(rows);
  const when = slipWhen(at);
  const blanks = Math.max(0, SLIP_MIN_ROWS - rows.length);
  return (
    <div className="slip-wrap">
      {actions && (
        <div className="slip-actions no-print">
          <button type="button" className="btn btn-primary btn-lg" onClick={() => window.print()}><SlipTx k="slip.print" /></button>
          {onBack && <button type="button" className="btn btn-secondary" onClick={onBack}><SlipTx k="slip.back" /></button>}
          <p className="slip-hint"><SlipTx k="slip.print_hint" /></p>
        </div>
      )}
      <article className="slip" aria-label={slipText(lang, 'slip.title')}>
        <h1><SlipTx k="slip.title" /></h1>
        <p className="slip-sub"><SlipTx k="slip.sub" /></p>
        {simulated && <p className="slip-stamp" role="note"><SlipTx k="slip.simulated" /></p>}
        <div className="slip-grid">
          <div className="slip-field"><span className="slip-lab"><SlipTx k="slip.date" /></span><span className="slip-val">{when.date}</span></div>
          <div className="slip-field"><span className="slip-lab"><SlipTx k="slip.time" /></span><span className="slip-val">{when.time}</span></div>
          <div className="slip-field"><span className="slip-lab"><SlipTx k="slip.from" /></span><span className="slip-val">{from}</span></div>
          <div className="slip-field"><span className="slip-lab"><SlipTx k="slip.to" /></span><span className="slip-val">{to}</span></div>
        </div>
        <table className="slip-table">
          <caption className="sr-only"><SlipTx k="slip.items" /></caption>
          <thead>
            <tr><th scope="col"><SlipTx k="slip.col_item" /></th><th scope="col" className="n"><SlipTx k="slip.col_count" /></th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.item}>
                <td><Stacked text={(l) => itemName(r.item, l)} /></td>
                <td className="n">{r.count}</td>
              </tr>
            ))}
            {Array.from({ length: blanks }, (_, i) => <tr key={`b${i}`}><td>&nbsp;</td><td className="n" /></tr>)}
          </tbody>
          <tfoot>
            <tr><th scope="row"><SlipTx k="slip.total" /></th><td className="n">{rows.length ? total : ''}</td></tr>
          </tfoot>
        </table>
        <div className="slip-sign">
          <div><SlipTx k="slip.vol_sign" /></div>
          <div><SlipTx k="slip.care_sign" /></div>
        </div>
        <p className="slip-no80g"><SlipTx k="slip.no80g" /></p>
        <div className="slip-foot">
          <p><SlipTx k="slip.counts_only" /></p>
          <p><SlipTx k="slip.footer" /></p>
        </div>
      </article>
    </div>
  );
}

export default DeliverySlip;
