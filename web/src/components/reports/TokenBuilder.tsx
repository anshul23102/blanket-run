import { useEffect, useState } from 'react';
import { api, isDemo } from '../../api';
import { SHELTERS, tokenCode } from '../../data';
import { Bi, useI18n } from '../../i18n';
import { Icon } from '../../icons';
import { TokenCardA6, TokenPosterA4 } from '../../print/TokenCard';
import { ShelterPicker } from '../ShelterPicker';
import { Button, FilterTabs } from '../ds';
import { Fit, usePageStyle } from './Fit';
import { Rx } from './Rx';

const located = SHELTERS.slice().sort((a, b) => a.name.localeCompare(b.name));

const tokenUrl = (code: string) => `${location.origin}${location.pathname}#/t/${code}`;

/**
 * The token card builder: pick a shelter, pick A6 card or A4 poster, print. Used on #/reports/print/token and on the
 * old #/token page. With a server the card carries that server's keyed 6-character code (coordinators only); the demo,
 * with no server, keeps its local short code.
 */
export function TokenBuilder() {
  const { t } = useI18n();
  const [shelterId, setShelterId] = useState(() => localStorage.getItem('br-my-shelter') ?? 'S002');
  const [format, setFormat] = useState<'a6' | 'a4'>('a6');
  const s = SHELTERS.find((x) => x.id === shelterId) ?? SHELTERS[0]!;
  const [codes, setCodes] = useState<Record<string, string> | null>(null);
  const [codeError, setCodeError] = useState(false);
  const live = !isDemo();
  useEffect(() => {
    if (!live) return;
    api.tokens().then((list) => setCodes(Object.fromEntries(list.map((x) => [x.shelterId, x.code])))).catch(() => setCodeError(true));
  }, [live]);
  const code = live ? (codes?.[s.id] ?? '') : tokenCode(s.id);
  usePageStyle(format === 'a6' ? 'size: 105mm 148mm; margin: 0' : 'size: 210mm 297mm; margin: 0');
  useEffect(() => {
    document.documentElement.dataset.print = format;
    return () => void delete document.documentElement.dataset.print;
  }, [format]);

  return (
    <>
      <div className="rp-controls no-print">
        <ShelterPicker options={located} value={shelterId} onChange={setShelterId} labelKey="token.for" />
        <FilterTabs
          label={t('ui.format')}
          value={format}
          onChange={setFormat}
          items={[{ id: 'a6', label: <Bi k="token.card_a6" inline /> }, { id: 'a4', label: <Bi k="token.poster_a4" inline /> }]}
        />
        <p className="rp-fine"><Rx k="rp.token_note" /></p>
        <Button variant="primary" size="lg" icon="printer" onClick={() => window.print()} disabled={live && !code}><Rx k="rp.print" inline /></Button>
        <p className="rp-fine"><Icon name="info" size={18} /> <Rx k="rp.print_tip" inline /></p>
      </div>
      {live && !code && (
        <p className="rp-empty no-print" role={codeError ? 'alert' : 'status'}><Rx k={codeError ? 'rp.codes_error' : 'rp.loading'} /></p>
      )}
      <div className="rp-preview" hidden={live && !code}>
        <p className="rp-fine no-print"><Rx k="rp.preview" inline /></p>
        <Fit widthMm={format === 'a6' ? 105 : 210}>
          <div className={`print-area print-${format}`}>
            {format === 'a6'
              ? <TokenCardA6 code={code} shelterName={s.name} url={tokenUrl(code)} />
              : <TokenPosterA4 code={code} shelterName={s.name} url={tokenUrl(code)} />}
          </div>
        </Fit>
      </div>
    </>
  );
}
