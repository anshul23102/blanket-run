import { isDemo } from '../../api';
import { useI18n } from '../../i18n';
import { Icon } from '../../icons';
import { temperatureCaption, temperatureReading } from '../../lib/temperature';
import type { ColdNight } from '../../types';
import { useNow } from '../../ui';
import { useShowBoth } from './ctx';
import { st } from './text';

export const LEVEL_NUM: Record<ColdNight['level'], 0 | 1 | 2 | 3> = { normal: 0, cold: 1, cold_wave: 2, severe_cold_wave: 3 };

/**
 * The Night Strip: tonight's IMD colour, the level in words, a 0 to 3 gauge and the temperature with where it came from.
 * One language by default (the active one); both when "Show both languages" is on. Colour never carries the level alone.
 */
export function NightStrip({ night, failed, past }: { night: ColdNight | null; failed?: boolean; past?: boolean }) {
  const { lang, other, t, t2 } = useI18n();
  const both = useShowBoth();
  const now = useNow(60_000);
  if (failed && !night) return null;
  if (!night) return <div className="night-strip night-strip-loading" data-level="0" aria-busy="true"><span className="sr-only">{st(lang, 'strip.loading')}</span></div>;
  const n = LEVEL_NUM[night.level];
  const reading = temperatureReading(night, { demo: isDemo(), past });
  const cap = temperatureCaption(reading, now);
  const banner = (l: 'hi' | 'en') => (l === lang ? t : t2)(past ? 'night.banner_past' : 'night.banner', { level: (l === lang ? t : t2)(`night.${night.level}`) });
  return (
    <div className="night-strip" data-level={n} data-simulated={reading.simulated ? 'true' : 'false'}>
      <div className="night-strip-in">
        <Icon name="thermo" size={24} className="night-strip-ic" />
        <div className="night-strip-words">
          <p className="night-strip-level" lang={lang}>{banner(lang)}</p>
          {both && <p className="night-strip-level2" lang={other}>{banner(other)}</p>}
          <p className="night-strip-sub" lang={lang}>
            {st(lang, 'strip.level', { n })}
            {night.wet ? ` · ${t('night.wet')}` : ''}
          </p>
        </div>
        <span className="night-strip-gauge" role="img" aria-label={st(lang, 'strip.level', { n })}>
          {[1, 2, 3].map((i) => <i key={i} className={i <= n ? 'on' : ''} />)}
        </span>
        <div className="night-strip-temp">
          <span className="night-strip-num" aria-label={`${reading.value}°C`}>{reading.value}°C</span>
          <span className="night-strip-src" lang={lang}>{cap[lang]}</span>
          {both && <span className="night-strip-src" lang={other}>{cap[other]}</span>}
        </div>
      </div>
    </div>
  );
}
