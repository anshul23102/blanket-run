import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { I18nProvider } from './i18n';
import { getOutbox } from './api';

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
    default: return <Home />;
  }
}

/** If anything breaks, still show the phone numbers and a way back. Plain text: no context needed. */
class Crash extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="crash" role="alert">
        <p lang="hi"><b>कुछ गड़बड़ हुई। दोबारा दबाएँ</b></p>
        <p lang="en">Something went wrong. Tap again</p>
        <button type="button" className="btn btn-primary btn-block" onClick={() => location.reload()}>
          <span lang="hi">दोबारा खोलें</span> · <span lang="en">Reload</span>
        </button>
        <a className="btn btn-stop btn-block" href="tel:112"><span lang="hi">इमरजेंसी 112</span> · <span lang="en">Emergency 112</span></a>
        <a className="btn btn-go btn-block" href="tel:14461"><span lang="hi">रैन बसेरा हेल्पलाइन 14461</span> · <span lang="en">Shelter helpline 14461</span></a>
      </div>
    );
  }
}

export default function App() {
  const path = useHash();
  useEffect(() => {
    getOutbox(); // open the outbox and retry anything left from last time
  }, []);
  return (
    <I18nProvider>
      <Crash>
        <Suspense fallback={<div className="boot" aria-busy="true" />}>
          <Route path={path} />
        </Suspense>
      </Crash>
    </I18nProvider>
  );
}
