import { isDemo, loadMock, setDemo } from '../api';
import { useI18n } from '../i18n';
import { Icon, Mark } from '../icons';
import { AppStatus } from '../components/AppStatus';
import { PageHeader } from '../components/shell/PageHeader';
import { NightStrip } from '../components/shell/NightStrip';
import { LiveConditions } from '../components/shell/LiveConditions';
import { setRole, useRole } from '../components/shell/RoleGate';
import { useNight } from '../components/shell/useNight';
import { useShowBoth } from '../components/shell/ctx';
import { ROLES, ROLE_HOME, ROLE_ICON, type Role } from '../paths';
import { Button, useTheme } from '../ui';

/** Start page: one primary action (the demo), four role choices as ruled rows, one privacy line. */
export default function Home() {
  const { lang, other, t, t2 } = useI18n();
  const both = useShowBoth();
  const [theme, toggleTheme] = useTheme('home', 'night');
  const { night, failed } = useNight();
  const [saved] = useRole();

  const startDemo = () => {
    setDemo(true);
    // The demo backend loads on demand; reset it, then go. A failed chunk load leaves the person on Start to tap again.
    loadMock().then((m) => {
      m.reset();
      if (!saved) setRole('coordinator');
      location.hash = '#/dashboard';
    }).catch(() => setDemo(false));
  };
  const choose = (r: Role) => setRole(r);

  return (
    <div className="start-page">
      <NightStrip night={night} failed={failed} />
      <LiveConditions />
      <PageHeader theme={theme} onTheme={toggleTheme} showHome={false} />

      <div className="start-body">
        <header className="start-hero">
          <Mark size={56} />
          <div>
            <h1 lang={lang}>{t('home.title')}</h1>
            <p className="start-tag" lang={lang}>{t('home.tagline')}</p>
          </div>
        </header>

        <section className="start-act">
          <Button variant="primary" size="lg" block icon="play" onClick={startDemo} labelKey="home.demo" />
          <p className="start-sub" lang={lang}>{t('home.demo_sub')}</p>
        </section>

        <section aria-labelledby="who" className="start-roles-wrap">
          <h2 id="who" lang={lang}>{t('home.who')}</h2>
          <ul className="start-roles">
            {ROLES.map((role) => (
              <li key={role}>
                <a className="start-role" href={ROLE_HOME[role]} onClick={() => choose(role)} aria-current={saved === role ? 'true' : undefined}>
                  <Icon name={ROLE_ICON[role]} size={28} />
                  <span className="start-role-text">
                    <span className="start-role-name" lang={lang}>{t(`role.${role}`)}</span>
                    {both && <span className="start-role-name2" lang={other}>{t2(`role.${role}`)}</span>}
                    <span className="start-role-sub" lang={lang}>{t(`role.${role}.sub`)}</span>
                  </span>
                  <Icon name="chevron_right" size={22} className="start-go" />
                </a>
              </li>
            ))}
          </ul>
        </section>

        <p className="start-privacy"><Icon name="lock" size={20} /><span lang={lang}>{t('home.privacy')}</span></p>

        <footer className="start-foot">
          <AppStatus />
          <span className="start-foot-links" lang={lang}>
            <a href="#/token">{t('home.token')}</a>
            <a href="#/replay">{t('home.replay')}</a>
          </span>
          {isDemo() && <p className="start-demo-line"><Icon name="info" size={18} /><span lang={lang}>{t('home.demo_note')}</span></p>}
        </footer>
      </div>
    </div>
  );
}
