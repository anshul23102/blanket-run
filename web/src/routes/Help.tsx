import { useId, useState, type ReactNode } from 'react';
import type { RouteProps } from '../App';
import '../components/helpStyles';
import { DonatePanel } from '../components/DonatePanel';
import { CallRow, LinkButton } from '../components/ds';
import { EmergencySheet, EscalationSection } from '../components/EmergencySheet';
import { FieldCards, RescueRoutes } from '../components/FieldCards';
import { NearbyHelp } from '../components/NearbyHelp';
import { SosBuilder } from '../components/SosBuilder';
import { Bi, useI18n } from '../i18n';
import { Icon } from '../icons';
import type { NgoPaymentProfile } from '../lib/donate';
import { HELPLINES } from '../types';
import { FireWarning, HypoCheck } from '../ui';

/** Clearly fake: the handle "@invalid" belongs to no UPI app, so a scan can never pay anyone. */
const DEMO_NGO: NgoPaymentProfile = { name: 'Demo Relief Trust', vpa: 'demo.relief@invalid', has80G: true, darpanId: 'DL/0000/0000000' };

type SectionId = 'say' | 'rescue' | 'sos' | 'cards' | 'donate';
const SECTION_IDS: SectionId[] = ['say', 'rescue', 'sos', 'cards', 'donate'];

/** A heading that opens and closes its panel. The parent keeps one open at a time. */
function AccItem({ id, titleKey, open, onToggle, children }: { id: string; titleKey: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <div className="hp-acc-item" id={`hp-${id}`}>
      <h2 className="hp-acc-head">
        <button type="button" id={`hp-${id}-btn`} className="hp-acc-btn" aria-expanded={open} aria-controls={`hp-${id}-panel`} onClick={onToggle}>
          <Bi k={titleKey} dual={false} inline />
          <Icon name="chevron_down" size={24} className="hp-acc-caret" />
        </button>
      </h2>
      <div id={`hp-${id}-panel`} className="hp-acc-panel" hidden={!open} role="region" aria-labelledby={`hp-${id}-btn`}>
        {open && children}
      </div>
    </div>
  );
}

/**
 * #/help: a short, safety-first page. Call first (112, 14461), the fire and cold pair, then five sections of which one is
 * open at a time: what to say on the phone, ID refused or rescue, the SOS builder, field cards, donate. The long lists of
 * organisations and helplines live at #/directory; the nearby hospital, police and shelter lookup sits above it. `#/help/sos` opens that section.
 * Role, language and theme controls are in the shell.
 */
export default function Help({ rest }: RouteProps) {
  const { t, lang } = useI18n();
  const first = rest[0] as SectionId | undefined;
  const [openId, setOpenId] = useState<SectionId | null>(first && SECTION_IDS.includes(first) ? first : null);
  const [where, setWhere] = useState('');
  const whereId = useId();
  const toggle = (id: SectionId) => setOpenId((cur) => (cur === id ? null : id));

  return (
    <div className="sh-page hp">
      <h1 lang={lang}><Bi k="help.page_title" dual={false} inline /></h1>
      <p className="hp-lede"><Bi k="help.page_lead" dual={false} /></p>

      <section aria-labelledby="hp-call-h">
        <h2 id="hp-call-h"><Bi k="help.quick_title" dual={false} inline /></h2>
        <div className="hp-call">
          <CallRow number={HELPLINES.emergency} tone="stop" />
          <CallRow number={HELPLINES.dusib} tone="go" />
        </div>
        <p className="hp-rule"><Bi k="help.not_call" /></p>
        <div className="hp-where">
          <label className="picker-label" htmlFor={whereId}><Bi k="help.where_label" dual={false} /></label>
          <input id={whereId} type="text" value={where} maxLength={200} onChange={(e) => setWhere(e.target.value)} placeholder={t('help.where_hint')} autoComplete="off" />
        </div>
      </section>

      <section className="hp-sec" aria-labelledby="hp-pair-h">
        <h2 id="hp-pair-h"><Bi k="help.pair_title" dual={false} inline /></h2>
        <div className="hp-pair">
          <FireWarning />
          <HypoCheck defaultOpen={false} />
        </div>
      </section>

      <div className="hp-acc" role="group" aria-label={t('help.acc_hint')}>
        <AccItem id="say" titleKey="help.acc_say" open={openId === 'say'} onToggle={() => toggle('say')}>
          <EmergencySheet where={where} escalation={false} scriptsOpen />
        </AccItem>
        <AccItem id="rescue" titleKey="help.acc_rescue" open={openId === 'rescue'} onToggle={() => toggle('rescue')}>
          <EscalationSection where={where} />
          <RescueRoutes />
        </AccItem>
        <AccItem id="sos" titleKey="help.acc_sos" open={openId === 'sos'} onToggle={() => toggle('sos')}>
          <SosBuilder landmark={where} />
        </AccItem>
        <AccItem id="cards" titleKey="help.acc_cards" open={openId === 'cards'} onToggle={() => toggle('cards')}>
          <FieldCards fire={false} heading={false} />
        </AccItem>
        <AccItem id="donate" titleKey="help.acc_donate" open={openId === 'donate'} onToggle={() => toggle('donate')}>
          <DonatePanel ngo={DEMO_NGO} demo />
        </AccItem>
      </div>

      <div className="hp-near"><NearbyHelp /></div>

      <section className="hp-more" aria-labelledby="hp-more-h">
        <h2 id="hp-more-h"><Bi k="help.dir_title" dual={false} inline /></h2>
        <p><Bi k="help.dir_body" dual={false} /></p>
        <LinkButton variant="secondary" size="lg" icon="phone" href="#/directory" labelKey="help.dir_go" />
        <LinkButton variant="quiet" href="#/onboarding"><Bi k="help.volunteer_notice" /></LinkButton>
      </section>
    </div>
  );
}
