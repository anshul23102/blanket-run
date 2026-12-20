import './lib/storage-guard'; // first: it must run before any module reads localStorage
import { StrictMode, lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { Crash } from './components/ErrorFallback';
import { I18nProvider } from './i18n';
import './styles.css';
import { captureInstallPrompt } from './lib/install';

captureInstallPrompt();

const AuthGate = lazy(() => import('./auth-gate'));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* Outermost net: if the shell itself (navigation, header) throws, the helplines and a reload button still show. */}
    <Crash>
      <App />
    </Crash>
  </StrictMode>,
);

// The sign-in overlay lives beside the app, so no screen has to know about it.
const gate = document.createElement('div');
gate.id = 'auth-gate';
document.body.appendChild(gate);
createRoot(gate).render(
  <StrictMode>
    {/* AuthGate sits in its own root, so it needs its own language context (CallRow reads it). */}
    <I18nProvider>
      <Suspense fallback={null}>
        <AuthGate />
      </Suspense>
    </I18nProvider>
  </StrictMode>,
);
