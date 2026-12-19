import './pwa.css';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { getOutbox } from '../api';
import { useI18n } from '../i18n';
import { Icon } from '../icons';
import { getInstallEvent, isStandalone, promptInstall, subscribeInstall } from '../lib/install';
import { queueKey, tp } from '../lib/pwaText';
import { useOnline } from '../ui';

/** Count of every write still waiting in the outbox (not only the ones that already failed once). */
export function useQueued(): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    const ob = getOutbox();
    const read = () => void ob.pending().then((p) => setN(p.length));
    read();
    return ob.subscribe(read);
  }, []);
  return n;
}

/**
 * Calm offline panel: what still works, what does not, and how many actions are saved on the phone.
 * role=status so a screen reader says it once when the network drops; shows a short "sending" line on reconnect.
 */
export function OfflineBanner() {
  const { lang } = useI18n();
  const online = useOnline();
  const queued = useQueued();
  const [wasOff, setWasOff] = useState(false);
  useEffect(() => { if (!online) setWasOff(true); }, [online]);
  useEffect(() => {
    if (online && wasOff && queued === 0) { const id = setTimeout(() => setWasOff(false), 4000); return () => clearTimeout(id); }
  }, [online, wasOff, queued]);
  if (online && !(wasOff && queued > 0)) return null;
  if (online) {
    return <div className="offline-banner offline-banner-back" role="status"><Icon name="refresh" size={20} /><strong>{tp(lang, 'pwa.back_online')}</strong></div>;
  }
  return (
    <div className="offline-banner" role="status" aria-live="polite" data-testid="offline-banner">
      <div className="offline-head"><Icon name="wifi_off" size={20} /><strong>{tp(lang, 'pwa.off_title')}</strong></div>
      <p>{tp(lang, 'pwa.off_works')}</p>
      <p>{tp(lang, 'pwa.off_not')}</p>
      <p className="offline-queue">{tp(lang, queueKey(queued), { n: queued })}</p>
      <p>{tp(lang, 'pwa.sw_note')}</p>
    </div>
  );
}

/** Offline / installed indicator: tells a low-literacy user in one chip whether the app will work without internet. */
export function AppStatus() {
  const { t } = useI18n();
  const online = useOnline();
  const deferred = useSyncExternalStore(subscribeInstall, getInstallEvent, () => null);
  const standalone = typeof window !== 'undefined' && isStandalone();
  const cached = typeof navigator !== 'undefined' && 'serviceWorker' in navigator && !!navigator.serviceWorker.controller;

  if (!online) return <span className="appstate appstate-off" role="status"><Icon name="wifi_off" size={18} />{t('net.offline')}</span>;
  if (deferred && !standalone) {
    return (
      <button type="button" className="appstate appstate-btn" onClick={() => void promptInstall()}>
        <Icon name="download" size={18} />{t('ui.install')}
      </button>
    );
  }
  if (standalone) return <span className="appstate appstate-ok"><Icon name="check_circle" size={18} />{t('ui.installed')}</span>;
  if (cached) return <span className="appstate appstate-ok"><Icon name="check_circle" size={18} />{t('ui.works_offline')}</span>;
  return <span className="appstate">{t('ui.online')}</span>;
}
