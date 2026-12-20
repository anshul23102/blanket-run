import { useState } from 'react';
import '../help.css';
import { api } from '../api';
import { Bi } from '../i18n';
import { Alert, Check, Lock, Phone, Thermo, WomenChildren } from '../icons';
import { HELPLINES } from '../types';
import { HIMMAT_PLUS_URL } from '../lib/emergency';
import { RETENTION_DAYS, clearLocalData, hasConsented, saveConsent } from '../lib/privacy';
import { CallButton, NetStrip, Toggle, TopBar, useTheme } from '../ui';

export type DeleteOutcome = { server: boolean };

/**
 * Volunteer notice before first use: what we keep (Hindi first, DPDP style), for how long, how to delete it,
 * a Himmat Plus prompt for women volunteers and the hypothermia card. "Delete my data" calls `onDeleteMyData`
 * (the API side comes later); the default clears this phone only and says so.
 */
export function OnboardingScreen({ onDeleteMyData, onDone }: { onDeleteMyData: () => Promise<DeleteOutcome>; onDone: () => void }) {
  const [theme, toggleTheme] = useTheme('onboarding', 'night');
  const [agreed, setAgreed] = useState(() => hasConsented());
  const [woman, setWoman] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [result, setResult] = useState<'done' | 'local' | 'failed' | null>(null);

  async function del() {
    setConfirm(false);
    try {
      const r = await onDeleteMyData();
      setResult(r.server ? 'done' : 'local');
      setAgreed(false);
    } catch {
      setResult('failed');
    }
  }

  return (
    <div className="screen onboarding">
      <TopBar titleKey="onboard.bar" theme={theme} onTheme={toggleTheme} />
      <NetStrip />
      <div className="phone help onboarding-body">
      <p className="lede help-pad"><Bi k="onboard.lead" /></p>

      <section className="help-block card" aria-labelledby="dpdp">
        <h2 id="dpdp" className="section-title"><Bi k="onboard.dpdp_title" /></h2>
        <ul className="dpdp">
          <li><Bi k="onboard.dpdp_1" /></li>
          <li><Bi k="onboard.dpdp_2" /></li>
          <li><Bi k="onboard.dpdp_3" /></li>
        </ul>
        <p className="retention"><Check size={22} /><Bi k="onboard.retention" vars={{ days: RETENTION_DAYS }} /></p>
        <Toggle on={agreed} onChange={setAgreed} labelKey="onboard.consent" icon={<Lock size={26} />} />
      </section>

      <section className="help-block card" aria-labelledby="women">
        <h2 id="women" className="section-title"><Bi k="onboard.women_q" /></h2>
        <Toggle on={woman} onChange={setWoman} labelKey="gen.yes" icon={<WomenChildren size={26} />} />
        {woman && (
          <div className="himmat" role="note">
            <h3><Bi k="onboard.himmat_title" /></h3>
            <p><Bi k="onboard.himmat_body" /></p>
            <a className="btn btn-primary btn-block" href={HIMMAT_PLUS_URL} target="_blank" rel="noreferrer"><Bi k="onboard.himmat_get" /></a>
            <CallButton number="1091" labelKey="help.num.1091" />
          </div>
        )}
      </section>

      <section className="help-block hypo-card" aria-labelledby="hypo">
        <h2 id="hypo" className="section-title"><Thermo size={24} /><Bi k="onboard.hypo_title" /></h2>
        <p className="note"><Bi k="onboard.hypo_body" /></p>
        <div className="call-grid call-grid-2">
          <CallButton number={HELPLINES.emergency} labelKey="help.num.112" tone="stop" />
          <CallButton number="102" labelKey="help.num.102" />
        </div>
      </section>

      <div className="actionbar">
        <button
          type="button"
          className="btn btn-primary btn-block btn-lg"
          disabled={!agreed}
          onClick={() => { saveConsent(); onDone(); }}
        >
          <Bi k="onboard.start" />
        </button>
      </div>

      <section className="help-block danger-zone" aria-labelledby="del">
        <h2 id="del" className="section-title"><Alert size={22} /><Bi k="onboard.delete" /></h2>
        {!confirm ? (
          <button type="button" className="btn btn-stop-ghost btn-secondary btn-block" onClick={() => { setResult(null); setConfirm(true); }}>
            <Bi k="onboard.delete" />
          </button>
        ) : (
          <div className="confirm" role="alertdialog" aria-labelledby="del-q">
            <p id="del-q" className="confirm-q"><Bi k="onboard.delete_confirm" /></p>
            <button type="button" className="btn btn-stop btn-block" onClick={() => void del()}><Bi k="onboard.delete_yes" /></button>
            <button type="button" className="btn btn-secondary btn-block" onClick={() => setConfirm(false)}><Bi k="onboard.delete_no" /></button>
          </div>
        )}
        {result === 'done' && <p className="note" role="status"><Bi k="onboard.delete_done" /></p>}
        {result === 'local' && <p className="note" role="status"><Bi k="onboard.delete_done_local" /></p>}
        {result === 'failed' && <p className="note note-stop" role="alert"><Bi k="onboard.delete_failed" /></p>}
        <p className="muted onb-step"><Phone size={20} /><Bi k="onboard.skip_ok" /></p>
      </section>
      </div>
    </div>
  );
}

/** Route wrapper: "delete" asks the server (DELETE /me) and always clears this phone; if the server could not be reached it says so. */
export default function Onboarding() {
  return (
    <OnboardingScreen
      onDone={() => { location.hash = '#/volunteer'; }}
      onDeleteMyData={async () => {
        const server = await api.deleteMe();
        clearLocalData();
        return { server };
      }}
    />
  );
}
