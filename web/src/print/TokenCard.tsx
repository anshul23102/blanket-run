/**
 * Printable token card (A6) and poster (A4) for one rain basera. Anonymous:
 * the code identifies the shelter, never a person. Anyone holding the card can
 * show it to a helper, who files "request for someone else" for that shelter.
 */
import qrcode from 'qrcode-generator';
import { useMemo } from 'react';
import '../board-extra.css';
import { translate } from '../i18n';
import { FlameBan, ItemIcon, Mark, Phone } from '../icons';
import { itemName, POPULAR_ITEMS } from '../items';
import { b2 } from '../lib/board2';
import { HELPLINES } from '../types';

/** QR quiet zone, in modules. The QR standard asks for 4; scanners on a cheap laser print need it. */
export const QR_QUIET = 4;

/** The modules of a QR for `text` (error correction M), as dark cells, plus the side length with the quiet zone. */
export function qrModules(text: string): { dark: [number, number][]; count: number; side: number } {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const count = qr.getModuleCount();
  const dark: [number, number][] = [];
  for (let r = 0; r < count; r++) for (let c = 0; c < count; c++) if (qr.isDark(r, c)) dark.push([c, r]);
  return { dark, count, side: count + QR_QUIET * 2 };
}

export function QR({ text, size = 160, label }: { text: string; size?: number; label?: string }) {
  const path = useMemo(() => {
    const m = qrModules(text);
    return { d: m.dark.map(([c, r]) => `M${c + QR_QUIET} ${r + QR_QUIET}h1v1h-1z`).join(''), n: m.side };
  }, [text]);
  return (
    <svg className="qr" width={size} height={size} viewBox={`0 0 ${path.n} ${path.n}`} role="img" aria-label={label ?? 'QR'} shapeRendering="crispEdges">
      <rect width={path.n} height={path.n} fill="#fff" />
      <path d={path.d} fill="#000" />
    </svg>
  );
}

const hi = (k: string, v?: Record<string, string | number>) => translate('hi', k, v);
const en = (k: string, v?: Record<string, string | number>) => translate('en', k, v);

function Helplines() {
  return (
    <ul className="tk-help">
      <li><Phone size={16} /><b>{HELPLINES.emergency}</b><span lang="hi">{hi('help.num.112')}</span><span lang="en">{en('help.num.112')}</span></li>
      <li><Phone size={16} /><b>{HELPLINES.dusib}</b><span lang="hi">{hi('help.num.14461')}</span><span lang="en">{en('help.num.14461')}</span></li>
      <li><Phone size={16} /><b>102</b><span lang="hi">{hi('help.num.102')}</span><span lang="en">{en('help.num.102')}</span></li>
    </ul>
  );
}

function Items({ both }: { both?: boolean }) {
  return (
    <ul className="tk-items">
      {POPULAR_ITEMS.map((k) => (
        <li key={k}>
          <ItemIcon item={k} size={34} />
          <span lang="hi">{itemName(k, 'hi')}</span>
          {both && <span lang="en" className="tk-item-en">{itemName(k, 'en')}</span>}
        </li>
      ))}
    </ul>
  );
}

/** Hindi first, English second: the card's fixed label for the QR (read by a screen reader, shown nowhere). */
export const qrLabel = (key = 'card.qr_label') => `${b2('hi', key)} · ${b2('en', key)}`;

const Shelter = ({ name }: { name: string }) => (
  <footer className="tk-foot">
    <span lang="hi">{hi('token.for')}:</span> <b lang="en" className="tk-shelter">{name}</b>
  </footer>
);

/** A6, 105 × 148 mm: a railway-ticket stub with the code set like a PNR. */
export function TokenCardA6({ code, shelterName, url }: { code: string; shelterName: string; url: string }) {
  return (
    <article className="tk tk-a6" aria-label={`Token ${code}`}>
      <header className="tk-head">
        <Mark size={28} />
        <span lang="hi" className="tk-brand">{hi('home.title')}</span>
        <span lang="en" className="tk-brand-en">{en('home.title')}</span>
      </header>
      <div className="tk-code-row">
        <span className="tk-code-label"><span lang="hi">{b2('hi', 'card.code')}</span> <span lang="en">{b2('en', 'card.code')}</span></span>
        <span className="tk-code">{code}</span>
      </div>
      <div className="tk-perf" aria-hidden="true" />
      <div className="tk-body">
        <QR text={url} size={132} label={qrLabel()} />
        <div className="tk-say">
          <p lang="hi" className="tk-big">{hi('token.poster_head')}</p>
          <p lang="hi">{hi('token.how')}</p>
          <p lang="en" className="tk-en">{en('token.how')}</p>
        </div>
      </div>
      <Items />
      <p className="tk-noid"><span lang="hi">{hi('token.no_id')}</span> <span lang="en">{en('token.no_id')}</span></p>
      <Helplines />
      <Shelter name={shelterName} />
    </article>
  );
}

/** A4 poster for the shelter wall: picture-first, large Hindi, the same code and QR. */
export function TokenPosterA4({ code, shelterName, url }: { code: string; shelterName: string; url: string }) {
  return (
    <article className="tk tk-a4" aria-label={`Poster ${code}`}>
      <header className="tk-head">
        <Mark size={48} />
        <span lang="hi" className="tk-brand">{hi('home.title')}</span>
        <span lang="en" className="tk-brand-en">{en('home.title')}</span>
      </header>
      <h2 lang="hi" className="tk-poster-title">{hi('token.poster_head')}</h2>
      <p lang="en" className="tk-en">{en('token.poster_head')}</p>
      <div className="tk-poster-mid">
        <QR text={url} size={280} label={qrLabel()} />
        <div>
          <p className="tk-code-label"><span lang="hi">{b2('hi', 'card.code_say')}</span> · <span lang="en">{b2('en', 'card.code_say')}</span></p>
          <p className="tk-code tk-code-xl">{code}</p>
          <p lang="hi" className="tk-big">{hi('token.scan')}</p>
          <p lang="en" className="tk-en">{en('token.scan')}</p>
          <p lang="hi">{hi('token.no_id')}</p>
          <p lang="en" className="tk-en">{en('token.no_id')}</p>
        </div>
      </div>
      <Items both />
      <div className="tk-safety">
        <p className="tk-fire"><FlameBan size={28} /><span><span lang="hi">{hi('safety.fire_closed_room')}</span> <span lang="en" className="tk-en">{en('safety.fire_closed_room')}</span></span></p>
        <p><span lang="hi">{hi('safety.wet')}</span> <span lang="en" className="tk-en">{en('safety.wet')}</span></p>
      </div>
      <Helplines />
      <Shelter name={shelterName} />
    </article>
  );
}
