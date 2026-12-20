import { LinkButton, Meter, Num, SectionHeader, StatusTag } from '../ds';
import { Icon } from '../../icons';
import { itemName } from '../../items';
import { formatDate, formatTime, useI18n } from '../../i18n';
import { districtOfPoint, officialOccupancy, pointName, spot, POINTS } from '../../data';
import { CoordinatorSightings, HospitalHint, KindTag } from '../Sightings';
import { clusterKind } from '../../lib/clusters';
import { nearestStock, priorityBreakdown, scoreTone, type NeedRow } from '../../lib/needs-view';
import { coverageFor } from '../../lib/board';
import { minutesLeft } from '../../ui';
import type { BoardView } from '../../types';
import { ITEM_ORDER } from '../../types';
import { reasonLine } from './NeedRow';
import { spotLabel } from './place';
import { districtName, nt } from './text';
import { ApproveNeed } from './ApproveNeed';

const PART_TONE = { cold: 'warn', unmet: 'warn', women: 'info', elderly: 'info', wet: 'info' } as const;

/** One request in full: why it ranks here, what is missing, nearest stock, who is on the way, and the link into Runs. */
export function NeedDetail({ row, data, now, backHref, onChanged }: { row: NeedRow; data: BoardView; now: number; backHref?: string; onChanged?: () => void }) {
  const { lang } = useI18n();
  const { need, shelter } = row;
  const place = spotLabel(need.shelterId, lang);
  const s = spot(need.shelterId);
  const bd = priorityBreakdown(need, shelter, data.night);
  const tone = scoreTone(row.score, !!need.needsReview);
  const at = s.kind === 'cluster' && s.sensitive ? null : s.lat !== null && s.lon !== null ? { lat: s.lat, lon: s.lon } : null;
  const picks = nearestStock(need, at, data.stock, POINTS);
  const claims = data.activeClaims.filter((c) => c.needId === need.id && (c.status === 'held' || c.status === 'picked'));
  const official = s.kind === 'shelter' ? officialOccupancy(s.id) : null;
  const cov = s.kind === 'cluster' ? coverageFor(s.id, data.coverage) : undefined;
  const sensitive = s.kind === 'cluster' && !!s.sensitive;
  const L = (k: string, v?: Record<string, string | number>) => nt(lang, k, v);

  return (
    <article className="nd-detail" aria-labelledby="nd-d-title">
      {backHref && (
        <a className="nd-back" href={backHref} lang={lang}><Icon name="arrow" size={20} />{L('n.back')}</a>
      )}
      <header className="nd-d-head">
        <h2 id="nd-d-title" className="nd-d-title">{place.node}</h2>
        <p className="nd-d-sub" lang={lang}>
          {s.kind === 'cluster' ? L('n.spot_street') : L('n.spot_shelter')} · {s.kind === 'cluster' ? L('n.near', { district: districtName(lang, place.district) }) : districtName(lang, place.district)}
          {s.kind === 'shelter' && !s.locationKnown && <> · {L('n.no_location')}</>}
        </p>
        {s.kind === 'cluster' && s.clusterKind && s.clusterKind !== 'street' && <p className="nd-d-sub"><KindTag kind={s.clusterKind} /></p>}
        {s.kind === 'cluster' && <p className="nd-d-sub"><StatusTag tone="info" icon="info"><span lang={lang}>{L('n.demo_only')}</span></StatusTag></p>}
        {sensitive && <p className="nd-note" role="note" lang={lang}><Icon name="women_children" size={22} />{L('n.sensitive')}</p>}
        <div className="nd-d-score">
          <StatusTag tone={tone} icon={tone === 'stop' ? 'alert' : tone === 'warn' ? 'clock' : need.needsReview ? 'info' : 'help_circle'}>
            <span lang={lang}>{L('n.score', { n: row.score })}</span>
          </StatusTag>
          {need.needsReview && <StatusTag tone="info" icon="eye"><span lang={lang}>{L('n.review_tag')}</span></StatusTag>}
        </div>
        <p className="nd-d-why" lang={lang}>{reasonLine(row, data.night, lang)}</p>
      </header>

      {need.needsReview && need.status === 'open' && <ApproveNeed needId={need.id} onChanged={onChanged} />}

      <section aria-labelledby="nd-d-why">
        <SectionHeader level={3} id="nd-d-why" title={<span lang={lang}>{L('n.why_h')}</span>} />
        <p className="nd-total" lang={lang}><Num className="nd-total-n">{bd.total}</Num> <span>{L('n.total_of')}</span></p>
        <div className="nd-parts">
          {bd.parts.map((p) => (
            <Meter
              key={p.key}
              label={<span lang={lang}>{L(`n.part_${p.key}`)}</span>}
              value={p.points}
              max={p.max}
              tone={p.on ? PART_TONE[p.key] : undefined}
              valueText={<span lang={lang}>{p.on ? L('n.points', { n: p.points, max: p.max }) : L('n.part_off')}</span>}
            />
          ))}
        </div>
        <p className="fine" lang={lang}>{L('n.rule')}</p>
      </section>

      <section aria-labelledby="nd-d-items">
        <SectionHeader level={3} id="nd-d-items" title={<span lang={lang}>{L('n.items_h')}</span>} />
        <ul className="nd-items">
          {ITEM_ORDER.filter((k) => (need.remaining[k] ?? 0) > 0).map((k) => (
            <li key={k}>
              <span lang={lang} className="nd-item-name">{itemName(k, lang)}</span>
              <span lang={lang} className="nd-item-q">{L('n.item_line', { have: need.remaining[k] ?? 0, want: need.requested[k] ?? need.remaining[k] ?? 0 })}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="nd-d-people">
        <SectionHeader level={3} id="nd-d-people" title={<span lang={lang}>{L('n.people_h')}</span>} />
        <ul className="nd-lines" lang={lang}>
          {s.kind === 'shelter' && <li>{L('n.people_says', { n: need.peopleTonight })}</li>}
          {official && <li>{L('n.people_official', { n: official.count, date: formatDate(lang, official.reported) })}</li>}
          {s.kind === 'cluster' && s.approxPeople !== undefined && <li>{L('n.people_street', { n: s.approxPeople })}</li>}
        </ul>
        {s.kind === 'cluster' && (
          <p lang={lang} className="nd-lines">
            {cov ? L('n.cov_yes', { by: cov.by, time: formatTime(lang, cov.at) }) : L('n.cov_none')}
          </p>
        )}
        {s.kind === 'cluster' && s.clusterKind && clusterKind({ kind: s.clusterKind }) === 'hospital' && <HospitalHint />}
        {s.kind === 'cluster' && <CoordinatorSightings sightings={data.sightings} clusterId={s.id} />}
      </section>

      <section aria-labelledby="nd-d-stock">
        <SectionHeader level={3} id="nd-d-stock" title={<span lang={lang}>{L('n.stock_h')}</span>} />
        <ul className="nd-stock">
          {picks.map((p) => (
            <li key={p.item}>
              <p className="nd-stock-item"><span lang={lang}>{itemName(p.item, lang)}</span> <Num>{p.want}</Num></p>
              {p.pointId ? (
                <>
                  <p lang={lang}>
                    <span lang="en">{pointName(p.pointId)}</span> · {L('n.stock_have', { have: p.have })}
                  </p>
                  <p className="fine" lang={lang}>
                    {p.covers ? L('n.stock_covers') : L('n.stock_part')}
                    {p.km !== null && <> · {L('n.stock_km', { km: p.km })}</>}
                    {districtOfPoint(p.pointId) ? ` · ${districtName(lang, districtOfPoint(p.pointId))}` : ''}
                  </p>
                </>
              ) : (
                <p className="nd-stock-none" lang={lang}><Icon name="alert" size={18} />{L('n.stock_none')}</p>
              )}
            </li>
          ))}
        </ul>
        <p className="fine" lang={lang}>{L('n.stock_note')}</p>
      </section>

      <section aria-labelledby="nd-d-way">
        <SectionHeader level={3} id="nd-d-way" title={<span lang={lang}>{L('n.way_h')}</span>} />
        {claims.length === 0 ? (
          <p lang={lang}>{L('n.way_none')}</p>
        ) : (
          <ul className="nd-lines" lang={lang}>
            {claims.map((c) => (
              <li key={c.id}>
                {L('n.way_line', { qty: c.qty, item: itemName(c.item, lang), status: L(`n.claim_${c.status}`) })}
                {c.status === 'held' && <> · {L('n.way_min', { n: minutesLeft(c.expiresAt, now) })}</>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="fine" lang={lang}>
        {L('n.src_h')}: {L(`n.src_${need.source}`)}. {L('n.since', { time: formatTime(lang, need.createdAt) })}
      </p>

      <div className="nd-actions">
        <LinkButton variant="primary" href="#/runs" icon="scooter"><span lang={lang}>{L('n.act_runs')}</span></LinkButton>
        <p className="fine" lang={lang}>{L('n.act_runs_note')}</p>
        <LinkButton variant="secondary" href={`#/map?place=${encodeURIComponent(need.shelterId)}`} icon="pin"><span lang={lang}>{L('n.act_map')}</span></LinkButton>
      </div>
    </article>
  );
}

