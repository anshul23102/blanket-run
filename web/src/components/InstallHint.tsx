import './pwa.css';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { useI18n } from '../i18n';
import { Icon } from '../icons';
import { dismiss, getInstallEvent, installMode, isIos, isStandalone, promptInstall, subscribeInstall, wasDismissed } from '../lib/install';
import { tp } from '../lib/pwaText';

/**
 * Install hint. Android Chrome: appears only after the person has touched the screen at least once, and the
 * native prompt opens only from our own button. iPhone: a three-step note, because notifications there
 * need the app on the home screen. Dismissible; stays away for 7 days. Mount once in App.tsx after captureInstallPrompt().
 */
export function InstallHint() {
  const { lang } = useI18n();
  const ev = useSyncExternalStore(subscribeInstall, getInstallEvent, () => null);
  const [touched, setTouched] = useState(false);
  const [gone, setGone] = useState(() => wasDismissed());
  useEffect(() => {
    const on = () => setTouched(true);
    window.addEventListener('pointerdown', on, { once: true });
    window.addEventListener('keydown', on, { once: true });
    return () => { window.removeEventListener('pointerdown', on); window.removeEventListener('keydown', on); };
  }, []);
  const mode = installMode({ standalone: isStandalone(), dismissed: gone, hasEvent: !!ev, ios: isIos() });
  if (mode === 'none' || !touched) return null;
  const close = () => { dismiss(); setGone(true); };
  return (
    <aside className="install-hint" aria-label={tp(lang, mode === 'ios' ? 'pwa.ios_title' : 'pwa.install_title')}>
      <Icon name="download" size={22} />
      <div className="install-hint-body">
        <strong>{tp(lang, mode === 'ios' ? 'pwa.ios_title' : 'pwa.install_title')}</strong>
        {mode === 'android' ? (
          <p>{tp(lang, 'pwa.install_body')}</p>
        ) : (
          <ol><li>{tp(lang, 'pwa.ios_step1')}</li><li>{tp(lang, 'pwa.ios_step2')}</li><li>{tp(lang, 'pwa.ios_step3')}</li></ol>
        )}
        <div className="install-hint-actions">
          {mode === 'android' && <button type="button" className="btn btn-primary" onClick={() => void promptInstall().then((ok) => { if (!ok) close(); })}>{tp(lang, 'pwa.install_btn')}</button>}
          <button type="button" className="btn btn-quiet" onClick={close}>{tp(lang, 'pwa.later')}</button>
        </div>
      </div>
    </aside>
  );
}
