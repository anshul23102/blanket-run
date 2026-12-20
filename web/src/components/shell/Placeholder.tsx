import { useI18n } from '../../i18n';
import { Icon } from '../../icons';
import { NAV_ITEMS, type NavId } from '../../paths';
import { st } from './text';

/** Temporary page for a screen that another agent is still building: a heading, one sentence, a link back. */
export function Placeholder({ id }: { id: NavId }) {
  const { lang } = useI18n();
  return (
    <div className="sh-page sh-placeholder">
      <h1 lang={lang}>{st(lang, NAV_ITEMS[id].labelKey)}</h1>
      <p lang={lang}>{st(lang, 'ph.body')}</p>
      <a className="sh-link" href="#/dashboard" lang={lang}>
        <Icon name="arrow" size={22} />
        {st(lang, 'ph.back')}
      </a>
    </div>
  );
}
