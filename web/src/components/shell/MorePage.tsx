import { useI18n } from '../../i18n';
import { Icon } from '../../icons';
import { MORE_LIST, NAV_ITEMS } from '../../paths';
import { RoleSwitch } from './RoleGate';
import { navLabel } from './SideNav';
import { st } from './text';

/** Phone "More" page: every page that is not in the bottom navigation, plus role, Start page and install status. */
export default function MorePage() {
  const { lang } = useI18n();
  return (
    <div className="sh-page sh-more">
      <h1 lang={lang}>{st(lang, 'more.title')}</h1>
      <h2 lang={lang}>{st(lang, 'more.pages')}</h2>
      <ul className="sh-rows">
        {MORE_LIST.map((id) => (
          <li key={id}>
            <a href={NAV_ITEMS[id].href}>
              <Icon name={NAV_ITEMS[id].icon} size={24} />
              <span lang={lang}>{navLabel(lang, id)}</span>
              <Icon name="chevron_right" size={22} className="sh-go" />
            </a>
          </li>
        ))}
      </ul>
      <h2 lang={lang}>{st(lang, 'more.settings')}</h2>
      <RoleSwitch id="role-switch-more" />
      <p className="sh-hint" lang={lang}>{st(lang, 'role.switch_hint')}</p>
      <ul className="sh-rows">
        <li>
          <a href="#/">
            <Icon name="flag" size={24} />
            <span lang={lang}><b>{st(lang, 'more.start')}</b><small>{st(lang, 'more.start_sub')}</small></span>
            <Icon name="chevron_right" size={22} className="sh-go" />
          </a>
        </li>
      </ul>
    </div>
  );
}
