import { Icon } from '../../icons';
import { useI18n } from '../../i18n';
import { fmtRatio, holdsExpiringSoon, nightStrip, unmetUnits, type NightSample } from '../../lib/board';
import { computeAttention, type AttentionItem, type AttentionTone } from '../../lib/attention';
import { Kpi, Ledger, LedgerRow, Num, Scoreboard, SectionHeader, StatusTag } from '../ds';
import type { BoardView } from '../../types';
import { dt, fmtN } from './model';
import { itemWord, PointName, rich, SpotName } from './rich';
import { SimTag } from './SimTag';

const clock = (d: Date) => d.getHours() * 60 + d.getMinutes();

/**
 * Four numbers on one ruled band. A number we do not have prints "unknown", never 0.
 * The 11 PM figure turns "Behind target" after 10:30 PM on a cold-wave night if under half the spots are covered (word, icon and colour).
 */
export function Scores({ data, now, demo }: { data: BoardView; now: number; demo: boolean }) {
  const { lang } = useI18n();
  const T = (k: string, v?: Record<string, string | number>) => dt(lang, k, v);
  const o = data.outcomes;
  const unmet = unmetUnits(data.needs);
  const openN = data.needs.filter((n) => n.status === 'open').length;
  const nine = data.snapshots?.nine ?? null;
  const c = o?.clustersCoveredBefore11 ?? null;
  const ct = o?.clustersTotal ?? null;
  const spotsKnown = c !== null && ct !== null && ct > 0;
  const behind = !!o?.coldWaveNight && clock(new Date(now)) >= 22 * 60 + 30 && spotsKnown && c / ct < 0.5;
  const met = o?.needsMetWithin24h;
  const metKnown = met?.met != null && met?.total != null && met.total > 0;
  const inProgress = metKnown ? Math.min(openN, Math.max(0, met!.total! - met!.met!)) : 0;
  const holds = holdsExpiringSoon(data.activeClaims, now);
  const unknown = T('dash.unknown');
  const sim = demo ? <SimTag /> : null;
  return (
    <section className="dash-sec" aria-label={T('dash.score_label')}>
      <Scoreboard label={T('dash.score_label')}>
        <Kpi
          label={<span lang={lang}>{T('dash.k_short')}</span>}
          value={unmet}
          tone={nine !== null && unmet > nine ? 'stop' : undefined}
          sub={<span lang={lang}>{T('dash.k_short_sub', { n: openN })}{nine !== null && <> · {T('dash.k_short_nine', { n: nine })}</>}</span>}
        />
        <Kpi
          label={<span lang={lang}>{T('dash.k_spots')}</span>}
          value={spotsKnown ? fmtRatio(c, ct) : null}
          unknown={<span lang={lang}>{unknown}</span>}
          tone={behind ? 'stop' : undefined}
          sub={
            <span lang={lang}>
              {spotsKnown && <>{T('dash.k_spots_sub', { total: ct })}</>}
              {behind && <> · <span className="dash-flag"><Icon name="alert" size={16} />{T('dash.k_spots_behind')}</span></>}
              {o?.coldWaveNight && <> · {T('dash.k_spots_cold')}</>}
            </span>
          }
        />
        <Kpi
          label={<span lang={lang}>{T('dash.k_met')}</span>}
          value={metKnown ? fmtRatio(met!.met!, met!.total!) : null}
          unknown={<span lang={lang}>{unknown}</span>}
          sub={<span lang={lang}>{inProgress > 0 ? T('dash.k_met_sub', { n: inProgress }) : T('dash.k_met_none')}</span>}
        />
        <Kpi
          label={<span lang={lang}>{T('dash.k_exp')}</span>}
          value={holds}
          tone={holds > 0 ? 'warn' : undefined}
          sub={<span lang={lang}>{T('dash.k_exp_sub')}</span>}
        />
      </Scoreboard>
      {sim && <p className="dash-simline">{sim}</p>}
    </section>
  );
}

const TAG: Record<AttentionTone, { key: string; tone: 'stop' | 'warn' | 'info' }> = {
  stop: { key: 'dash.tag_now', tone: 'stop' },
  warn: { key: 'dash.tag_tonight', tone: 'warn' },
  info: { key: 'dash.tag_check', tone: 'info' },
};
const ACTION: Record<AttentionItem['kind'], string> = {
  expiring: 'dash.act_runs', need: 'dash.act_need', sensitive: 'dash.act_needs', review: 'dash.act_review', lowstock: 'dash.act_stock',
  silent: 'dash.act_needs', reporting: 'dash.act_districts', sighting: 'dash.act_map',
};

