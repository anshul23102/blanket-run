import { Icon } from '../../icons';
import { useI18n } from '../../i18n';
import { dt } from './model';

/** "Simulated": on every section that shows demo-mode figures. Icon plus word, never colour alone. */
export function SimTag() {
  const { lang } = useI18n();
  return <span className="dash-sim" lang={lang}><Icon name="info" size={16} />{dt(lang, 'dash.sim_tag')}</span>;
}

/** "Official": on figures that come from the saved DUSIB report and are real. */
export function RealTag() {
  const { lang } = useI18n();
  return <span className="dash-real" lang={lang}><Icon name="check_circle" size={16} />{dt(lang, 'dash.real_tag')}</span>;
}
