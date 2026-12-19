/**
 * Printable token card (A6) and poster (A4) for one rain basera. Anonymous:
 * the code identifies the shelter, never a person. Anyone holding the card can
 * show it to a helper, who files "request for someone else" for that shelter.
 */
import qrcode from 'qrcode-generator';
import { useMemo } from 'react';
import { translate } from '../i18n';
import { FlameBan, ItemIcon, Mark, Phone } from '../icons';
import { POPULAR_ITEMS } from '../items';
import { HELPLINES } from '../types';

export function QR({ text, size = 160 }: { text: string; size?: number }) {
  const path = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    const n = qr.getModuleCount();
    let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + 2} ${r + 2}h1v1h-1z`;
    return { d, n: n + 4 };
  }, [text]);
  return (
    <svg className="qr" width={size} height={size} viewBox={`0 0 ${path.n} ${path.n}`} role="img" aria-label={`QR: ${text}`} shapeRendering="crispEdges">
      <rect width={path.n} height={path.n} fill="#fff" />
      <path d={path.d} fill="#0E1626" />
    </svg>
  );
}

const hi = (k: string, v?: Record<string, string | number>) => translate('hi', k, v);
const en = (k: string, v?: Record<string, string | number>) => translate('en', k, v);

function Helplines() {
  return (
    <ul className="tk-help">
      <li><Phone size={16} /><b>{HELPLINES.emergency}</b><span lang="hi">इमरजेंसी</span><span lang="en">Emergency</span></li>
      <li><Phone size={16} /><b>{HELPLINES.dusib}</b><span lang="hi">रैन बसेरा हेल्पलाइन</span><span lang="en">Shelter helpline</span></li>
      <li><Phone size={16} /><b>108</b><span lang="hi">एम्बुलेंस</span><span lang="en">Ambulance</span></li>
    </ul>
  );
}

function Items() {
  return (
    <ul className="tk-items">
      {POPULAR_ITEMS.map((k) => (
        <li key={k}>
          <ItemIcon item={k} size={34} />
          <span lang="hi">{hi(`item.${k}`)}</span>
        </li>
      ))}
    </ul>
  );
}

/** A6, 105 × 148 mm: a railway-ticket stub with the code set like a PNR. */
export function TokenCardA6({ code, shelterName, url }: { code: string; shelterName: string; url: string }) {
  return (
    <article className="tk tk-a6" aria-label={`Token ${code}`}>
      <header className="tk-head">
        <Mark size={28} />
        <span lang="hi" className="tk-brand">ब्लैंकेट रन</span>
        <span lang="en" className="tk-brand-en">Blanket Run</span>
      </header>
      <div className="tk-code-row">
        <span className="tk-code-label"><span lang="hi">कोड</span> <span lang="en">Code</span></span>
        <span className="tk-code">{code}</span>
      </div>
      <div className="tk-perf" aria-hidden="true" />
      <div className="tk-body">
        <QR text={url} size={118} />
        <div className="tk-say">
          <p lang="hi" className="tk-big">{hi('token.poster_head')}</p>
          <p lang="hi">{hi('token.how')}</p>
          <p lang="en" className="tk-en">{en('token.how')}</p>
        </div>
      </div>
      <Items />
      <p className="tk-noid"><span lang="hi">{hi('token.no_id')}</span> <span lang="en">{en('token.no_id')}</span></p>
      <Helplines />
      <footer className="tk-foot"><span lang="hi">{hi('token.for')}:</span> {shelterName}</footer>
    </article>
  );
}

/** A4 poster for the shelter wall: picture-first, large Hindi, the same code and QR. */
export function TokenPosterA4({ code, shelterName, url }: { code: string; shelterName: string; url: string }) {
  return (
    <article className="tk tk-a4" aria-label={`Poster ${code}`}>
      <header className="tk-head">
        <Mark size={48} />
        <span lang="hi" className="tk-brand">ब्लैंकेट रन</span>
        <span lang="en" className="tk-brand-en">Blanket Run</span>
      </header>
      <h2 lang="hi" className="tk-poster-title">{hi('token.poster_head')}</h2>
      <p lang="en" className="tk-en">{en('token.poster_head')}</p>
      <div className="tk-poster-mid">
        <QR text={url} size={260} />
        <div>
          <p className="tk-code-label"><span lang="hi">कोड बताएँ</span> · <span lang="en">Say this code</span></p>
          <p className="tk-code tk-code-xl">{code}</p>
          <p lang="hi" className="tk-big">{hi('token.scan')}</p>
          <p lang="hi">{hi('token.no_id')}</p>
        </div>
      </div>
      <Items />
      <div className="tk-safety">
        <p lang="hi" className="tk-fire"><FlameBan size={28} /> {hi('safety.fire_closed_room')}</p>
        <p lang="hi">{hi('safety.wet')}</p>
      </div>
      <Helplines />
      <footer className="tk-foot"><span lang="hi">{hi('token.for')}:</span> {shelterName}</footer>
    </article>
  );
}
