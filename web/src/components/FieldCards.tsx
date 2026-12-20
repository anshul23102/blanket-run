import './helpStyles';
import { useEffect, useState } from 'react';
import { api } from '../api';
import { Bi, translate, useI18n } from '../i18n';
import { Check, FlameBan, Lungs, NoId, Phone, Tea, Van } from '../icons';
import { telHref } from '../lib/emergency';
import { HELPLINES, type RescueVan } from '../types';
import { CallButton, FireWarning } from '../ui';

/**
 * The card a volunteer can show at a shelter door. DUSIB shelters must not ask for ID, so we say it kindly in
 * Hindi and English, and log each refusal with one tap: a count and a time, nothing about anyone.
 */
export function IdCard({ shelterId }: { shelterId?: string | null }) {
  const { t, lang, other } = useI18n();
  const [n, setN] = useState(0);
  const [queued, setQueued] = useState(false);
  async function log() {
    const r = await api.idRefusal(shelterId ?? null);
    setQueued(r.status === 'queued');
    setN((x) => x + 1);
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate([30]);
  }
  return (
    <article className="fcard fcard-id" aria-labelledby="fc-id">
      <h3 id="fc-id" className="fcard-title"><NoId size={30} /><Bi k="cards.id_title" /></h3>
      <p className="id-show" lang={lang}>{translate(lang, 'cards.id_show')}</p>
      <p className="id-show-2" lang={other}>{translate(other, 'cards.id_show')}</p>
      <p className="note"><Bi k="cards.id_how" /></p>
      <button type="button" className="btn btn-ghost btn-block" onClick={() => void log()}>
        <Check size={22} /><Bi k="cards.id_log" />
      </button>
      {n > 0 && (
        <p className="note" role="status" lang={lang}>
          {t(queued ? 'cards.id_logged_offline' : 'cards.id_logged')} · {t('cards.id_count', { n })}
        </p>
      )}
    </article>
  );
}

/** Never burn an angithi or any fire in a closed room: the gas is invisible. */
export function FireCard() {
  return (
    <article className="fcard" aria-labelledby="fc-fire">
      <h3 id="fc-fire" className="fcard-title"><FlameBan size={30} /><Bi k="cards.fire_title" /></h3>
      <FireWarning />
    </article>
  );
}

/** Government food stops at 9:30 PM: tea or food runs late at night are what is missing. */
export function FoodCard() {
  const { t, lang } = useI18n();
  return (
    <article className="fcard" aria-labelledby="fc-food">
      <h3 id="fc-food" className="fcard-title"><Tea size={30} /><Bi k="cards.food_title" dual={false} /></h3>
      <p className="note"><Bi k="cards.food_body" dual={false} /></p>
      <p className="muted" lang={lang}>{t('cards.food_src')}</p>
    </article>
  );
}

/** "Cough for 2 weeks or more": refer for a free TB test, and a mask in closed rooms. */
export function TbCard() {
  return (
    <article className="fcard" aria-labelledby="fc-tb">
      <h3 id="fc-tb" className="fcard-title"><Lungs size={30} /><Bi k="cards.tb_title" dual={false} /></h3>
      <p className="note"><Bi k="cards.tb_body" dual={false} /></p>
    </article>
  );
}

/** The four cards a volunteer should have read before going out. */
export function FieldCards({ shelterId, fire = true, heading = true }: { shelterId?: string | null; fire?: boolean; heading?: boolean }) {
  const { t } = useI18n();
  return (
    <section className="fcards" aria-labelledby={heading ? 'fcards-title' : undefined} aria-label={heading ? undefined : t('cards.title')}>
      {heading && <h2 id="fcards-title" className="section-title"><Bi k="cards.title" dual={false} /></h2>}
      <IdCard shelterId={shelterId} />
      <FoodCard />
      <TbCard />
      {fire && <FireCard />}
    </section>
  );
}

/**
 * Help: ways to get someone help beyond "find a shelter". Numbers only from the project's own list (14461, 1098,
 * 112, the control room); the 13 rescue vans come from /rescue-vans and an unchecked number is never shown.
 */
export function RescueRoutes() {
  const { t, lang } = useI18n();
  const [vans, setVans] = useState<RescueVan[] | null>(null);
  useEffect(() => {
    let alive = true;
    api.rescueVans().then((v) => alive && setVans(v)).catch(() => alive && setVans([]));
    return () => { alive = false; };
  }, []);
  const routes = [
    { id: 'addiction', calls: [{ n: HELPLINES.dusib, k: 'help.num.14461' }] },
    { id: 'children', calls: [{ n: '1098', k: 'help.num.1098' }, { n: HELPLINES.dusib, k: 'help.num.14461' }] },
    { id: 'unwell', calls: [{ n: HELPLINES.dusib, k: 'help.num.14461' }, { n: HELPLINES.emergency, k: 'help.num.112' }] },
  ] as const;
  return (
    <div className="routes">
      <ul className="route-list">
        {routes.map((r) => (
          <li key={r.id} className="route-card">
            <h3 className="sit-title"><Bi k={`help.route_${r.id}`} /></h3>
            <p className="note"><Bi k={`help.route_${r.id}_do`} /></p>
            <div className="call-grid call-grid-2">
              {r.calls.map((c) => <CallButton key={c.n} number={c.n} labelKey={c.k} tone={c.n === HELPLINES.emergency ? 'stop' : 'go'} />)}
            </div>
          </li>
        ))}
      </ul>

      <div className="route-card vans">
        <h3 className="sit-title"><Van size={24} /><Bi k="help.vans_title" /></h3>
        <p className="note"><Bi k="help.vans_note" /></p>
        {vans && vans.length > 0 && (
          <ul className="van-list">
            {vans.map((v) => (
              <li key={v.id}>
                <span className="van-label" lang="en">{v.label}{v.ngo ? ` · ${v.ngo}` : ''}</span>
                {v.verified && v.phone ? (
                  <a className="btn btn-ghost btn-small" href={telHref(v.phone)}><Phone size={18} />{v.phone}</a>
                ) : (
                  <span className="muted" lang={lang}>{t('help.van_unchecked')}</span>
                )}
              </li>
            ))}
          </ul>
        )}
        <CallButton number={HELPLINES.controlRoom} labelKey="help.vans_fallback" />
        <p className="muted" lang={lang}>{t('help.vans_fallback_note')} {HELPLINES.controlRoom}</p>
      </div>
    </div>
  );
}
