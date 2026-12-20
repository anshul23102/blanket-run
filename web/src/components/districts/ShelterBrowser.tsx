import { useMemo, useState } from 'react';
import type { Shelter } from '../../types';
import { Button, EmptyState, FilterTabs, Ledger } from '../ds';
import { useI18n } from '../../i18n';
import { Icon } from '../../icons';
import { filterShelters, KINDS, type ShelterKind, type ShelterPurpose, LEGACY, NO_FILTER, PURPOSES, kindOf, purposeOf, type ReportedFilter, type ShelterFilter } from './model';
import { ShelterRow } from './ShelterRow';
import { dt } from './text';

const PAGE = 40;

/** Search plus filters (kind, type, reported or not, and district) over a list of shelters. Shows 40 rows, then "show more". */
export function ShelterBrowser({ list, withDistrict = true, id = 'sb' }: { list: readonly Shelter[]; withDistrict?: boolean; id?: string }) {
  const { lang } = useI18n();
  const t = (k: string, v?: Record<string, string | number>) => dt(lang, k, v);
  const [f, setF] = useState<ShelterFilter>(NO_FILTER);
  const [shown, setShown] = useState(PAGE);
  const set = (p: Partial<ShelterFilter>) => { setF((o) => ({ ...o, ...p })); setShown(PAGE); };
  const hits = useMemo(() => filterShelters(list, f), [list, f]);
  const kindCounts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const s of filterShelters(list, { ...f, kind: 'all' })) c[kindOf(s)] = (c[kindOf(s)] ?? 0) + 1;
    return c;
  }, [list, f]);
  const kindTotal = Object.values(kindCounts).reduce((a, b) => a + b, 0);
  const presentPurposes = useMemo(() => PURPOSES.filter((p) => list.some((s) => purposeOf(s) === p)), [list]);
  const presentDistricts = useMemo(() => LEGACY.filter((d) => list.some((s) => (s.district || 'Unknown') === d.label)), [list]);
  return (
    <div className="dx-browser" lang={lang}>
      <div className="dx-search">
        <label htmlFor={`${id}-q`} className="dx-label">{t('f.search')}</label>
        <div className="dx-search-box">
          <Icon name="search" size={22} />
          <input id={`${id}-q`} type="search" value={f.q} onChange={(e) => set({ q: e.target.value })} placeholder={t('f.search_ph')}
            autoComplete="off" autoCapitalize="none" spellCheck={false} enterKeyHint="search" />
        </div>
      </div>
      <FilterTabs<ShelterKind | 'all'>
        label={t('f.kind')} value={f.kind} onChange={(v) => set({ kind: v })}
        items={[{ id: 'all', label: t('f.all'), count: kindTotal }, ...KINDS.map((k) => ({ id: k, label: t(`kind.${k}`), count: kindCounts[k] ?? 0 }))]}
      />
      <div className="dx-selects">
        <div>
          <label htmlFor={`${id}-p`} className="dx-label">{t('f.purpose')}</label>
          <select id={`${id}-p`} className="dx-select" value={f.purpose} onChange={(e) => set({ purpose: e.target.value as ShelterPurpose | 'all' })}>
            <option value="all">{t('f.all')}</option>
            {presentPurposes.map((p) => <option key={p} value={p}>{t(`purpose.${p}`)}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-r`} className="dx-label">{t('f.reported')}</label>
          <select id={`${id}-r`} className="dx-select" value={f.reported} onChange={(e) => set({ reported: e.target.value as ReportedFilter })}>
            <option value="all">{t('f.all')}</option>
            <option value="yes">{t('f.reported_yes')}</option>
            <option value="no">{t('f.reported_no')}</option>
          </select>
        </div>
        {withDistrict && (
          <div>
            <label htmlFor={`${id}-d`} className="dx-label">{t('f.district')}</label>
            <select id={`${id}-d`} className="dx-select" value={f.district} onChange={(e) => set({ district: e.target.value })}>
              <option value="all">{t('f.all')}</option>
              {presentDistricts.map((d) => <option key={d.id} value={d.id}>{lang === 'hi' ? d.nameHi : d.label}</option>)}
            </select>
          </div>
        )}
      </div>
      <p className="dx-count" aria-live="polite">{t('f.count', { n: hits.length, total: list.length })}</p>
      {hits.length === 0 ? (
        <EmptyState icon="search" titleKey="ui.empty_title">
          <span lang={lang}>{t('f.none')}</span>
        </EmptyState>
      ) : (
        <>
          <Ledger aria-label={t('f.list_label')}>
            {hits.slice(0, shown).map((s) => <ShelterRow key={s.id} s={s} showDistrict={withDistrict} />)}
          </Ledger>
          {hits.length > shown && (
            <Button variant="secondary" className="dx-more" onClick={() => setShown((n) => n + PAGE)}>
              <span lang={lang}>{t('f.more', { n: Math.min(PAGE, hits.length - shown) })}</span>
            </Button>
          )}
        </>
      )}
    </div>
  );
}
