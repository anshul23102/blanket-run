import { HELPLINES } from '../../types';
import { useI18n } from '../../i18n';
import { Icon, Mark } from '../../icons';
import { NAV_ITEMS, SIDE_NAV, type NavId, type Role } from '../../paths';
import { RoleSwitch } from './RoleGate';
import { st } from './text';

export function navLabel(lang: 'hi' | 'en', id: NavId, short = false): string {
  const it = NAV_ITEMS[id];
  return st(lang, short && it.shortKey ? it.shortKey : it.labelKey);
}

/** Desktop side navigation (1024 px and up). Helpline rows and the role switch sit in the foot so they are on every page. */
export function SideNav({ role, active }: { role: Role; active?: NavId }) {
  const { lang, t } = useI18n();
  return (
    <nav className="sh-side" aria-label={st(lang, 'nav.main')}>
      <a className="sh-brand" href="#/" aria-label={st(lang, 'nav.home')}>
        <Mark size={36} />
        <span lang={lang}>{t('home.title')}</span>
      </a>
      <ul>
        {SIDE_NAV[role].map((id) => {
          const it = NAV_ITEMS[id];
          return (
            <li key={id}>
              <a className="sh-side-item" href={it.href} aria-current={active === id ? 'page' : undefined}>
                <Icon name={it.icon} size={24} />
                <span lang={lang}>{navLabel(lang, id)}</span>
              </a>
            </li>
          );
        })}
      </ul>
      <div className="sh-side-foot">
        <a className="sh-call sh-call-stop" href={`tel:${HELPLINES.emergency}`}>
          <Icon name="phone" size={22} />
          <span lang={lang}>{st(lang, 'side.call_112', { n: HELPLINES.emergency })}</span>
        </a>
        <a className="sh-call" href={`tel:${HELPLINES.dusib}`}>
          <Icon name="phone" size={22} />
          <span lang={lang}>{st(lang, 'side.call_dusib', { n: HELPLINES.dusib })}</span>
        </a>
        <RoleSwitch id="role-switch-side" />
      </div>
    </nav>
  );
}
