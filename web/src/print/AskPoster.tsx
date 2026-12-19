/**
 * One-page A4 poster "how to ask for a blanket", for a wall, a gate or a bus stop. Black and white, no colour, big icons,
 * Hindi first. Says no time and no place for any distribution (research 06 item 11), only how to ask and who to call.
 */
import { useEffect } from 'react';
import '../board-extra.css';
import { translate } from '../i18n';
import { Tx2 } from '../components/BoardPanels';
import { Alert, FlameBan, Mark, NoId, People, Phone, Shelter } from '../icons';
import { b2 } from '../lib/board2';
import { HELPLINES } from '../types';
import { QR, qrLabel } from './TokenCard';

const hi = (k: string) => b2('hi', k);
const en = (k: string) => b2('en', k);

const STEPS = [
  { n: 1, Icon: People, k: 'poster.step1' },
  { n: 2, Icon: Shelter, k: 'poster.step2' },
  { n: 3, Icon: Phone, k: 'poster.step3' },
  { n: 4, Icon: Alert, k: 'poster.step4' },
] as const;

/** The page a helper opens by scanning the QR: "request for someone else". */
export function askUrl(base: string): string {
  return `${base.replace(/#.*$/, '')}#/shelter/else`;
}

export function AskPosterA4({ url }: { url: string }) {
  return (
    <article className="ask" aria-label={`${hi('poster.title')} · ${en('poster.title')}`}>
      <header className="ask-head">
        <Mark size={40} />
        <span lang="hi" className="ask-brand">{translate('hi', 'home.title')}</span>
        <span lang="en" className="ask-brand-en">{translate('en', 'home.title')}</span>
      </header>
      <h2 lang="hi" className="ask-title">{hi('poster.title')}</h2>
      <p lang="en" className="ask-title-en">{en('poster.title')}</p>
      <ol className="ask-steps">
        {STEPS.map(({ n, Icon, k }) => (
          <li key={k} className="ask-step">
            <span className="ask-num" aria-hidden="true">{n}</span>
            <span className="ask-icon" aria-hidden="true"><Icon size={64} /></span>
            <span className="ask-words">
              <span lang="hi" className="ask-hi">{hi(k)}</span>
              <span lang="en" className="ask-en">{en(k)}</span>
            </span>
          </li>
        ))}
      </ol>
      <div className="ask-numbers">
        <p className="ask-number"><Phone size={44} /><b>{HELPLINES.dusib}</b><span lang="hi">{translate('hi', 'help.num.14461')}</span><span lang="en">{translate('en', 'help.num.14461')}</span></p>
        <p className="ask-number"><Phone size={44} /><b>{HELPLINES.emergency}</b><span lang="hi">{translate('hi', 'help.num.112')}</span><span lang="en">{translate('en', 'help.num.112')}</span></p>
      </div>
      <p className="ask-free"><NoId size={40} /><span><span lang="hi">{hi('poster.free')}</span> <span lang="en">{en('poster.free')}</span></span></p>
      <div className="ask-foot">
        <QR text={url} size={150} label={qrLabel('poster.qr_label')} />
        <p><span lang="hi">{hi('poster.helper_scan')}</span> <span lang="en" className="ask-en">{en('poster.helper_scan')}</span></p>
        <p className="ask-safe"><FlameBan size={36} /><span><span lang="hi">{hi('poster.safe')}</span> <span lang="en" className="ask-en">{en('poster.safe')}</span></span></p>
      </div>
    </article>
  );
}

/** The screen around the poster: a preview, a print button and the printer tip. The chrome is hidden when printing. */
export function AskPosterView({ onBack }: { onBack: () => void }) {
  useEffect(() => {
    document.documentElement.dataset.print = 'ask';
    return () => void delete document.documentElement.dataset.print;
  }, []);
  return (
    <div className="screen ask-screen">
      <div className="no-print ask-bar">
        <h1 className="col-title"><Tx2 k="b2.poster_title" /></h1>
        <p className="muted"><Tx2 k="b2.poster_tip" inline /></p>
        <div className="share-actions">
          <button type="button" className="btn btn-primary" onClick={() => window.print()}><Tx2 k="b2.poster_print" inline /></button>
          <button type="button" className="btn btn-ghost" onClick={onBack}><Tx2 k="b2.poster_back" inline /></button>
        </div>
      </div>
      <div className="print-area print-ask">
        <AskPosterA4 url={askUrl(`${location.origin}${location.pathname}`)} />
      </div>
    </div>
  );
}
