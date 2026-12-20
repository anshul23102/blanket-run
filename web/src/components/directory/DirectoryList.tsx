import { useMemo, useState } from 'react';
import { useI18n } from '../../i18n';
import { Banner, FilterTabs, Ledger, SectionHeader } from '../ds';
import { Icon } from '../../icons';
import { LEGACY } from '../districts/model';
import { dateText } from '../districts/text';
import { CATEGORIES, CHECKED_ON, ENTRIES, NO_DIR_FILTER, countsByStatus, filterEntries, groupByCategory, rankedEntries, visibleEntries, type Category, type DirFilter } from './model';
import { EntryRow } from './EntryRow';
import { rt } from './text';

/** `#/directory`: the 12 ranked entries first (always), then search, category, district and the unverified toggle. */
export function DirectoryList() {
  const { lang, other } = useI18n();
  const t = (k: string, v?: Record<string, string | number>) => rt(lang, k, v);
  const [f, setF] = useState<DirFilter>(NO_DIR_FILTER);
  const set = (p: Partial<DirFilter>) => setF((o) => ({ ...o, ...p }));
  const ranked = useMemo(() => rankedEntries(), []);
  const rankedIds = useMemo(() => new Set(ranked.map((e) => e.id)), [ranked]);
  const hits = useMemo(() => filterEntries(ENTRIES, f).filter((e) => !rankedIds.has(e.id)), [f, rankedIds]);
  const groups = useMemo(() => groupByCategory(hits), [hits]);
  const pool = visibleEntries(f.showHidden);
  const hiddenCount = ENTRIES.filter((e) => e.hidden).length;
  const shownCounts = countsByStatus(pool);
  const catCount = (c: Category) => filterEntries(ENTRIES, { ...f, category: c }).filter((e) => !rankedIds.has(e.id)).length;
  const filtering = f.q.trim() !== '' || f.category !== 'all' || f.district !== 'all';
  return (
    <div className="sh-page dir-page" lang={lang}>
      <h1>{t('title')}</h1>
      <p className="dx-lead">{t('lead')}</p>
      {/* Safety pair: both languages (allow-listed: emergency). */}
      <Banner tone="danger">
        <span className="dir-emerg">
          <span lang={lang}>{t('emerg')}</span>
          <span lang={other} className="dir-emerg2">{rt(other, 'emerg')}</span>
        </span>
      </Banner>

      <SectionHeader title={t('ranked_h')} count={ranked.length} id="dir-ranked" />
      <p className="fine">{t('ranked_sub')}</p>
      <ol className="dir-list dir-ranked" aria-labelledby="dir-ranked">
        {ranked.map((e) => <EntryRow key={e.id} e={e} dual rank={e.rank ?? undefined} />)}
      </ol>

      <SectionHeader title={t('all_h')} id="dir-all" />
      <div className="dir-filters">
        <div className="dx-search">
          <label htmlFor="dir-q" className="dx-label">{t('f.search')}</label>
          <div className="dx-search-box">
            <Icon name="search" size={22} />
            <input id="dir-q" type="search" value={f.q} onChange={(e) => set({ q: e.target.value })} placeholder={t('f.search_ph')} autoComplete="off" spellCheck={false} enterKeyHint="search" />
          </div>
        </div>
        <div>
          <label htmlFor="dir-d" className="dx-label">{t('f.district')}</label>
          <select id="dir-d" className="dx-select" value={f.district} onChange={(e) => set({ district: e.target.value })}>
            <option value="all">{t('f.all_districts')}</option>
            {LEGACY.filter((d) => d.id !== 'unknown').map((d) => <option key={d.id} value={d.id}>{lang === 'hi' ? d.nameHi : d.label}</option>)}
          </select>
        </div>
      </div>
      <FilterTabs<Category | 'all'>
        label={t('f.category')} value={f.category} onChange={(v) => set({ category: v })}
        items={[{ id: 'all', label: t('f.all'), count: hits.length }, ...CATEGORIES.map((c) => ({ id: c, label: t(`cat.${c}`), count: catCount(c) }))]}
      />
      <label className="dir-toggle">
        <input type="checkbox" checked={f.showHidden} onChange={(e) => set({ showHidden: e.target.checked })} />
        <span>{t('f.unverified', { n: hiddenCount })}</span>
      </label>
      {f.showHidden && <Banner tone="warn"><span lang={lang}>{t('f.unverified_warn')}</span></Banner>}
      <p className="fine dir-count" aria-live="polite">
        {filtering ? t('f.count_filtered', { n: hits.length }) : t('f.count', { n: pool.length, v: shownCounts.verified, s: shownCounts.secondary, u: shownCounts.unverified })}
      </p>

      {hits.length === 0 ? (
        <p className="dx-lead">{t('f.none')}</p>
      ) : groups.map((g) => (
        <section key={g.category} aria-labelledby={`dir-c-${g.category}`}>
          <SectionHeader title={t(`cat.${g.category}`)} count={g.entries.length} id={`dir-c-${g.category}`} level={3} />
          <Ledger as="ol" className="dir-list" aria-labelledby={`dir-c-${g.category}`}>
            {g.entries.map((e) => <EntryRow key={e.id} e={e} dual={g.category === 'emergency'} />)}
          </Ledger>
        </section>
      ))}
      <p className="fine">{t('foot', { date: dateText(lang, CHECKED_ON) })}</p>
    </div>
  );
}
