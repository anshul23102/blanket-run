import '../help.css';
import './wave2.css';
import { useEffect, useRef } from 'react';
import { nt, recordOfficialAlerts } from '../notify';
import { markAnnounced, wasAnnounced } from '../live';
import { Bi, formatTime, useI18n } from '../i18n';
import { Alert } from '../icons';
import { pickHeadline, smogKey, type OfficialAlert, type SmogHintLike } from '../lib/alerts';

/** Severe and Extreme interrupt the screen reader (role=alert, assertive); lesser ones wait their turn (role=status, polite). */
export const urgentRole = (severity: string): 'alert' | 'status' => (['extreme', 'severe'].includes(severity.toLowerCase()) ? 'alert' : 'status');

/** Official NDMA SACHET text, verbatim, with the source link. We never reword an alert. */
/** `unavailable` = the feed was not read (signed out / offline): say so instead of claiming there is no warning. */
export function AlertBanner({ alerts, demo, compact, unavailable }: { alerts: OfficialAlert[]; demo?: boolean; compact?: boolean; unavailable?: boolean }) {
  const { t, lang } = useI18n();
  // Keep a copy in the alert centre (deduped by id) and buzz/notify once if the user opted in.
  useEffect(() => { recordOfficialAlerts(alerts, demo); }, [alerts, demo]);
  // role=alert is spoken once per alert id per session: later mounts (route changes) render quietly.
  const seen = useRef(new Set<string>());
  const fresh = useRef(new Set<string>());
  for (const a of alerts) if (!seen.current.has(a.id)) { seen.current.add(a.id); if (!wasAnnounced(a.id)) fresh.current.add(a.id); }
  useEffect(() => { for (const a of alerts) if (fresh.current.has(a.id)) markAnnounced(a.id); }, [alerts]);
  if (alerts.length === 0 && unavailable) {
    return (
      <p className="alert-none muted">
        <span lang="hi">सरकारी चेतावनी अभी देखी नहीं जा सकी (साइन इन करें)</span>
        <span lang="en"> Official warnings not checked (sign in)</span>
      </p>
    );
  }
  if (alerts.length === 0) {
    return (
      <p className="alert-none muted">
        <Bi k="alert.none" />
        <span lang={lang}>{t('alert.none_sub')}</span>
      </p>
    );
  }
  return (
    <section className="alerts" aria-label={t('alert.official')}>
      {alerts.map((a) => {
        const h = pickHeadline(a, lang);
        return (
          <article key={a.id} className={`alert alert-${a.severity.toLowerCase()}`} role={fresh.current.has(a.id) ? urgentRole(a.severity) : undefined}>
            <header className="alert-head">
              <Alert size={22} />
              <strong lang={lang}>{t('alert.official')}</strong>
              <span className="tag" lang="en">{a.event}</span>
              <span className="tag">{t('alert.until', { time: formatTime(lang, a.expiresAt) })}</span>
            </header>
            {compact ? (
              <details className="alert-more">
                <summary>
                  <span className="alert-text" lang={h.lang}>{h.text}</span>
                  <span className="alert-cue" lang={lang} aria-hidden="true">
                    <span className="cue-more">{nt(lang, 'notify.more')}</span>
                    <span className="cue-less">{nt(lang, 'notify.less')}</span>
                    <span className="cue-caret">▾</span>
                  </span>
                </summary>
                <p className="alert-meta muted" lang={lang}>{t('alert.areas', { areas: a.districts.join(', ') })} · {a.sender}</p>
                <a className="alert-link" href={a.sourceUrl} target="_blank" rel="noreferrer" aria-label={`${t('alert.source')} (${nt(lang, 'notify.new_tab')})`}>{t('alert.source')} ↗</a>
              </details>
            ) : (
              <>
                <p className="alert-text" lang={h.lang}>{h.text}</p>
                <p className="alert-meta muted" lang={lang}>
                  {t('alert.areas', { areas: a.districts.join(', ') })} · {a.sender}
                </p>
                <a className="alert-link" href={a.sourceUrl} target="_blank" rel="noreferrer" aria-label={`${t('alert.source')} (${nt(lang, 'notify.new_tab')})`}>{t('alert.source')} ↗</a>
              </>
            )}
            {demo && <p className="alert-demo"><Bi k="alert.demo" /></p>}
          </article>
        );
      })}
    </section>
  );
}

export function SmogNote({ hint, aqi, time }: { hint: SmogHintLike; aqi: number | null; time: string }) {
  const { t } = useI18n();
  const key = smogKey(hint);
  if (!key) return null;
  return (
    <p className={`smog${hint.prioritiseVulnerable ? ' smog-severe' : ''}`} role="status">
      <Alert size={20} />
      <span>
        <Bi k={key} vars={{ aqi: aqi ?? '?' }} />
        <span className="muted" lang="en">{t('smog.source', { time: time.replace('T', ' ') })}</span>
      </span>
    </p>
  );
}
