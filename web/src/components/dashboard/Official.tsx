import { Icon } from '../../icons';
import { formatDate, formatDateTime, useI18n } from '../../i18n';
import { silentNeeds } from '../../lib/board-next';
import { DefList, HeatStrip, Meter, SectionHeader, type HeatItem } from '../ds';
import type { BoardView } from '../../types';
import { districtHeat, districtSlug, dt, dusibStrip, fmtN, type DistrictHeat } from './model';
import { RealTag, SimTag } from './SimTag';

/** A saved-report date (YYYY-MM-DD) at local noon, so the day never slips with the time zone. */
const day = (iso: string): Date => new Date(`${iso}T12:00:00`);

/**
 * The official DUSIB strip: real, saved, self-reported. Always labelled "official, DUSIB report of <date>" and
 * "not reported is not empty". Never mixed with the simulated figures of demo mode.
 */
export function DusibStripPanel() {
  const { lang } = useI18n();
  const T = (k: string, v?: Record<string, string | number>) => dt(lang, k, v);
  const d = dusibStrip();
  const n = d.latest;
  const savedDate = formatDate(lang, day(d.savedOn));
  const partialNewest = d.newest?.partial === true;
  const items: [React.ReactNode, React.ReactNode][] = [];
  if (n) {
    items.push(
      [T('dash.dusib_reporting'), T('dash.dusib_reporting_v', { r: fmtN(n.reporting), l: fmtN(d.listed) })],
      [T('dash.dusib_people', { date: formatDate(lang, day(n.night)) }), T('dash.dusib_people_v', { p: fmtN(n.people) })],
      [T('dash.dusib_beds'), T('dash.dusib_beds_v', { b: fmtN(n.bedsOfReporting), r: fmtN(n.reporting), all: fmtN(d.bedsListed) })],
    );
  }
  items.push(
    [T('dash.dusib_kinds'), T('dash.dusib_kinds_v', {
      tent: fmtN(d.kinds.tent.locations), tentBeds: fmtN(d.kinds.tent.capacity), perm: fmtN(d.kinds.permanent.locations), permBeds: fmtN(d.kinds.permanent.capacity),
      porta: fmtN(d.kinds.portaCabin.locations), other: fmtN(d.kinds.other.locations),
    })],
    [T('dash.dusib_coords'), T('dash.dusib_coords_v', { k: fmtN(d.coordinatesKnown), l: fmtN(d.listed) })],
  );
  return (
    <section className="dash-sec" aria-labelledby="dash-dusib-h">
      <SectionHeader id="dash-dusib-h" title={<span lang={lang}>{T('dash.dusib_h')}</span>} more={<RealTag />} />
      <p className="dash-official" lang={lang}>{T('dash.dusib_label', { date: savedDate })}</p>
      {n && (
        <Meter
          label={<span lang={lang}>{T('dash.dusib_people', { date: formatDate(lang, day(n.night)) })}</span>}
          value={n.people}
          max={n.bedsOfReporting}
          valueText={`${fmtN(n.people)} / ${fmtN(n.bedsOfReporting)}`}
        />
      )}
      <div lang={lang} className="dash-defs"><DefList items={items} /></div>
      <p className="dash-blank" lang={lang}><Icon name="info" size={18} />{T('dash.dusib_blank')}</p>
      <p className="fine" lang={lang}>{T('dash.dusib_source', { date: savedDate })}{partialNewest && <> {T('dash.dusib_partial')}</>}</p>
    </section>
  );
}

const LEVEL_KEY = ['dash.heat_l0', 'dash.heat_l1', 'dash.heat_l2', 'dash.heat_l3'] as const;

/** All 11 DUSIB districts plus "not given", sorted by items still short. Shelter counts are real; need counts are simulated in demo mode. */
export function DistrictHeatPanel({ needs, districtOfSpot, demo }: { needs: BoardView['needs']; districtOfSpot: (id: string) => string; demo: boolean }) {
  const { lang } = useI18n();
  const T = (k: string, v?: Record<string, string | number>) => dt(lang, k, v);
  const rows: DistrictHeat[] = districtHeat(needs, districtOfSpot);
  const items: HeatItem[] = rows.map((r) => {
    const nm = T(`dash.dist.${r.district}`);
    return {
      id: r.district,
      name: (
        <>
          <span lang={lang}>{nm}</span>
          <small className="dash-heat-sub" lang={lang}>{T('dash.heat_listed', { n: r.listed })}</small>
        </>
      ),
      value: r.unmet,
      level: r.level,
      href: r.district === 'Unknown' ? '#/districts' : `#/districts/${districtSlug(r.district)}`,
      sr: T('dash.heat_sr', { level: T(LEVEL_KEY[r.level]), units: r.unmet, listed: r.listed }),
    };
  });
  return (
    <section className="dash-sec dash-heat" aria-labelledby="dash-heat-h">
      <SectionHeader id="dash-heat-h" title={<span lang={lang}>{T('dash.heat_h')}</span>} more={demo ? <SimTag /> : undefined} />
      <HeatStrip items={items} label={T('dash.heat_label')} />
      <p className="fine" lang={lang}>{T('dash.heat_legend')} {T('dash.heat_note')}</p>
    </section>
  );
}

/** One short block: how fresh each source is. */
export function Freshness({ data, updatedAt, now, demo }: { data: BoardView; updatedAt: number | null; now: number; demo: boolean }) {
  const { lang } = useI18n();
  const T = (k: string, v?: Record<string, string | number>) => dt(lang, k, v);
  const d = dusibStrip();
  const board = demo ? undefined : data.dataQuality;
  const q = board?.shelterReporting ?? (d.latest ? { reporting: d.latest.reporting, total: d.listed } : null);
  const asOf = board?.officialAsOf ?? null;
  const old = silentNeeds(data.needs, now).length;
  return (
    <section className="dash-sec" aria-labelledby="dash-fresh-h">
      <SectionHeader id="dash-fresh-h" title={<span lang={lang}>{T('dash.fresh_h')}</span>} />
      <ul className="dash-fresh" lang={lang}>
        {updatedAt && <li>{T('dash.fresh_board', { time: formatDateTime(lang, updatedAt) })}</li>}
        <li>{T('dash.fresh_official', { date: formatDate(lang, asOf ? new Date(asOf) : day(d.savedOn)) })}</li>
        {q && <li>{T('dash.fresh_reporting', { r: fmtN(q.reporting), l: fmtN(q.total) })}</li>}
        <li>{T('dash.fresh_old', { n: old })}</li>
      </ul>
    </section>
  );
}
