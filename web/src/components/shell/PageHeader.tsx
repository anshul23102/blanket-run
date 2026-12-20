import { useI18n } from '../../i18n';
import { Icon, Mark } from '../../icons';
import { AlertCentre } from '../AlertCentre';
import { DemoBadge, stripGlyph } from '../../ui';
import { LangSwitch } from './LangSwitch';
import { st } from './text';

/**
 * Tools row under the Night Strip: home, language switch (with "both"), help, day/night and the alert bell.
 * On a phone the language switch takes its own full-width row so every target stays 48 px.
 */
export function PageHeader({ theme, onTheme, showHome = true }: { theme: 'night' | 'day'; onTheme: () => void; showHome?: boolean }) {
  const { lang, t } = useI18n();
  return (
    <div className="sh-tools">
      <div className="sh-tools-row">
        {showHome && (
          <a className="sh-home" href="#/" aria-label={st(lang, 'nav.home')}>
            <Mark size={32} />
          </a>
        )}
        <DemoBadge />
        <span className="sh-gap" />
        <a className="sh-btn" href="#/help" aria-label={stripGlyph(t('help.button'))}>
          <Icon name="help" size={24} />
        </a>
        <button type="button" className="sh-btn" onClick={onTheme} aria-label={theme === 'night' ? t('gen.theme_day') : t('gen.theme_night')}>
          <Icon name={theme === 'night' ? 'sun' : 'moon'} size={24} />
        </button>
        <AlertCentre />
      </div>
      <LangSwitch />
    </div>
  );
}
