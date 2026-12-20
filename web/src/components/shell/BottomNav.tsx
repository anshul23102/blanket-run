import { useI18n } from '../../i18n';
import { Icon } from '../../icons';
import { BOTTOM_NAV, NAV_ITEMS, type NavId, type Role } from '../../paths';
import { navLabel } from './SideNav';
import { st } from './text';

/** Phone navigation: five items at most, 64 px high, above the safe area. */
export function BottomNav({ role, active }: { role: Role; active?: NavId }) {
  const { lang } = useI18n();
  const ids = BOTTOM_NAV[role];
  return (
    <nav className="sh-bottom" aria-label={st(lang, 'nav.bottom')} style={{ ['--n' as string]: ids.length }}>
      {ids.map((id) => {
        const it = NAV_ITEMS[id];
        return (
          <a key={id} href={it.href} aria-current={active === id ? 'page' : undefined}>
            <Icon name={it.icon} size={24} />
            <span lang={lang}>{navLabel(lang, id, true)}</span>
          </a>
        );
      })}
    </nav>
  );
}
