import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { I18nProvider, useI18n } from './i18n';
import { getOutbox } from './api';
import { Crash } from './components/ErrorFallback';

const Home = lazy(() => import('./routes/Home'));
const Board = lazy(() => import('./routes/Board'));
const Volunteer = lazy(() => import('./routes/Volunteer'));
const Shelter = lazy(() => import('./routes/Shelter'));
const Point = lazy(() => import('./routes/Point'));
const Token = lazy(() => import('./routes/Token'));
const TokenLanding = lazy(() => import('./routes/Token').then((m) => ({ default: m.TokenLanding })));
const Replay = lazy(() => import('./routes/Replay'));
const Help = lazy(() => import('./routes/Help'));
const Onboarding = lazy(() => import('./routes/Onboarding'));
const Report = lazy(() => import('./routes/Report'));
const SlipPage = lazy(() => import('./routes/SlipPage'));
import { InstallHint } from './components/InstallHint';
import { OfflineBanner } from './components/AppStatus';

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

function Route({ path }: { path: string }) {
  const [, a, b] = path.split('/');
  switch (a) {
    case 'board': return <Board />;
    case 'volunteer': return <Volunteer />;
    case 'shelter': return b === 'else' ? <Shelter someoneElse key="else" /> : <Shelter key="self" />;
    case 'point': return <Point />;
    case 'token': return <Token />;
    case 't': return <TokenLanding key={b} code={decodeURIComponent(b ?? '')} />;
    case 'replay': return <Replay />;
    case 'help': return <Help />;
    case 'onboarding': return <Onboarding />;
    case 'report': return <Report />;
    case 'slip': return <SlipPage />;
    default: return <Home />;
  }
}

/** Skip link, one <main> landmark, focus moved to it on every route change, and a per-screen document title. */
function Shell({ path }: { path: string }) {
  const { lang } = useI18n();
  const main = useRef<HTMLElement>(null);
  const lastPath = useRef(path);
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
      if (d.kind === 'redirect') location.hash = '#/volunteer';
      else if (d.kind === 'official') window.dispatchEvent(new Event('br-open-alerts'));
    };
    navigator.serviceWorker.addEventListener('message', onMsg);
    return () => navigator.serviceWorker.removeEventListener('message', onMsg);
  }, []);
  return (
    <>
      <a className="skip-link" href="#main" onClick={(e) => { e.preventDefault(); focusScreen(true); }} lang={lang}>
        {lang === 'hi' ? 'मुख्य सामग्री पर जाएँ' : 'Skip to main content'}
      </a>
      <main id="main" tabIndex={-1} ref={main}>
        <Crash>
          <Suspense fallback={<div className="boot" aria-busy="true" />}>
            <Route path={path} />
          </Suspense>
        </Crash>
      </main>
      <InstallHint />
      <OfflineBanner />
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
