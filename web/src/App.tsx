import { lazy, Suspense, useEffect, useRef, useState, type ComponentType, type LazyExoticComponent } from 'react';
import { I18nProvider, useI18n } from './i18n';
import { getOutbox } from './api';
import { Crash } from './components/ErrorFallback';
import { importWithRetry } from './lib/lazy-retry';
import { InstallHint } from './components/InstallHint';
import { OfflineBanner } from './components/AppStatus';
import { resolveRoute, type RouteId } from './paths';
import { RoleGate } from './components/shell/RoleGate';
import { SideNav } from './components/shell/SideNav';
import { BottomNav } from './components/shell/BottomNav';
import { NightStrip } from './components/shell/NightStrip';
import { LiveConditions } from './components/shell/LiveConditions';
import { PageHeader } from './components/shell/PageHeader';
import { ShellCtx } from './components/shell/ctx';
import { useNight } from './components/shell/useNight';
import { useTheme } from './ui';
import './shell.css';
import './rhythm.css';

/** What a page receives: the path segments after its own (`#/needs/42` gives `['42']`). Existing screens ignore it. */
export interface RouteProps { rest: string[] }
type Page = LazyExoticComponent<ComponentType<RouteProps>>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const page = (load: () => Promise<{ default: ComponentType<any> }>): Page => lazy(() => importWithRetry(load)) as Page;

/**
 * THE PAGE TABLE. One line per route (ids and owners are in paths.ts). To plug a finished page in, replace the
 * import on its line and keep the `default` export; nothing else in this file changes. Lines marked TEMP point at
 * the old screen or a placeholder until the owner lands.
 */
export const PAGES: Record<RouteId, Page> = {
  start: page(() => import('./routes/Home')),
  dashboard: page(() => import('./routes/Dashboard')),
  needs: page(() => import('./routes/Needs')),
  runs: page(() => import('./routes/Runs')),
  stock: page(() => import('./routes/Stock')),
  map: page(() => import('./routes/MapPage')),
  districts: page(() => import('./routes/Districts')),
  shelters: page(() => import('./routes/Shelters')),
  directory: page(() => import('./routes/Directory')),
  reports: page(() => import('./routes/Reports')),
  help: page(() => import('./routes/Help')), // P3 restyles in place
  more: page(() => import('./components/shell/MorePage')),
  shelter: page(() => import('./routes/Shelter').then((m) => ({ default: ({ rest }: RouteProps) => <m.default someoneElse={rest[0] === 'else'} /> }))), // caretaker flow, P3 restyles in place
  'token-landing': page(() => import('./routes/Token').then((m) => ({ default: ({ rest }: RouteProps) => <m.TokenLanding code={decodeURIComponent(rest[0] ?? '')} /> }))),
  token: page(() => import('./routes/Token')),
  slip: page(() => import('./routes/SlipPage')),
  replay: page(() => import('./routes/Replay')),
  onboarding: page(() => import('./routes/Onboarding')),
};

