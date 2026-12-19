import { useState } from 'react';
import { Bi, useI18n } from '../i18n';
import { Alert, Phone } from '../icons';
import { SITUATIONS, numberKey, situationKeys, telHref } from '../lib/emergency';
import { copyText } from '../lib/share';

/** One card per situation. The first number is the big button; the rest and the "what to say" are one tap deeper. */
export function EmergencySheet({ where }: { where: string }) {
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
    <ul className="sits">
      {SITUATIONS.map((s) => {
        const k = situationKeys(s.id);
        const [first, ...rest] = s.numbers;
        return (
          <li key={s.id} className={`sit sit-${s.tone}`}>
            <h3 className="sit-title"><Alert size={22} /><Bi k={k.title} /></h3>
            <a className={`btn btn-call btn-block ${s.tone === 'go' ? 'btn-go' : s.tone === 'warn' ? 'btn-warn' : 'btn-stop'}`} href={telHref(first!)}>
              <Phone size={24} />
              <span className="sit-num">{first}</span>
              <Bi k={numberKey(first!)} />
            </a>
            <details className="sit-more">
              <summary><Bi k="help.say_title" inline /></summary>
              <p className="say" lang={lang}>{t(k.say, { where: here })}</p>
              <p className="say say-2" lang={other}>{t2(k.say, { where: here })}</p>
              <button type="button" className="btn btn-ghost btn-small" onClick={() => void copySay(s.id, k.say)}>
                <Bi k={copied === s.id ? 'help.copied' : 'help.say_copy'} />
              </button>
              <h4 className="sit-do-title"><Bi k="help.do_title" inline /></h4>
              <p className="note"><Bi k={k.do} /></p>
              {rest.length > 0 && (
                <div className="sit-others">
                  {rest.map((n) => (
                    <a key={n} className="btn btn-ghost btn-call btn-small" href={telHref(n)}>
                      <Phone size={20} /><span className="sit-num">{n}</span><Bi k={numberKey(n)} />
                    </a>
                  ))}
                </div>
              )}
            </details>
          </li>
        );
      })}
    </ul>
  );
}