/** The ranked "what to do first" list: at most five ruled rows, each with one action. Computed by lib/attention.ts. */
export function AttentionQueue({ data, now, score, sensitiveSpot, demo }: {
  data: BoardView; now: number; score: (n: BoardView['needs'][number]) => number; sensitiveSpot: (id: string) => boolean; demo: boolean;
}) {
  const { lang } = useI18n();
  const T = (k: string, v?: Record<string, string | number>) => dt(lang, k, v);
  const { items, total } = computeAttention({ needs: data.needs, claims: data.activeClaims, stock: data.stock, sightings: data.sightings, dataQuality: data.dataQuality, now, score, sensitiveSpot });
  const title = (a: AttentionItem) => {
    const p = a.p;
    switch (a.kind) {
      case 'expiring': return T('dash.att_expiring', { n: p.n ?? 0 });
      case 'need': return rich(lang, 'dash.att_need', { name: <SpotName id={p.spotId ?? ''} lang={lang} /> });
      case 'sensitive': return T('dash.att_sens', { n: p.n ?? 0 });
      case 'review': return T('dash.att_review', { n: p.n ?? 0 });
      case 'lowstock': return rich(lang, 'dash.att_low', { name: <PointName id={p.pointId ?? ''} />, item: itemWord(p.item ?? '', lang) });
      case 'silent': return T('dash.att_silent', { n: p.n ?? 0 });
      case 'reporting': return T('dash.att_report', { n: p.n ?? 0, total: p.total ?? 0 });
      case 'sighting': return T('dash.att_sight', { n: p.n ?? 0 });
    }
  };
  const why = (a: AttentionItem) => {
    const p = a.p;
    switch (a.kind) {
      case 'expiring': return T('dash.att_expiring_why', { min: p.min ?? 0 });
      case 'need': return T('dash.att_need_why', { score: p.score ?? 0, units: p.units ?? 0 });
      case 'sensitive': return T('dash.att_sens_why', { score: p.score ?? 0 });
      case 'review': return T('dash.att_review_why');
      case 'lowstock': return <>{T('dash.att_low_why', { have: p.have ?? 0, want: p.want ?? 0 })}{(p.more ?? 0) > 0 && T('dash.att_low_more', { n: p.more ?? 0 })}</>;
      case 'silent': return rich(lang, 'dash.att_silent_why', { name: <SpotName id={p.spotId ?? ''} lang={lang} /> });
      case 'reporting': return T('dash.att_report_why');
      case 'sighting': return T('dash.att_sight_why');
    }
  };
  return (
    <section className="dash-sec" aria-labelledby="dash-att-h">
      <SectionHeader
        id="dash-att-h"
        title={<span lang={lang}>{T('dash.att_h')}</span>}
        count={items.length > 0 ? items.length : undefined}
        more={<a href="#/needs" lang={lang}>{T('dash.att_more')}</a>}
      />
      {items.length === 0 ? (
        <div className="dash-calm">
          <Icon name="check_circle" size={28} />
          <div>
            <p className="dash-calm-t" lang={lang}>{T('dash.att_none_t')}</p>
            <p className="fine" lang={lang}>{T('dash.att_none_b')}</p>
          </div>
        </div>
      ) : (
        <Ledger as="ol" aria-label={T('dash.att_h')}>
          {items.map((a, i) => (
            <LedgerRow
              key={a.key}
              tone={a.tone}
              rank={i + 1}
              href={a.href}
              density="dense"
              title={<span lang={lang}>{title(a)}</span>}
              tag={<StatusTag tone={TAG[a.tone].tone}><span lang={lang}>{T(TAG[a.tone].key)}</span></StatusTag>}
              why={<span lang={lang}>{why(a)}</span>}
              action={<span className="dash-act" lang={lang}>{T(ACTION[a.kind])}<Icon name="arrow" size={20} /></span>}
            />
          ))}
        </Ledger>
      )}
      <p className="fine dash-note" lang={lang}>
        {T('dash.att_note')}
        {total > items.length && <> · {total - items.length}+</>}
        {demo && <> · <SimTag /></>}
      </p>
    </section>
  );
}

/** "9 PM, 11 PM, now": three numbers, no chart. A reading we never took is "unknown". */
export function TonightSoFar({ data, sample, demo }: { data: BoardView; sample: NightSample | null; demo: boolean }) {
  const { lang } = useI18n();
  const T = (k: string, v?: Record<string, string | number>) => dt(lang, k, v);
  const s = nightStrip(data.snapshots, sample, unmetUnits(data.needs));
  const cells = [
    { k: 'dash.tonight_nine', v: s.nine },
    { k: 'dash.tonight_eleven', v: s.eleven },
    { k: 'dash.tonight_now', v: s.now },
  ];
  return (
    <section className="dash-sec" aria-labelledby="dash-tonight-h">
      <SectionHeader id="dash-tonight-h" title={<span lang={lang}>{T('dash.tonight_h')}</span>} more={demo ? <SimTag /> : undefined} />
      <ol className="dash-tonight">
        {cells.map((c, i) => (
          <li key={c.k}>
            <span className="dash-tonight-when" lang={lang}>{T(c.k)}</span>
            <span className="dash-tonight-v">{c.v === null ? <span className="dash-unk" lang={lang}>{T('dash.unknown')}</span> : <Num>{fmtN(c.v)}</Num>}</span>
            {i < cells.length - 1 && <Icon name="arrow" size={20} className="dash-tonight-arrow" />}
          </li>
        ))}
      </ol>
      <p className="fine" lang={lang}>{T('dash.tonight_unit')}{(s.nine === null || s.eleven === null) && <> · {T('dash.tonight_missing')}</>}</p>
    </section>
  );
}