function useHash(): string {
  const [hash, setHash] = useState(location.hash.replace(/^#/, '') || '/');
  useEffect(() => {
    const on = () => {
      setHash(location.hash.replace(/^#/, '') || '/');
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return hash;
}

const TOKEN_LEVEL_HEX: Record<'day' | 'night', string[]> = {
  day: ['#1E7B45', '#F2C230', '#E8730C', '#B3261E'],
  night: ['#3FBF7A', '#F2C230', '#FF8A2B', '#FF8272'],
};

/** Skip link, one <main> landmark, focus moved to the page title on every route change, and a per-screen document title. */
function Shell({ path }: { path: string }) {
  const { lang } = useI18n();
  const main = useRef<HTMLElement>(null);
  const lastPath = useRef(path);
  const resolved = resolveRoute(path);
  const { def, rest } = resolved;
  const Page = PAGES[def.id];
  const framed = def.frame === 'shell';
  const [theme, toggleTheme] = useTheme('shell', 'night');
  const { night, failed } = useNight();

  // Old addresses (#/board, #/volunteer, ...) are rewritten to the new ones; back does not return to the old one.
  useEffect(() => {
    if (resolved.canonical !== path) location.replace(`#${resolved.canonical}`);
  }, [resolved.canonical, path]);

  useEffect(() => {
    const node = main.current;
    if (!node) return;
    const setTitle = () => {
      const t = node.querySelector('h1')?.textContent?.trim();
      document.title = t ? `${t} · Blanket Run` : 'Blanket Run';
    };
    setTitle();
    const mo = new MutationObserver(setTitle); // the screen loads lazily: keep the title in step with its h1
    mo.observe(node, { childList: true, subtree: true, characterData: true });
    return () => mo.disconnect();
  }, []);
  /** Focus the screen's h1 (not the whole <main>) so a screen reader starts at the title, below the header. */
  const focusScreen = (scroll: boolean) => {
    const h1 = main.current?.querySelector<HTMLElement>('h1');
    const target = h1 ?? main.current;
    if (h1 && !h1.hasAttribute('tabindex')) h1.tabIndex = -1;
    target?.focus({ preventScroll: !scroll });
    if (scroll) target?.scrollIntoView({ block: 'start' });
  };
  useEffect(() => {
    if (lastPath.current === path) return; // first load (and StrictMode's second pass): leave focus alone so the skip link is the first Tab stop
    lastPath.current = path;
    focusScreen(false);
  }, [path]);
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const onMsg = (e: MessageEvent) => {
      const d = e.data as { type?: string; kind?: string } | undefined;
      if (d?.type !== 'br-notification-click') return;
      if (d.kind === 'redirect') location.hash = '#/runs';
      else if (d.kind === 'official') window.dispatchEvent(new Event('br-open-alerts'));
    };
    navigator.serviceWorker.addEventListener('message', onMsg);
    return () => navigator.serviceWorker.removeEventListener('message', onMsg);
  }, []);
  // The browser bar follows tonight's colour (after useTheme's own write, so this one wins).
  useEffect(() => {
    if (!framed || !night) return;
    const n = { normal: 0, cold: 1, cold_wave: 2, severe_cold_wave: 3 }[night.level];
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', TOKEN_LEVEL_HEX[theme === 'night' ? 'night' : 'day'][n]!);
  }, [framed, night, theme]);

  const body = (
    <Crash resetKey={path}>
      <Suspense fallback={<div className="boot" aria-busy="true" />}>
        <Page rest={rest} key={def.id === 'shelter' || def.id === 'token-landing' ? `${def.id}-${rest[0] ?? ''}` : def.id} />
      </Suspense>
    </Crash>
  );
  const skip = (
    <a className="skip-link" href="#main" onClick={(e) => { e.preventDefault(); focusScreen(true); }} lang={lang}>
      {lang === 'hi' ? 'मुख्य सामग्री पर जाएँ' : 'Skip to main content'}
    </a>
  );
  return (
    <>
      {skip}
      {framed ? (
        <RoleGate>
          {(role) => (
            <ShellCtx.Provider value={{ inShell: true, night }}>
              <div className="sh-app">
                <SideNav role={role} active={def.nav} />
                <div className="sh-col">
                  <header className="sh-head">
                    <NightStrip night={night} failed={failed} />
                    <LiveConditions />
                    <PageHeader theme={theme} onTheme={toggleTheme} />
                  </header>
                  <OfflineBanner />
                  <main id="main" tabIndex={-1} ref={main} className="sh-main">{body}</main>
                </div>
                <BottomNav role={role} active={def.nav} />
              </div>
            </ShellCtx.Provider>
          )}
        </RoleGate>
      ) : (
        <main id="main" tabIndex={-1} ref={main}>{body}</main>
      )}
      <InstallHint />
      {!framed && <OfflineBanner />}
    </>
  );
}

export default function App() {
  const path = useHash();
  useEffect(() => {
    getOutbox(); // open the outbox and retry anything left from last time
  }, []);
  return (
    <I18nProvider>
      <Shell path={path} />
    </I18nProvider>
  );
}
