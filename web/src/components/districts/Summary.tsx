import { Kpi, Meter, Scoreboard, StatusTag } from '../ds';
import { useI18n } from '../../i18n';
import { KINDS, PURPOSES, districtStatus, type Summary as Sum } from './model';
import { dateText, dt, num } from './text';

/** Scoreboard, head count versus beds, reporting rate and the kind and type tables for one set of shelters. */
export function SummaryBlock({ sum, id }: { sum: Sum; id: string }) {
  const { lang } = useI18n();
  const t = (k: string, v?: Record<string, string | number>) => dt(lang, k, v);
  const status = districtStatus(sum);
  const night = dateText(lang, '2026-12-17');
  const rate = sum.reportingRate === null ? null : Math.round(sum.reportingRate * 100);
  return (
    <div lang={lang}>
      <Scoreboard label={t('sum.label')}>
        <Kpi label={t('sum.shelters')} value={num(sum.total)} sub={t('sum.located', { n: sum.located })} />
        <Kpi label={t('sum.beds')} value={num(sum.capacity)} sub={t('sum.beds_note')} />
        <Kpi label={t('sum.reported')} value={`${sum.reported}/${sum.total}`} sub={rate === null ? undefined : t('sum.rate', { n: rate })} tone={sum.reported === 0 ? 'idle' : undefined} />
        <Kpi label={t('sum.counted')} value={sum.reported ? num(sum.headCount) : null} unknown={t('sum.none')} sub={t('sum.counted_note', { date: night })} tone={status.tone === 'stop' ? 'stop' : undefined} />
      </Scoreboard>
      <p className="fine dx-asof">{t('sum.source', { date: dateText(lang, '2026-12-18') })}</p>
      {sum.reported > 0 && (
        <div className="dx-meters">
          <Meter
            label={t('sum.meter_occ')} value={Math.min(sum.headCountWithBeds, sum.reportedCapacity)} max={sum.reportedCapacity}
            valueText={t('sum.meter_occ_v', { count: num(sum.headCountWithBeds), cap: num(sum.reportedCapacity), pct: sum.occupancyPct ?? 0 })} tone={status.tone}
          />
          <Meter label={t('sum.meter_rate')} value={sum.reported} max={sum.total} valueText={t('sum.meter_rate_v', { n: sum.reported, total: sum.total, pct: rate ?? 0 })} tone={(sum.reportingRate ?? 0) < 0.5 ? 'warn' : 'go'} />
          <p className="fine">
            <StatusTag tone={status.tone}>{t(`status.${status.key}`)}</StatusTag>{' '}
            {sum.overCapacity > 0 && t('sum.over_n', { n: sum.overCapacity })} {sum.unreportedCapacity > 0 && t('sum.unreported_cap', { n: num(sum.unreportedCapacity) })}
          </p>
        </div>
      )}
      <h3 className="dx-h3">{t('sum.by_kind')}</h3>
      <table className="tbl dx-table">
        <thead><tr><th scope="col">{t('sum.kind')}</th><th scope="col" className="r">{t('sum.shelters')}</th><th scope="col" className="r">{t('sum.beds')}</th><th scope="col" className="r">{t('sum.reported')}</th></tr></thead>
        <tbody>
          {KINDS.map((k) => (
            <tr key={k}><th scope="row">{t(`kind.${k}`)}</th><td className="r num">{sum.byKind[k].n}</td><td className="r num">{num(sum.byKind[k].cap)}</td><td className="r num">{sum.byKind[k].reported}</td></tr>
          ))}
        </tbody>
      </table>
      <h3 className="dx-h3">{t('sum.by_type')}</h3>
      <table className="tbl dx-table" id={`${id}-types`}>
        <thead><tr><th scope="col">{t('sum.type')}</th><th scope="col" className="r">{t('sum.shelters')}</th></tr></thead>
        <tbody>
          {PURPOSES.filter((p) => (sum.byPurpose[p] ?? 0) > 0).map((p) => (
            <tr key={p}><th scope="row">{t(`purpose.${p}`)}</th><td className="r num">{sum.byPurpose[p]}</td></tr>
          ))}
        </tbody>
      </table>
      <p className="fine dx-asof">{t('sum.not_reported_note')}</p>
    </div>
  );
}
