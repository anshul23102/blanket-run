import { useEffect, useState } from 'react';
import { api, getMock, isDemo, setDemo } from '../api';
import { useI18n } from '../i18n';
import { Icon, Mark, type IconName } from '../icons';
import type { ColdNight } from '../types';
import { AlertBanner } from '../components/AlertBanner';
import { AppStatus } from '../components/AppStatus';
import { useFeeds } from '../lib/feeds';
import { Button, Cell, HelpLink, IconButton, LangButton, LinkButton, NightBanner, useTheme } from '../ui';

const ROLES: { role: string; href: string; icon: IconName }[] = [
  { role: 'coordinator', href: '#/board', icon: 'map' },
  { role: 'volunteer', href: '#/volunteer', icon: 'scooter' },
  { role: 'shelter', href: '#/shelter', icon: 'shelter' },
  { role: 'point', href: '#/point', icon: 'point' },
];
const SEEN = 'br-seen-home';

export default function Home() {
  const { lang, other, t, t2 } = useI18n();
  const [theme, toggleTheme] = useTheme('home', 'night');
  const [night, setNight] = useState<ColdNight | null>(null);
  const [nightFailed, setNightFailed] = useState(false);
  const feeds = useFeeds();
  // First visit: the demo leads. After that the four roles lead, because people come back to work.
  const [firstVisit] = useState(() => !localStorage.getItem(SEEN));
  useEffect(() => {
    api.night().then(setNight).catch(() => { setNight(null); setNightFailed(true); });
    localStorage.setItem(SEEN, '1');
  }, []);

  const startDemo = () => {
    setDemo(true);
    getMock().reset();
    location.hash = '#/board';
  };

  const demo = (
    <section className="start" aria-labelledby="start-h">
      <h2 id="start-h" lang={lang}>{t('home.step_title')}</h2>
      <ol className="start-steps">
        {[1, 2, 3].map((n) => (
          <li key={n}>
            <Cell size="md">{n}</Cell>
            <span lang={lang}>{t(`home.step${n}`)}</span>
          </li>
        ))}
      </ol>
      <Button variant="primary" size="lg" block icon="play" onClick={startDemo} labelKey="home.demo" />
      <p className="start-sub" lang={lang}>{t('home.demo_sub')}</p>
    </section>
  );

  const roles = (
    <section aria-labelledby="who">
      <h2 id="who" className="section-title" lang={lang}>{t('home.who')}</h2>
      <ul className="roles">
        {ROLES.map(({ role, href, icon }) => (
          <li key={role}>
            <a className="role" href={href}>
              <span className="role-icon"><Icon name={icon} size={30} /></span>
              <span className="role-text">
                <span className="role-title" lang={lang}>{t(`role.${role}`)}</span>
                <span className="role-name-en" lang={other}>{t2(`role.${role}`)}</span>
                <span className="role-sub" lang={lang}>{t(`role.${role}.sub`)}</span>
              </span>
              <Icon name="chevron_right" size={24} className="role-go" />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );

  return (
    <div className="home">
      <div className="home-bar">
        <div className="home-bar-tools">
          <LangButton />
          <IconButton icon={theme === 'night' ? 'sun' : 'moon'} label={theme === 'night' ? t('gen.theme_day') : t('gen.theme_night')} onClick={toggleTheme} />
          <HelpLink />
        </div>
      </div>

      <header className="home-hero">
        <Mark size={64} />
        <div className="home-name">
          <h1>
            <span lang={lang}>{t('home.title')}</span>
          </h1>
          <p className="home-tag" lang={lang}>{t('home.tagline')}</p>
        </div>
      </header>

      {!nightFailed && <NightBanner night={night} />}
      {feeds.alerts.length > 0 && <div className="home-alerts"><AlertBanner alerts={feeds.alerts} demo={feeds.demo} compact /></div>}

      <div className="home-grid">
        {firstVisit ? <>{demo}{roles}</> : <>{roles}{demo}</>}
      </div>

      <div className="home-links">
        <LinkButton variant="secondary" icon="printer" href="#/token" labelKey="home.token" />
        <LinkButton variant="secondary" icon="play" href="#/replay" labelKey="home.replay" />
      </div>

      <footer className="home-foot">
        <div><AppStatus /></div>
        <p><Icon name="lock" size={20} /><span lang={lang}>{t('home.privacy')}</span></p>
        {isDemo() && <p className="demo-line"><Icon name="info" size={20} /><span lang={lang}>{t('home.demo_note')}</span></p>}
      </footer>
    </div>
  );
}
