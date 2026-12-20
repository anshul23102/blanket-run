import { useState } from 'react';
import { useI18n } from '../../i18n';
import { Banner, FilterTabs, Ledger, LedgerRow, Num, SectionHeader, StatusTag } from '../ds';
import { SHELTERS } from '../../data';
import { districtRows, groundRows, summarise, type DistrictSort } from './model';
import { SummaryBlock } from './Summary';
import { dt, num } from './text';

/** `#/districts`: the DUSIB districts as the primary list, then the 13-district view (derived), then city totals. */
export function DistrictList() {
  const { lang } = useI18n();
  const t = (k: string, v?: Record<string, string | number>) => dt(lang, k, v);
  const [sort, setSort] = useState<DistrictSort>('attention');
  const all = summarise(SHELTERS);
  const rows = districtRows(sort);
  const ground = groundRows();
  return (
    <div className="sh-page dx-page" lang={lang}>
      <h1>{t('d.title')}</h1>
      <p className="dx-lead">{t('d.lead', { n: all.total, d: rows.length })}</p>
      <SummaryBlock sum={all} id="city" />
      <Banner tone="info"><span lang={lang}>{t('d.note13')}</span></Banner>

      <SectionHeader title={t('d.dusib_h')} count={rows.length} />
      <p className="fine">{t('d.dusib_sub')}</p>
      <FilterTabs<DistrictSort>
        label={t('d.sort')} value={sort} onChange={setSort}
        items={[{ id: 'attention', label: t('d.sort_attention') }, { id: 'size', label: t('d.sort_size') }, { id: 'name', label: t('d.sort_name') }]}
      />
      <Ledger aria-label={t('d.dusib_h')}>
        {rows.map(({ district: d, summary: s, status }) => (
          <LedgerRow
            key={d.id} tone={status.tone} href={`#/districts/${d.id}`} density="dense"
            title={<span lang={lang}>{lang === 'hi' ? d.nameHi : d.label}</span>}
            tag={<StatusTag tone={status.tone}>{t(`status.${status.key}`)}</StatusTag>}
            why={<span lang={lang}>{t('d.row_why', { n: s.total, beds: num(s.capacity) })}</span>}
            meta={(
              <span lang={lang} className="dx-meta">
                <span>{t('d.row_reported')} <Num>{s.reported}/{s.total}</Num></span>
                <span>{s.occupancyPct === null ? t('press.none') : t('d.row_occ', { pct: s.occupancyPct })}</span>
                <span>{t('d.row_tents')} <Num>{s.byKind.tent.n}</Num></span>
              </span>
            )}
          />
        ))}
      </Ledger>

      <SectionHeader title={t('d.new13_h')} count={ground.length} />
      <p className="fine">{t('d.new13_sub')}</p>
      <Ledger aria-label={t('d.new13_h')}>
        {ground.map(({ ground: g, summary: s }) => (
          <LedgerRow
            key={g.id} density="dense" href={`#/districts/d13-${g.id}`} tone="idle"
            title={<span lang={lang}>{lang === 'hi' ? g.nameHi : g.nameEn}</span>}
            tag={g.new ? <StatusTag tone="info">{t('ground.new')}</StatusTag> : undefined}
            why={<span lang={lang}>{t('d.new13_why', { n: s.total, beds: num(s.capacity) })}</span>}
            meta={<span lang={lang} className="dx-meta"><span>{t('d.row_reported')} <Num>{s.reported}/{s.total}</Num></span></span>}
          />
        ))}
      </Ledger>
      <p className="fine">{t('d.new13_foot', { n: all.unlocated })}</p>
      <p className="dx-links"><a className="sh-link" href="#/shelters">{t('d.all_shelters', { n: all.total })}</a></p>
    </div>
  );
}
