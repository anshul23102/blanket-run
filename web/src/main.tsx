import { StrictMode, lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';
import { captureInstallPrompt } from './lib/install';

captureInstallPrompt();

const AuthGate = lazy(() => import('./auth-gate'));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// The sign-in overlay lives beside the app, so no screen has to know about it.
const gate = document.createElement('div');
gate.id = 'auth-gate';
document.body.appendChild(gate);
createRoot(gate).render(
  <StrictMode>
    <Suspense fallback={null}>
      <AuthGate />
    </Suspense>
  </StrictMode>,
);
