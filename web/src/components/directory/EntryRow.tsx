import { useI18n } from '../../i18n';
import { Icon } from '../../icons';
import { StatusTag, type Tone } from '../ds';
import { getEntry, telHref, viaNumber, waHref, type Entry, type Status } from './model';
import { rt } from './text';

export const STATUS_TONE: Record<Status, Tone> = { verified: 'go', secondary: 'info', unverified: 'warn' };

/** Status, conflict and hidden tags: always icon plus word. */
export function EntryTags({ e }: { e: Entry }) {
  const { lang } = useI18n();
  return (
    <span className="dir-tags" lang={lang}>
      <StatusTag tone={STATUS_TONE[e.status]}>{rt(lang, `status.${e.status}`)}</StatusTag>
      {e.conflict && <StatusTag tone="warn" icon="alert">{rt(lang, 'tag.conflict')}</StatusTag>}
      {e.hidden && <StatusTag tone="idle">{rt(lang, `hidden.${e.hidden}`)}</StatusTag>}
    </span>
  );
}

/** One tap per number, plus WhatsApp. `tel:` and `wa.me` links only: nothing here places a call. */
export function CallActions({ e, big = false }: { e: Entry; big?: boolean }) {
  const { lang } = useI18n();
  const via = viaNumber(e);
  const name = lang === 'hi' ? e.nameHi : e.nameEn;
  return (
    <div className={`dir-act${big ? ' dir-act-big' : ''}`}>
      {e.phones.map((p) => (
        <a key={p} className="dir-call" href={telHref(p)} aria-label={rt(lang, 'call.aria', { name, number: p })}>
          <Icon name="phone" size={22} />
          <span className="num">{p}</span>
          {e.missedCall && <span className="dir-call-note" lang={lang}>{rt(lang, 'call.missed')}</span>}
        </a>
      ))}
      {via && (
        <a className="dir-call" href={telHref(via)} aria-label={rt(lang, 'call.aria', { name: getEntry(e.via!)?.[lang === 'hi' ? 'nameHi' : 'nameEn'] ?? '', number: via })}>
          <Icon name="phone" size={22} />
          <span className="num">{via}</span>
          <span className="dir-call-note" lang={lang}>{rt(lang, 'call.via')}</span>
        </a>
      )}
      {e.whatsapp && (
        <a className="dir-call dir-wa" href={waHref(e.whatsapp)} target="_blank" rel="noreferrer" aria-label={rt(lang, 'wa.aria', { name })}>
          <Icon name="share" size={22} />
          <span lang="en">WhatsApp</span>
          {e.whatsappNote && <span className="dir-call-note" lang={lang}>{rt(lang, 'wa.written')}</span>}
        </a>
      )}
      {e.phones.length === 0 && !via && !e.whatsapp && <span className="fine dir-nophone" lang={lang}>{rt(lang, 'call.none')}</span>}
    </div>
  );
}

/** One directory entry as a ruled row: name, one service line, hours, tags, call buttons. `dual` adds the other-language name (safety entries). */
export function EntryRow({ e, dual = false, rank }: { e: Entry; dual?: boolean; rank?: number }) {
  const { lang, other } = useI18n();
  const name = lang === 'hi' ? e.nameHi : e.nameEn;
  const second = other === 'hi' ? e.nameHi : e.nameEn;
  return (
    <li className="dir-row" data-s={STATUS_TONE[e.status]}>
      {rank !== undefined && <span className="dir-rank num" aria-hidden="true">{rank}</span>}
      <div className="dir-main">
        <h3 className="dir-name"><a href={`#/directory/${e.id}`} lang={lang}>{name}</a></h3>
        {dual && <p className="dir-name2" lang={other}>{second}</p>}
        <p className="dir-sv" lang={lang}>{rt(lang, `sv.${e.id}`)}</p>
        <p className="fine dir-hours" lang={lang}>{rt(lang, e.hours)}</p>
        <EntryTags e={e} />
      </div>
      <CallActions e={e} big={dual} />
    </li>
  );
}
