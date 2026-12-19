/**
 * Sign-in screen. A small overlay, mounted once from main.tsx: it stays hidden until a protected
 * call has no valid session (api.ts onAuthRequired), then asks for email and password. Accounts are
 * created by a coordinator (admin-create), so there is no sign-up here; the first login with a
 * temporary password asks for a new one. Demo mode never opens it (it has no server).
 */
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { afterAuthChange, auth, isDemo, onAuthRequired, type AuthWhy } from './api';
import type { SignInResult } from './auth';
import './signin.css';

const ERRORS: Record<string, { hi: string; en: string }> = {
  NotAuthorizedException: { hi: 'ईमेल या पासवर्ड गलत है।', en: 'Wrong email or password.' },
  UserNotFoundException: { hi: 'ईमेल या पासवर्ड गलत है।', en: 'Wrong email or password.' },
  PasswordResetRequiredException: { hi: 'पासवर्ड बदलना होगा। अपने कोऑर्डिनेटर से संपर्क करें।', en: 'Password reset needed. Ask your coordinator.' },
  InvalidPasswordException: { hi: 'पासवर्ड कमज़ोर है: कम से कम 8 अक्षर, अंक और बड़ा/छोटा अक्षर।', en: 'Password too weak: 8+ characters with a number and upper and lower case.' },
  TooManyRequestsException: { hi: 'बहुत कोशिशें हुईं। थोड़ी देर बाद फिर करें।', en: 'Too many tries. Please wait a bit.' },
  LimitExceededException: { hi: 'बहुत कोशिशें हुईं। थोड़ी देर बाद फिर करें।', en: 'Too many tries. Please wait a bit.' },
  network: { hi: 'नेटवर्क नहीं है। फिर कोशिश करें।', en: 'No network. Try again.' },
};

export default function AuthGate() {
  const [why, setWhy] = useState<AuthWhy | null>(null);
  const [step, setStep] = useState<{ kind: 'password' } | { kind: 'new'; session: string; username: string }>({ kind: 'password' });
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const first = useRef<HTMLInputElement>(null);

  useEffect(() => onAuthRequired((w) => { if (!isDemo()) setWhy(w); }), []);
  useEffect(() => { if (why) first.current?.focus(); }, [why, step.kind]);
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
  const e = err ? (ERRORS[err] ?? { hi: 'साइन इन नहीं हो पाया।', en: 'Could not sign in.' }) : null;

  return (
    <div className="signin-veil" role="dialog" aria-modal="true" aria-labelledby="signin-title">
      <form className="signin-card" onSubmit={submit}>
        <h2 id="signin-title">
          <span lang="hi">{step.kind === 'new' ? 'नया पासवर्ड चुनें' : 'साइन इन करें'}</span> · <span lang="en">{step.kind === 'new' ? 'Choose a new password' : 'Sign in'}</span>
        </h2>
        {why === 'forbidden' && (
          <p role="status">
            <span lang="hi">इस खाते को यह पेज देखने की अनुमति नहीं है। दूसरे खाते से साइन इन करें।</span>{' '}
            <span lang="en">This account is not allowed on this page. Sign in with another account.</span>
          </p>
        )}
        {step.kind === 'password' && (
          <label>
            <span><span lang="hi">ईमेल</span> · <span lang="en">Email</span></span>
            <input ref={first} type="email" autoComplete="username" inputMode="email" required value={email} onChange={(ev) => setEmail(ev.target.value)} />
          </label>
        )}
        <label>
          <span>
            {step.kind === 'new'
              ? <><span lang="hi">नया पासवर्ड</span> · <span lang="en">New password</span></>
              : <><span lang="hi">पासवर्ड</span> · <span lang="en">Password</span></>}
          </span>
          <input ref={step.kind === 'new' ? first : undefined} type="password" autoComplete={step.kind === 'new' ? 'new-password' : 'current-password'} required minLength={8} value={password} onChange={(ev) => setPassword(ev.target.value)} />
        </label>
        {e && <p className="signin-err" role="alert"><span lang="hi">{e.hi}</span> · <span lang="en">{e.en}</span></p>}
        <div className="signin-actions">
          <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
            <span lang="hi">{step.kind === 'new' ? 'सेव करें' : 'साइन इन'}</span> · <span lang="en">{step.kind === 'new' ? 'Save' : 'Sign in'}</span>
          </button>
          {why === 'forbidden' && (
            <button className="btn btn-ghost btn-block" type="button" onClick={() => { authApi.signOut(); setWhy('signin'); }}>
              <span lang="hi">साइन आउट</span> · <span lang="en">Sign out</span>
            </button>
          )}
          <button className="btn btn-ghost btn-block" type="button" onClick={() => setWhy(null)}>
            <span lang="hi">बाद में</span> · <span lang="en">Not now</span>
          </button>
        </div>
        <p><span lang="hi">खाता कोऑर्डिनेटर बनाते हैं। मदद: 14461</span> · <span lang="en">Accounts are created by a coordinator. Help: 14461</span></p>
      </form>
    </div>
  );
}
