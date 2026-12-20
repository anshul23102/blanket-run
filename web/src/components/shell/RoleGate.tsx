import { useSyncExternalStore, type ReactNode } from 'react';
import { useI18n } from '../../i18n';
import { ROLES, ROLE_HOME, type Role } from '../../paths';
import { st } from './text';

const KEY = 'br-role';
const EVT = 'br-role-change';

function read(): Role | null {
  try {
    const v = localStorage.getItem(KEY);
    return ROLES.includes(v as Role) ? (v as Role) : null;
  } catch { return null; }
}
export function setRole(r: Role): void {
  try { localStorage.setItem(KEY, r); } catch { /* private mode: lasts for this visit only */ }
  window.dispatchEvent(new Event(EVT));
}
function subscribe(f: () => void) {
  window.addEventListener(EVT, f);
  window.addEventListener('storage', f);
  return () => { window.removeEventListener(EVT, f); window.removeEventListener('storage', f); };
}
/** The remembered role, or null before anyone has chosen. Null is treated as coordinator for navigation, and never hides a page. */
export function useRole(): [Role | null, (r: Role) => void] {
  const role = useSyncExternalStore(subscribe, read, () => null);
  return [role, setRole];
}

/**
 * Role gate. It decides which navigation a role sees; it NEVER blocks a page, because help, directory and
 * the helplines must stay one tap away for everyone and a wrong role on a shared phone must not lock anyone out.
 * It also tags the frame with the role (`data-role`) so a page agent can style by role if it needs to.
 */
export function RoleGate({ children }: { children: (role: Role) => ReactNode }) {
  const [role] = useRole();
  const effective: Role = role ?? 'coordinator';
  return <div className="sh-rolegate" data-role={effective}>{children(effective)}</div>;
}

/** A native select: works with a screen reader, a hardware keyboard and a cheap phone. Choosing a role opens that role's home page. */
export function RoleSwitch({ id = 'role-switch' }: { id?: string }) {
  const { lang, t } = useI18n();
  const [role, set] = useRole();
  return (
    <div className="sh-field">
      <label htmlFor={id} lang={lang}>{st(lang, 'role.label')}</label>
      <select
        id={id}
        value={role ?? ''}
        lang={lang}
        onChange={(e) => {
          const r = e.target.value as Role;
          if (!ROLES.includes(r)) return;
          set(r);
          location.hash = ROLE_HOME[r];
        }}
      >
        {role === null && <option value="" disabled>{t('home.who')}</option>}
        {ROLES.map((r) => <option key={r} value={r}>{t(`role.${r}`)}</option>)}
      </select>
    </div>
  );
}
