import type { Shelter } from '../../types';
import { StatusTag, LedgerRow, Num } from '../ds';
import { useI18n } from '../../i18n';
import { headCount, kindOf, legacyOf, pressureOf, PRESSURE_TONE, purposeOf } from './model';
import { dt, num } from './text';

/** One shelter as a ruled row: name (English, as DUSIB writes it), district, kind, beds, last head count and one status word. */
export function ShelterRow({ s, showDistrict = true }: { s: Shelter; showDistrict?: boolean }) {
  const { lang } = useI18n();
  const t = (k: string, v?: Record<string, string | number>) => dt(lang, k, v);
  const c = headCount(s.id);
  const pr = pressureOf(c?.n ?? null, s.capacity);
  const d = legacyOf(s);
  const purpose = purposeOf(s);
  const why = [showDistrict ? (lang === 'hi' ? d.nameHi : d.label) : null, t(`kind.${kindOf(s)}`), purpose === 'general' ? null : t(`purpose.${purpose}`)].filter(Boolean).join(' · ');
  return (
    <LedgerRow
      tone={PRESSURE_TONE[pr]}
      href={`#/shelters/${s.id}`}
      title={<span lang="en">{s.name}</span>}
      tag={<StatusTag tone={PRESSURE_TONE[pr]}>{t(`press.${pr}`)}</StatusTag>}
      why={<span lang={lang}>{why}</span>}
      meta={(
        <span lang={lang} className="dx-meta">
          <span>{t('lbl.beds')} <Num>{num(s.capacity)}</Num></span>
          {c ? <span>{t('lbl.counted')} <Num>{num(c.n)}</Num></span> : <span>{t('press.none')}</span>}
        </span>
      )}
    />
  );
}
