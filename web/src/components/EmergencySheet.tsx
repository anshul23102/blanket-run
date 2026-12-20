import { useState } from 'react';
import { Bi, useI18n } from '../i18n';
import { Icon, type IconName } from '../icons';
import { SITUATIONS, numberKey, situationKeys, telHref, type SituationId } from '../lib/emergency';
import { copyText } from '../lib/share';
import emergency from '../../../data/emergency.json';
import nbEn from '../i18n/nearby2.en.json';
import nbHi from '../i18n/nearby2.hi.json';
import { waShareUrl } from '../lib/share';
import { SlipTx } from '../print/DeliverySlip';
import { slipText } from '../lib/slip';
import '../slip.css';
import './helpStyles';
import { Button, CallRow, LinkButton } from './ds';

export { CallRow };

type EscId = 'idRefused' | 'rescueTonight';
interface Escalation { numbers: string[]; whatsapp: string }
const ESC = emergency.escalation as Record<EscId, Escalation>;
/** WhatsApp number comes from the verified DUSIB entry, never typed in code. */
const waDigits = (n: string): string => {
  const w = (emergency.numbers as Record<string, { whatsapp?: string }>)[n]?.whatsapp;
  return w ? `91${w.replace(/\D/g, '')}` : '';
};
/** wa.me link with a Hindi prefill that holds no personal data; empty string when the number has no WhatsApp. */
export function escalationWaUrl(text: string, number = '14461'): string {
  const to = waDigits(number);
  return to ? `https://wa.me/${to}?text=${encodeURIComponent(text)}` : waShareUrl(text);
}

function EscalationCard({ id, where }: { id: EscId; where: string }) {
  const { lang } = useI18n();
  const [copied, setCopied] = useState(false);
  const base = id === 'idRefused' ? 'help.esc.id' : 'help.esc.rescue';
  const here = where.trim() || '…';
  const hiSay = slipText('hi', `${base}.say`, { where: here });
  const enSay = slipText('en', `${base}.say`, { where: here });
  const lines = lang === 'hi' ? [hiSay, enSay] : [enSay, hiSay];
  return (
    <li className="esc-card" data-esc={id}>
      <h4><SlipTx k={`${base}.title`} /></h4>
      <p><SlipTx k={`${base}.body`} /></p>
      {id === 'idRefused' && <p className="note" role="note"><SlipTx k="help.esc.unverified_id" /></p>}
      {ESC[id].numbers.map((n, i) => (
        <div key={n}>
          <CallRow number={n} tone={i === 0 && id === 'rescueTonight' && n === '112' ? 'stop' : 'go'} />
          <UnverifiedTag number={n} />
        </div>
      ))}
      <h5><SlipTx k="help.esc.say_title" /></h5>
      <p className="say" lang={lang}>{lines[0]}</p>
      <p className="say say-2" lang={lang === 'hi' ? 'en' : 'hi'}>{lines[1]}</p>
      <p className="note"><SlipTx k="help.esc.no_personal" /></p>
      <div className="esc-actions">
        <LinkButton variant="secondary" size="md" icon="phone" href={escalationWaUrl(hiSay, ESC[id].whatsapp)} target="_blank" rel="noopener noreferrer"><SlipTx k="help.esc.wa" /></LinkButton>
        <Button variant="secondary" size="md" icon={copied ? 'check' : 'copy'} onClick={async () => { if (await copyText(`${hiSay}\n${enSay}`)) { setCopied(true); setTimeout(() => setCopied(false), 2500); } }}>
          <Bi k={copied ? 'help.copied' : 'help.say_copy'} />
        </Button>
      </div>
    </li>
  );
}

/** Two paths kept apart from the eight situations: ID refused or turned away, and needs rescue tonight. */
export function EscalationSection({ where }: { where: string }) {
  return (
    <section className="esc" aria-labelledby="esc-h">
      <h3 id="esc-h" className="esc-title"><SlipTx k="help.esc.title" /></h3>
      <p className="esc-intro"><SlipTx k="help.esc.intro" /></p>
      <ul className="esc-list">
        <EscalationCard id="idRefused" where={where} />
        <EscalationCard id="rescueTonight" where={where} />
      </ul>
    </section>
  );
}

