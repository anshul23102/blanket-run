/** Install helpers: Android Chrome beforeinstallprompt and the iPhone Add to Home Screen note. Counts nothing, stores only a dismissal time. */

export type InstallEvent = Event & { prompt: () => Promise<void>; userChoice?: Promise<{ outcome: string }> };

const KEY = 'br.install.dismissed';
export const DISMISS_MS = 7 * 24 * 3600 * 1000;

let deferred: InstallEvent | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export function subscribeInstall(fn: () => void): () => void {
  subs.add(fn);
  return () => { subs.delete(fn); };
}
export function getInstallEvent(): InstallEvent | null { return deferred; }

/** Call once at start-up. The native prompt is held back (preventDefault) until the user taps our button. */
export function captureInstallPrompt(target: Pick<Window, 'addEventListener'> = window): void {
  target.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e as InstallEvent; emit(); });
  target.addEventListener('appinstalled', () => { deferred = null; emit(); });
}

/** Show the native prompt. Must be called from a tap handler. Returns whether the user accepted. */
export async function promptInstall(): Promise<boolean> {
  const e = deferred;
  if (!e) return false;
  deferred = null;
  emit();
  try {
    await e.prompt();
    const c = await e.userChoice;
    return c?.outcome === 'accepted';
  } catch { return false; }
}

export function isStandalone(w: Window = window): boolean {
  return !!(w.matchMedia?.('(display-mode: standalone)').matches || (w.navigator as Navigator & { standalone?: boolean }).standalone === true);
}

/** iPhone or iPad (iPadOS reports as Mac with touch). Notifications there only work from the home screen. */
export function isIos(ua: string = navigator.userAgent, touchPoints: number = navigator.maxTouchPoints ?? 0): boolean {
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1);
}

export function wasDismissed(now = Date.now(), store: Pick<Storage, 'getItem'> = localStorage): boolean {
  try {
    const t = Number(store.getItem(KEY));
    return Number.isFinite(t) && t > 0 && now - t < DISMISS_MS;
  } catch { return false; }
}
export function dismiss(now = Date.now(), store: Pick<Storage, 'setItem'> = localStorage): void {
  try { store.setItem(KEY, String(now)); } catch { /* private mode: it just shows again next visit */ }
}

/** Which hint to show: android (native prompt ready), ios (manual steps) or none. */
export function installMode(o: { standalone: boolean; dismissed: boolean; hasEvent: boolean; ios: boolean }): 'android' | 'ios' | 'none' {
  if (o.standalone || o.dismissed) return 'none';
  if (o.hasEvent) return 'android';
  if (o.ios) return 'ios';
  return 'none';
}
