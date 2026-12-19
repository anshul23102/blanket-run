import '../help.css';
import './wave2.css';
import { Bi, useI18n } from '../i18n';
import { Alert } from '../icons';
import { pickHeadline, smogKey, type OfficialAlert, type SmogHintLike } from '../lib/alerts';
import { fmtTime } from '../ui';

/** Official NDMA SACHET text, verbatim, with the source link. We never reword an alert. */
export function AlertBanner({ alerts, demo, compact }: { alerts: OfficialAlert[]; demo?: boolean; compact?: boolean }) {
  const { t, lang } = useI18n();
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
          <article key={a.id} className={`alert alert-${a.severity.toLowerCase()}`} role="alert">
            <header className="alert-head">
              <Alert size={22} />
              <strong lang={lang}>{t('alert.official')}</strong>
              <span className="tag">{a.event}</span>
              <span className="tag">{t('alert.until', { time: fmtTime(a.expiresAt) })}</span>
            </header>
            {compact ? (
              <details className="alert-more">
                <summary><span className="alert-text" lang={h.lang}>{h.text}</span></summary>
                <p className="alert-meta muted" lang={lang}>{t('alert.areas', { areas: a.districts.join(', ') })} · {a.sender}</p>
                <a className="alert-link" href={a.sourceUrl} target="_blank" rel="noreferrer">{t('alert.source')} ↗</a>
              </details>
            ) : (
              <>
                <p className="alert-text" lang={h.lang}>{h.text}</p>
                <p className="alert-meta muted" lang={lang}>
                  {t('alert.areas', { areas: a.districts.join(', ') })} · {a.sender}
                </p>
                <a className="alert-link" href={a.sourceUrl} target="_blank" rel="noreferrer">{t('alert.source')} ↗</a>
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
