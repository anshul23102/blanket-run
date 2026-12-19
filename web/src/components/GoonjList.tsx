import goonj from '../../../data/goonj-centres.json';
import { Bi, useI18n } from '../i18n';
import { Phone } from '../icons';

interface Centre { id: string; name: string; area: string; address: string; timing: string; callBeforeVisiting: boolean; note?: string }

/** Goonj's published dropping centres. Candidates only: "not a partner unless confirmed". */
export function GoonjList() {
  const { lang } = useI18n();
  const centres = goonj.centres as Centre[];
  const areas = [...new Set(centres.map((c) => c.area))];
  return (
    <div className="goonj">
      <p className="note"><Bi k="goonj.note" /></p>
      <p className="muted">
        <a className="call-mini-link" href="tel:18002029012"><Phone size={18} /> <Bi k="goonj.org_line" inline /></a>
      </p>
      {areas.map((area) => (
        <details key={area} className="goonj-area">
          <summary><strong>{area}</strong> <span className="tag">{centres.filter((c) => c.area === area).length}</span></summary>
          <ul className="goonj-list">
            {centres.filter((c) => c.area === area).map((c) => (
              <li key={c.id}>
                <b lang="en">{c.name}</b>
                <span lang="en">{c.address}</span>
                <span className="muted" lang="en"><span lang={lang}>{lang === 'hi' ? 'समय' : 'Hours'}</span>: {c.timing}</span>
                {c.callBeforeVisiting && <span className="tag tag-warn"><Bi k="goonj.call_first" inline /></span>}
                <span className="tag"><Bi k="goonj.not_partner" inline /></span>
              </li>
            ))}
          </ul>
        </details>
      ))}
      <p className="muted"><a href={goonj._meta.source} target="_blank" rel="noreferrer">goonj.org ↗</a></p>
    </div>
  );
}