type Status = 'official' | 'secondary' | 'unverified';
/** 'official' = confirmed against a government page (data/emergency.json). Anything else gets an "unverified" label. */
export function numberStatus(n: string): Status {
  const e = (emergency.numbers as Record<string, { status?: Status }>)[n];
  return e?.status ?? 'unverified';
}

/** Small "Unverified / पक्का नहीं" label for a number we could not confirm; renders nothing for official numbers. */
export function UnverifiedTag({ number }: { number: string }) {
  const { lang, other } = useI18n();
  if (numberStatus(number) === 'official') return null;
  const d = { en: nbEn, hi: nbHi };
  return (
    <span className="tag" role="note" style={{ marginInlineStart: 'var(--s-2, 8px)' }}>
      <span lang={lang}>{d[lang]['nearby2.unverified']}</span> <span lang={other}>{d[other]['nearby2.unverified']}</span>
    </span>
  );
}

const SIT_ICON: Record<SituationId, IconName> = {
  not_responding: 'ambulance',
  hypothermia: 'thermo',
  child_alone: 'women_children',
  woman_danger: 'woman',
  smoke: 'co',
  elderly: 'elderly',
  mental: 'user',
  needs_bed: 'shelter',
};

/** One card per situation. The first number is the big row; the rest and the "what to say" are one tap deeper. */
export function EmergencySheet({ where, escalation = true, scriptsOpen = false }: { where: string; escalation?: boolean; scriptsOpen?: boolean }) {
  const { t, t2, lang, other } = useI18n();
  const [copied, setCopied] = useState<string | null>(null);
  const here = where.trim() || '…';
  async function copySay(id: string, say: string) {
    const text = `${t(say, { where: here })}\n${t2(say, { where: here })}`;
    if (await copyText(text)) {
      setCopied(id);
      setTimeout(() => setCopied((c) => (c === id ? null : c)), 2500);
    }
  }
  return (
    <>
    <ul className="sits">
      {SITUATIONS.map((s) => {
        const k = situationKeys(s.id);
        const [first, ...rest] = s.numbers;
        return (
          <li key={s.id} className={`sit sit-${s.tone}`}>
            <h3 className="sit-title">
              <span className="sit-icon"><Icon name={SIT_ICON[s.id] ?? 'alert'} size={24} /></span>
              <Bi k={k.title} />
            </h3>
            <CallRow number={first!} tone={s.tone} />
            {numberStatus(first!) !== 'official' && <UnverifiedTag number={first!} />}
            <details className="sit-more" open={scriptsOpen || undefined}>
              <summary>
                <Bi k="help.say_title" />
                <Icon name="chevron_down" size={20} className="summary-caret" />
              </summary>
              <p className="say" lang={lang}>{t(k.say, { where: here })}</p>
              <p className="say say-2" lang={other}>{t2(k.say, { where: here })}</p>
              <Button variant="secondary" size="md" icon={copied === s.id ? 'check' : 'copy'} onClick={() => void copySay(s.id, k.say)}>
                <Bi k={copied === s.id ? 'help.copied' : 'help.say_copy'} />
              </Button>
              <h4 className="sit-do-title"><Bi k="help.do_title" inline /></h4>
              <p className="note"><Bi k={k.do} /></p>
              {rest.length > 0 && (
                <div className="sit-others">
                  {rest.map((n) => (
                    <LinkButton key={n} variant="secondary" size="md" icon="phone" href={telHref(n)} className="btn-call">
                      <span className="sit-num">{n}</span><Bi k={numberKey(n)} /><UnverifiedTag number={n} />
                    </LinkButton>
                  ))}
                </div>
              )}
            </details>
          </li>
        );
      })}
    </ul>
    {escalation && <EscalationSection where={where} />}
    </>
  );
}
