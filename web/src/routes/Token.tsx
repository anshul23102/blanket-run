import { useEffect, useState } from 'react';
import { api } from '../api';
import { shelterByToken } from '../data';
import { Bi, useI18n } from '../i18n';
import { Icon } from '../icons';
import { HELPLINES } from '../types';
import { TokenBuilder } from '../components/reports/TokenBuilder';
import { Rx } from '../components/reports/Rx';
import { LinkButton } from '../components/ds';
import '../print.css';
import '../reports.css';
import Shelter from './Shelter';
import { TopBar, useTheme } from '../ui';

/** #/token: the old address of the token card builder, kept as a deep link. The same builder lives at #/reports/print/token. */
export default function Token() {
  const [theme, toggleTheme] = useTheme('token', 'night');
  return (
    <div className="screen token rp-bare">
      <TopBar titleKey="token.title" theme={theme} onTheme={toggleTheme} onBack={() => (location.hash = '#/reports/print/token')} />
      <div className="rp-bare-body">
        <p className="rp-lede no-print"><Bi k="token.sub" /></p>
        <TokenBuilder />
        <p className="no-print"><a className="rp-link" href="#/reports/print/token"><Rx k="rp.open_page" inline /></a></p>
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
      <div className="screen phone rp-bare">
        <TopBar titleKey="token.title" />
        <div className="rp-bare-body">
          <div className="rp-unknown-code" role="alert">
            <Icon name="search" size={32} />
            <h1 className="rp-h1"><Bi k="token.unknown" /></h1>
            <p><Bi k="token.unknown_next" /></p>
            <code className="token-code-small">{code}</code>
            <LinkButton variant="go" size="lg" block icon="phone" href={`tel:${HELPLINES.dusib}`} labelKey="token.unknown_call" />
            <LinkButton variant="secondary" block icon="help" href="#/help" labelKey="help.page_title" />
          </div>
        </div>
      </div>
    );
  }
  return <Shelter someoneElse presetShelter={shelterId} />;
}
