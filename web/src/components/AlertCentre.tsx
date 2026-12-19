import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { useI18n } from '../i18n';
import { Bell } from '../icons';
import { onReconnect } from '../live';
import {
  clearAlerts, disableNotifications, enableNotifications, flushNotifications, getAlerts, isOptedIn, markAllRead,
  nt, permissionState, subscribeAlerts, unreadCount, type AlertEntry, type Permission,
} from '../notify';

const none: AlertEntry[] = [];
const useAlerts = () => useSyncExternalStore(subscribeAlerts, () => getAlerts(), () => none);

function clock(lang: 'hi' | 'en', iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString(lang === 'hi' ? 'hi-IN' : 'en-IN', { hour: 'numeric', minute: '2-digit', day: 'numeric', month: 'short' });
}

/**
 * Alert centre: the last alerts with time and source, and the opt-in switch for system notifications.
 * Live-region policy (one place, no double announcements): official alerts are announced by AlertBanner
 * (role=alert for Severe/Extreme, role=status otherwise) and redirects by the full-screen alertdialog,
 * so the list itself is NOT a live region. The single polite status below speaks only the unread total
 * when the app opens or the phone comes back online, so queued alerts are not missed.
 */
export function AlertCentre() {
  const { lang } = useI18n();
  const alerts = useAlerts();
  const [open, setOpen] = useState(false);
  const [perm, setPerm] = useState<Permission>(() => permissionState());
  const [optIn, setOptIn] = useState(() => isOptedIn());
  const [spoken, setSpoken] = useState('');
  const [msg, setMsg] = useState('');
  const panelId = useId();
  const unread = unreadCount(alerts);

  // Say once when the app opens, and again on reconnect, how many alerts are waiting. Silent when zero.
  useEffect(() => {
    const say = () => {
      const n = unreadCount(getAlerts());
      setSpoken(n > 0 ? `${nt(lang, 'notify.centre')}: ${nt(lang, 'notify.unread', { n })}` : '');
      void flushNotifications();
    };
    say();
    return onReconnect(say);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const onVis = () => { if (document.visibilityState === 'hidden') void flushNotifications(); };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);
  useEffect(() => { if (open) markAllRead(); }, [open, alerts.length]);
  useEffect(() => {
    const openIt = () => setOpen(true);
    window.addEventListener('br-open-alerts', openIt);
    return () => window.removeEventListener('br-open-alerts', openIt);
  }, []);

  const state = perm === 'unsupported' ? 'unsupported' : perm === 'denied' ? 'denied' : optIn ? 'on' : 'off';

  const bell = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); bell.current?.focus(); } };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <div className="alert-bell" lang={lang}>
      <button
        ref={bell}
        type="button"
        className="icon-btn alert-bell-btn"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`${nt(lang, open ? 'notify.centre_close' : 'notify.centre_open')}${unread > 0 ? `, ${nt(lang, 'notify.unread', { n: unread })}` : ''}`}
        onClick={() => setOpen((o) => !o)}
      >
        <Bell size={24} aria-hidden="true" />
        {unread > 0 && <span className="alert-bell-badge" aria-hidden="true">{unread > 9 ? '9+' : unread}</span>}
      </button>
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">{spoken}</div>
      <div id={panelId} className="alert-centre" role="region" aria-label={nt(lang, 'notify.centre')} hidden={!open}>
        {open && (
          <>
            <div className="alert-centre-notify">
              <p className="muted">{nt(lang, `notify.state.${state}`)}</p>
              {state === 'off' && (
                <>
                  <button type="button" className="btn" onClick={async () => {
                    const r = await enableNotifications();
                    setPerm(r); setOptIn(isOptedIn());
                    setMsg(nt(lang, r === 'granted' ? 'notify.enabled_ok' : 'notify.enabled_no'));
                  }}>{nt(lang, 'notify.enable')}</button>
                  <p className="muted">{nt(lang, 'notify.enable_hint')}</p>
                </>
              )}
              {state === 'on' && (
                <button type="button" className="btn btn-quiet" onClick={() => { disableNotifications(); setOptIn(false); setMsg(''); }}>{nt(lang, 'notify.disable')}</button>
              )}
              {msg && <p role="status" className="muted">{msg}</p>}
            </div>
            {alerts.length === 0 ? (
              <p className="muted">{nt(lang, 'notify.empty')}</p>
            ) : (
              <>
                <ol className="alert-centre-list">
                  {alerts.map((e) => (
                    <li key={e.id} className={`alert alert-${(e.severity ?? 'info').toLowerCase()}`}>
                      <strong>{nt(lang, e.titleKey, e.vars)}</strong>
                      <p>{nt(lang, e.bodyKey, e.vars)}</p>
                      <p className="muted">
                        {nt(lang, `notify.src.${e.kind}`)} · <time dateTime={e.at}>{clock(lang, e.at)}</time>
                        {e.simulated && <> · <span className="alert-demo">{nt(lang, 'notify.simulated')}</span></>}
                      </p>
                      {e.sourceUrl && <a className="alert-link" href={e.sourceUrl} target="_blank" rel="noreferrer">↗ SACHET</a>}
                    </li>
                  ))}
                </ol>
                <button type="button" className="btn btn-quiet" onClick={() => clearAlerts()}>{nt(lang, 'notify.clear')}</button>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
