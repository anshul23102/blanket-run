/**
 * Sign-in screen. A small overlay, mounted once from main.tsx: it stays hidden until a protected
 * call has no valid session (api.ts onAuthRequired), then asks for email and password. Accounts are
 * created by a coordinator (admin-create), so there is no sign-up here; the first login with a
 * temporary password asks for a new one. Demo mode never opens it (it has no server).
 * It lives outside the app's i18n context: its strings are in i18n/signin.*.json and shown in the saved language.
 * It always shows the two helplines: someone locked out of the app can still call.
 */
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { afterAuthChange, auth, isDemo, onAuthRequired, type AuthWhy } from './api';
import type { SignInResult } from './auth';
import { lang as savedLang } from './components/ErrorFallback';
import signinHi from './i18n/signin.hi.json';
import signinEn from './i18n/signin.en.json';
import { CallRow } from './components/ds';
import { Icon } from './icons';
import { HELPLINES } from './types';
import { shouldStack } from './lib/langPolicy';
import './help.css';
import './signin.css';
import './a11y-extra.css';

const S: Record<'hi' | 'en', Record<string, string>> = { hi: signinHi, en: signinEn };
/** A bilingual line from the sign-in strings (a lazy chunk, so the first load does not carry them). */
function L({ k }: { k: string }) {
  const first = savedLang();
  const second = first === 'hi' ? 'en' : 'hi';
  return (
    <span className="bi">
      <span lang={first} className="bi-1">{S[first][k]}</span>
      {shouldStack(k) && <span lang={second} className="bi-2">{S[second][k]}</span>}
    </span>
  );
}

const ERROR_KEY: Record<string, string> = {
  NotAuthorizedException: 'signin.err.wrong',
  UserNotFoundException: 'signin.err.wrong',
  PasswordResetRequiredException: 'signin.err.reset',
  InvalidPasswordException: 'signin.err.weak',
  TooManyRequestsException: 'signin.err.many',
  LimitExceededException: 'signin.err.many',
  network: 'signin.err.network',
};

export default function AuthGate() {
  const [why, setWhy] = useState<AuthWhy | null>(null);
  const [step, setStep] = useState<{ kind: 'password' } | { kind: 'new'; session: string; username: string }>({ kind: 'password' });
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const first = useRef<HTMLInputElement>(null);
  const veil = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => onAuthRequired((w) => { if (!isDemo()) setWhy(w); }), []);
  useEffect(() => { if (why) first.current?.focus(); }, [why, step.kind]);
  const open = why !== null;
  // Modal behaviour: remember the opener, make the page behind inert, restore focus on close.
  useEffect(() => {
    if (!open) return;
    opener.current = document.activeElement as HTMLElement | null;
    const root = document.getElementById('root');
    root?.setAttribute('inert', '');
    return () => {
      root?.removeAttribute('inert');
      opener.current?.focus?.();
    };
  }, [open]);
  if (!why || !auth) return null;
  const authApi = auth;

  const done = (r: SignInResult) => {
    setBusy(false);
    if (r.status === 'ok') {
      setWhy(null); setPassword(''); setStep({ kind: 'password' }); setErr(null);
      afterAuthChange();
    } else if (r.status === 'new_password') {
      setStep({ kind: 'new', session: r.session, username: r.username }); setPassword(''); setErr(null);
    } else {
      setErr(r.code);
    }
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    done(step.kind === 'new' ? await authApi.newPassword(step.username, step.session, password) : await authApi.signIn(email.trim(), password));
  };
  const isNew = step.kind === 'new';
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      setWhy(null);
      return;
    }
    if (e.key !== 'Tab') return;
    const items = Array.from(veil.current?.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled])') ?? []);
    if (items.length === 0) return;
    const firstEl = items[0]!;
    const lastEl = items[items.length - 1]!;
    if (e.shiftKey && document.activeElement === firstEl) { e.preventDefault(); lastEl.focus(); }
    else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); firstEl.focus(); }
  };

  return (
    <div ref={veil} className="signin-veil" role="dialog" aria-modal="true" aria-labelledby="signin-title" aria-describedby={err ? 'signin-error' : undefined} onKeyDown={onKeyDown}>
      <form className="signin-card" onSubmit={submit}>
        <h2 id="signin-title"><L k={isNew ? 'signin.new_title' : 'signin.title'} /></h2>
        {why === 'forbidden' && <p className="signin-warn" role="status"><Icon name="alert" size={22} /><L k="signin.forbidden" /></p>}
        {!isNew && (
          <label>
            <L k="signin.email" />
            <input ref={first} type="email" autoComplete="username" inputMode="email" aria-invalid={err ? true : undefined} aria-describedby={err ? 'signin-error' : undefined} required value={email} onChange={(ev) => setEmail(ev.target.value)} />
          </label>
        )}
        <label>
          <L k={isNew ? 'signin.new_password' : 'signin.password'} />
          <input ref={isNew ? first : undefined} type="password" autoComplete={isNew ? 'new-password' : 'current-password'} required minLength={8} aria-invalid={err ? true : undefined} aria-describedby={err ? 'signin-error' : undefined} value={password} onChange={(ev) => setPassword(ev.target.value)} />
        </label>
        {err && <p id="signin-error" className="signin-err" role="alert"><Icon name="alert" size={22} /><L k={ERROR_KEY[err] ?? 'signin.err.generic'} /></p>}
        <div className="signin-actions">
          <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={busy} aria-busy={busy || undefined}>
            <L k={isNew ? 'signin.save' : 'signin.go'} />
          </button>
          {why === 'forbidden' && (
            <button className="btn btn-secondary btn-block" type="button" onClick={() => { authApi.signOut(); setWhy('signin'); }}>
              <L k="signin.out" />
            </button>
          )}
          <button className="btn btn-quiet btn-block" type="button" onClick={() => setWhy(null)}>
            <L k="signin.later" />
          </button>
        </div>
        <p className="signin-note"><L k="signin.note" /></p>
        <div className="signin-calls">
          <CallRow number={HELPLINES.emergency} tone="stop" />
          <CallRow number={HELPLINES.dusib} tone="go" />
        </div>
      </form>
    </div>
  );
}
