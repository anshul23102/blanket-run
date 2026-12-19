import { useEffect, useState } from 'react';
import { api, getMock, isDemo, setDemo } from '../api';
import { Bi, useI18n } from '../i18n';
import { Arrow, Cluster, Mark, Phone, Play, Point, Printer, Scooter, Shelter } from '../icons';
import type { ColdNight } from '../types';
import { AlertBanner } from '../components/AlertBanner';
import { useFeeds } from '../lib/feeds';
import { NightBanner, useTheme } from '../ui';

const ROLES = [
  { role: 'coordinator', href: '#/board', Icon: Cluster },
  { role: 'volunteer', href: '#/volunteer', Icon: Scooter },
  { role: 'shelter', href: '#/shelter', Icon: Shelter },
  { role: 'point', href: '#/point', Icon: Point },
] as const;

export default function Home() {
  const { lang, setLang, t } = useI18n();
  const [theme] = useTheme('home', 'night');
  const [night, setNight] = useState<ColdNight | null>(null);
  const feeds = useFeeds();
  useEffect(() => {
    api.night().then(setNight).catch(() => setNight(null));
  }, []);

  const startDemo = () => {
    setDemo(true);
    getMock().reset();
    location.hash = '#/board';
  };

  return (
    <div className="home" data-theme={theme}>
      <header className="home-head">
        <Mark size={44} />
        <div className="home-name">
          <h1><Bi k="home.title" /></h1>
          <p className="home-tag"><Bi k="home.tagline" /></p>
        </div>
        <a className="help-btn" href="#/help"><Phone size={20} /><span lang={lang}>{t('help.button').replace('📞', '').trim()}</span></a>
        <button type="button" className="pill pill-lg" onClick={() => setLang(lang === 'hi' ? 'en' : 'hi')} lang={lang === 'hi' ? 'en' : 'hi'}>
          {lang === 'hi' ? 'English' : 'हिंदी'}
        </button>
      </header>

      <NightBanner night={night} />
      {feeds.alerts.length > 0 && <div className="home-alerts"><AlertBanner alerts={feeds.alerts} demo={feeds.demo} compact /></div>}

      <section className="home-roles" aria-labelledby="who">
        <h2 id="who" className="section-title"><Bi k="home.who" /></h2>
        <ul className="roles">
          {ROLES.map(({ role, href, Icon }) => (
            <li key={role}>
              <a className="role" href={href}>
                <span className="role-icon"><Icon size={30} /></span>
                <span className="role-text">
                  <Bi k={`role.${role}`} />
                  <span className="role-sub" lang={lang}>{t(`role.${role}.sub`)}</span>
                </span>
                <Arrow size={24} className="role-go" />
              </a>
            </li>
          ))}
        </ul>
      </section>

      <div className="home-actions">
        <button type="button" className="btn btn-primary btn-block" onClick={startDemo}>
          <Play size={22} />
          <Bi k="home.demo" />
          <span className="btn-note" lang={lang}>{t('home.demo_sub')}</span>
        </button>
        <div className="home-links">
          <a className="btn btn-ghost" href="#/token"><Printer size={22} /><Bi k="home.token" /></a>
          <a className="btn btn-ghost" href="#/replay"><Play size={22} /><Bi k="home.replay" /></a>
        </div>
      </div>

      <footer className="home-foot">
        <p><Bi k="home.privacy" /></p>
        {isDemo() && <p className="demo-line"><span lang="hi">डेमो डेटा</span> · <span lang="en">Demo data: shelters are real DUSIB records; needs, stock and clusters are simulated.</span></p>}
      </footer>
    </div>
  );
}
