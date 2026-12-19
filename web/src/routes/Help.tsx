import { useState } from 'react';
import '../help.css';
import { AlertBanner, SmogNote } from '../components/AlertBanner';
import { DonatePanel } from '../components/DonatePanel';
import { EmergencySheet } from '../components/EmergencySheet';
import { FieldCards, RescueRoutes } from '../components/FieldCards';
import { GoonjList } from '../components/GoonjList';
import { SosBuilder } from '../components/SosBuilder';
import { Bi, useI18n } from '../i18n';
import { Phone } from '../icons';
import { useFeeds } from '../lib/feeds';
import { smogHint } from '../../../api/src/feeds/air-quality';
import type { NgoPaymentProfile } from '../lib/donate';
import { HypoCheck, NetStrip, TopBar, useTheme } from '../ui';

/** Clearly fake: the handle "@invalid" belongs to no UPI app, so a scan can never pay anyone. */
const DEMO_NGO: NgoPaymentProfile = { name: 'Demo Relief Trust', vpa: 'demo.relief@invalid', has80G: true, darpanId: 'DL/0000/0000000' };

function Block({ id, titleKey, children }: { id: string; titleKey: string; children: React.ReactNode }) {
  return (
    <section className="help-block" aria-labelledby={id}>
      <h2 id={id} className="section-title"><Bi k={titleKey} /></h2>
      {children}
    </section>
  );
}

/** #/help — everything that must work without thinking, offline: numbers, what to say, SOS text. */
export default function Help() {
  const { t } = useI18n();
  const [theme, toggleTheme] = useTheme('help', 'night');
  const [where, setWhere] = useState('');
  const feeds = useFeeds();
  const hint = feeds.air ? smogHint(feeds.air) : null;
  return (
    <div className="screen phone help">
      <TopBar titleKey="help.page_title" theme={theme} onTheme={toggleTheme} onBack={() => (history.length > 1 ? history.back() : (location.hash = '#/'))} />
      <NetStrip />
      <p className="help-rule" role="note"><Phone size={22} /><Bi k="help.not_call" /></p>

      <label className="picker help-where">
        <span className="picker-label"><Bi k="help.where_label" /></span>
        <input type="text" value={where} maxLength={200} onChange={(e) => setWhere(e.target.value)} placeholder={t('help.where_hint')} autoComplete="off" />
      </label>

      <Block id="h-sit" titleKey="help.situations">
        <EmergencySheet where={where} />
      </Block>

      <Block id="h-routes" titleKey="help.routes_title">
        <RescueRoutes />
      </Block>

      <FieldCards />

      <Block id="h-alerts" titleKey="alert.official">
        <AlertBanner alerts={feeds.alerts} demo={feeds.demo} />
        {hint && feeds.air && <SmogNote hint={hint} aqi={feeds.air.usAqi} time={feeds.air.time} />}
      </Block>

      <Block id="h-sos" titleKey="sos.builder">
        <SosBuilder landmark={where} />
      </Block>

      <Block id="h-hypo" titleKey="safety.hypo_check">
        <HypoCheck defaultOpen={false} />
      </Block>

      <Block id="h-goonj" titleKey="goonj.title">
        <GoonjList />
      </Block>

      <Block id="h-donate" titleKey="donate.title">
        <DonatePanel ngo={DEMO_NGO} demo />
      </Block>

      <p className="help-foot">
        <a className="btn btn-ghost btn-block" href="#/onboarding"><Bi k="help.volunteer_notice" /></a>
      </p>
    </div>
  );
}
