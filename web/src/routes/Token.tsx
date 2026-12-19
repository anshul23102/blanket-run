import { useEffect, useState } from 'react';
import { api, isDemo } from '../api';
import { SHELTERS, shelterByToken, tokenCode } from '../data';
import { Bi, useI18n } from '../i18n';
import { Icon } from '../icons';
import { ShelterPicker } from '../components/ShelterPicker';
import { HELPLINES } from '../types';
import { TokenCardA6, TokenPosterA4 } from '../print/TokenCard';
import Shelter from './Shelter';
import { TopBar, useTheme } from '../ui';

const located = SHELTERS.slice().sort((a, b) => a.name.localeCompare(b.name));

function tokenUrl(code: string) {
  return `${location.origin}${location.pathname}#/t/${code}`;
}

export default function Token() {
  const { t } = useI18n();
  const [theme, toggleTheme] = useTheme('token', 'night');
  const [shelterId, setShelterId] = useState(() => localStorage.getItem('br-my-shelter') ?? 'S002');
  const [format, setFormat] = useState<'a6' | 'a4'>('a6');
  const s = SHELTERS.find((x) => x.id === shelterId) ?? SHELTERS[0]!;
  // With a server, the card carries the server's keyed 6-character code (GET /tokens, coordinators).
  // The demo, with no server, keeps its local short code.
  const [codes, setCodes] = useState<Record<string, string> | null>(null);
  const [codeError, setCodeError] = useState(false);
  useEffect(() => {
    if (isDemo()) return;
    api.tokens().then((list) => setCodes(Object.fromEntries(list.map((t) => [t.shelterId, t.code])))).catch(() => setCodeError(true));
  }, []);
  const live = !isDemo();
  const code = live ? (codes?.[s.id] ?? '') : tokenCode(s.id);

  useEffect(() => {
    document.documentElement.dataset.print = format;
    return () => void delete document.documentElement.dataset.print;
  }, [format]);

  return (
    <div className="screen token">
      <div className="no-print">
        <TopBar titleKey="token.title" theme={theme} onTheme={toggleTheme} />
        <p className="lede pad"><Bi k="token.sub" /></p>
        <div className="token-controls pad">
          <ShelterPicker options={located} value={shelterId} onChange={setShelterId} />
          <div className="seg" role="group" aria-label={t('ui.format')}>
            <button type="button" className={format === 'a6' ? 'on' : ''} aria-pressed={format === 'a6'} onClick={() => setFormat('a6')}><Bi k="token.card_a6" /></button>
            <button type="button" className={format === 'a4' ? 'on' : ''} aria-pressed={format === 'a4'} onClick={() => setFormat('a4')}><Bi k="token.poster_a4" /></button>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => window.print()}><Icon name="printer" size={24} /><Bi k="gen.print" /></button>
        </div>
      </div>
      {live && !code && (
        <p className="lede pad no-print" role={codeError ? 'alert' : undefined}>
          {codeError
            ? <><span lang="hi">कोड नहीं मिले। कोऑर्डिनेटर खाते से साइन इन करें।</span> · <span lang="en">Could not load codes. Sign in with a coordinator account.</span></>
            : <Bi k="gen.loading" />}
        </p>
      )}
      <div className={`print-area print-${format}`} hidden={live && !code}>
        {format === 'a6'
          ? <TokenCardA6 code={code} shelterName={s.name} url={tokenUrl(code)} />
          : <TokenPosterA4 code={code} shelterName={s.name} url={tokenUrl(code)} />}
      </div>
    </div>
  );
}

/** Landing page for a scanned card or a spoken code: "request for someone else" for that shelter. */
export function TokenLanding({ code }: { code: string }) {
  const { t } = useI18n();
  const [shelterId, setShelterId] = useState<string | null | undefined>(() => shelterByToken(code)?.id);
  useEffect(() => {
    if (shelterId) return;
    api.token(code).then((r) => setShelterId(r.shelterId)).catch(() => setShelterId(null));
  }, [code, shelterId]);
  if (shelterId === undefined) return <p className="pad">{t('gen.loading')}</p>;
  if (shelterId === null) {
    return (
      <div className="screen phone pad">
        <TopBar titleKey="token.title" />
        <div className="state" role="alert">
          <span className="state-icon"><Icon name="search" size={32} /></span>
          <p className="state-title"><Bi k="token.unknown" /></p>
          <p className="state-body"><Bi k="token.unknown_next" /></p>
          <code className="token-code-small">{code}</code>
          <div className="state-calls">
            <a className="btn btn-go btn-lg" href={`tel:${HELPLINES.dusib}`}><Icon name="phone" size={24} /><Bi k="token.unknown_call" /></a>
            <a className="btn btn-secondary" href="#/help"><Icon name="help" size={24} /><Bi k="help.page_title" /></a>
          </div>
        </div>
      </div>
    );
  }
  return <Shelter someoneElse presetShelter={shelterId} />;
}
