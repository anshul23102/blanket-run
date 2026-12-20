import { isDemo } from '../../api';
import { useI18n } from '../../i18n';
import { Icon } from '../../icons';
import { ageMinutes, agoWords, aqiWords, skyWords, STALE_MIN, type ConditionsReply } from '../../lib/conditions';
import { useNow } from '../../ui';
import { useShowBoth } from './ctx';
import { st } from './text';
import { useConditions } from './useConditions';

/** The pure view, so it can be tested: reading in, words out. Nothing to show gives null. */
export function LiveConditionsView({ c, demo, now, lang, other, both }: { c: ConditionsReply | null; demo: boolean; now: number; lang: 'hi' | 'en'; other: 'hi' | 'en'; both: boolean }) {
  const w = c?.weather;
  if (!w) return null;
  const min = ageMinutes(w.fetchedAt, now);
  const stale = !demo && (min === null || min > STALE_MIN);
  const sky = skyWords(w.code);
  const line = (l: 'hi' | 'en') => {
    const parts = [`${st(l, 'live.now')} ${w.tempC}°C`];
    if (w.feelsLikeC !== null) parts.push(`${st(l, 'live.feels')} ${w.feelsLikeC}°C`);
    if (sky) parts.push(sky[l]);
    if (w.humidityPct !== null) parts.push(`${st(l, 'live.humidity')} ${w.humidityPct}%`);
    if (w.windKmh !== null) parts.push(`${st(l, 'live.wind')} ${w.windKmh} km/h`);
    if (c?.air) parts.push(`AQI ${c.air.aqi} (${aqiWords(c.air.aqi)[l]})`);
    return parts.join(' · ');
  };
  const src = (l: 'hi' | 'en') => {
    if (demo) return st(l, 'live.demo');
    const age = min === null ? '' : ` · ${agoWords(min)[l]}`;
    return `${st(l, 'live.src')}${age}${stale ? ` · ${st(l, 'live.old')}` : ''}`;
  };
  return (
    <section className="live-cond" data-stale={stale ? 'true' : 'false'} data-simulated={demo ? 'true' : 'false'} aria-label={st(lang, 'live.label')}>
      <Icon name="thermo" size={20} className="live-cond-ic" />
      <div className="live-cond-words">
        <p className="live-cond-line" lang={lang}>{line(lang)}</p>
        {both && <p className="live-cond-line" lang={other}>{line(other)}</p>}
        <p className="live-cond-src" lang={lang}>{src(lang)}{both ? ` / ${src(other)}` : ''}</p>
      </div>
    </section>
  );
}

/** Live Delhi conditions under the Night Strip and on the map: right-now temperature, feels-like, sky, humidity, wind and air quality. */
export function LiveConditions() {
  const { lang, other } = useI18n();
  const both = useShowBoth();
  const now = useNow(60_000);
  const c = useConditions();
  return <LiveConditionsView c={c} demo={isDemo()} now={now} lang={lang} other={other} both={both} />;
}
