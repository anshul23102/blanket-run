import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { priority } from '@br/core';
import { api } from '../api';
import { officialOccupancy, pointName, spot, SPOTS } from '../data';
import { Bi, useI18n } from '../i18n';
import { AlertBanner } from '../components/AlertBanner';
import { DataQualityStrip, GapTable, NightStrip, OutcomeTiles } from '../components/BoardPanels';
import { CoordinatorSightings, HospitalHint, KindTag } from '../components/Sightings';
import { ChevronDown, Doc, Phone, Cluster as ClusterIcon, Elderly, ItemIcon, MapIcon, Shelter as ShelterIcon, WomenChildren, WomanVolunteer, Droplet, Wet } from '../icons';
import { recordSample, unmetUnits, type NightSample } from '../lib/board';
import { clusterKind } from '../lib/clusters';
import { useFeeds } from '../lib/feeds';
import { useLive } from '../live';
import { HELPLINES, ITEM_ORDER, type BoardNeed, type BoardView, type Claim, type Coverage, type Sighting } from '../types';
import { isDemo } from '../api';
import {
  CallButton, Cell, claimStatus, Empty, fmtDate, fmtTime, minutesLeft, NetStrip, NightBanner, StatusTag, TopBar, useNow, useTheme,
} from '../ui';

const BoardMap = lazy(() => import('./BoardMap'));

const SAMPLE_KEY = 'br-board-sample';
function loadSample(): NightSample | null {
  try {
    return JSON.parse(localStorage.getItem(SAMPLE_KEY) ?? 'null') as NightSample | null;
  } catch {
    return null;
  }
}

const unmet = (n: BoardNeed) => ITEM_ORDER.reduce((s, k) => s + Math.max(0, n.remaining[k] ?? 0), 0);

export function coverageFor(spotId: string, coverage: Coverage[] = []): Coverage | undefined {
  return coverage.filter((c) => c.spotId === spotId).sort((a, b) => b.at.localeCompare(a.at))[0];
}

export default function Board() {
  const [theme, toggleTheme] = useTheme('board', 'night');
  const { data, updatedAt } = useLive<BoardView>('/board', api.board);
  const [allGood, setAllGood] = useState(false);
  const now = useNow(15_000);
  const feeds = useFeeds();
  const [sample, setSample] = useState<NightSample | null>(loadSample);

  /* No server snapshots yet? This device keeps its own first reading near 9 PM and 11 PM. */
  useEffect(() => {
    if (!data) return;
    const next = recordSample(loadSample(), new Date(), unmetUnits(data.needs));
    localStorage.setItem(SAMPLE_KEY, JSON.stringify(next));
    setSample(next);
  }, [data]);

  const ranked = useMemo(() => {
    if (!data) return [];
    return data.needs
      .filter((n) => n.status === 'open' && unmet(n) > 0)
      .map((n) => ({ need: n, score: SPOTS.get(n.shelterId) ? priority(n, SPOTS.get(n.shelterId)!, data.night) : 0 }))
      .sort((a, b) => b.score - a.score);
  }, [data]);
  const needSpot = useMemo(() => new Map((data?.needs ?? []).map((n) => [n.id, n.shelterId])), [data]);
  const done = data?.needs.filter((n) => n.status === 'closed' || unmet(n) === 0) ?? [];

  return (
    <div className="screen board">
      <TopBar
        titleKey="board.title"
        wrap
        theme={theme}
        onTheme={toggleTheme}
        right={
          <>
            <span className="board-call wide-only"><CallButton number={HELPLINES.dusib} labelKey="help.call_dusib" /></span>
            <a className="btn btn-ghost btn-small wide-only" href="#/report"><Doc size={20} /><Bi k="board.report_link" inline /></a>
            <a className="call-mini narrow-only" href={`tel:${HELPLINES.dusib}`} aria-label="DUSIB 14461"><Phone size={18} />{HELPLINES.dusib}</a>
          </>
        }
      />
      <NetStrip />
      <div className="board-top">
        <NightBanner night={data?.night ?? null} />
        {data && updatedAt && <OutcomeTiles data={data} asOf={updatedAt} now={now} />}
        {updatedAt && (
          <span className="updated" aria-live="off">
            <span lang="en">Updated {fmtTime(updatedAt)}</span>
          </span>
        )}
      </div>

      {feeds.alerts.length > 0 && <div className="board-alerts"><AlertBanner alerts={feeds.alerts} demo={feeds.demo} /></div>}
      {data && <NightStrip data={data} sample={sample} />}

      <div className={`board-cols${allGood ? ' board-cols-allgood' : ''}`}>
        <section className="col" aria-labelledby="col-needs">
          <h2 id="col-needs" className="col-title"><Bi k="board.needs_now" /><Cell size="sm">{ranked.length}</Cell></h2>
          <ol className="col-list">
            {ranked.map(({ need, score }) => (
              <li key={need.id}><NeedCard need={need} score={score} coverage={data?.coverage} sightings={data?.sightings} /></li>
            ))}
          </ol>
          {data && ranked.length === 0 && <Empty k="board.no_needs" />}
        </section>

        <section className="col" aria-labelledby="col-way">
          <h2 id="col-way" className="col-title"><Bi k="board.on_the_way" /><Cell size="sm">{data?.activeClaims.length ?? 0}</Cell></h2>
          <ul className="col-list">
            {data?.activeClaims.map((c) => <li key={c.id}><ClaimRow c={c} now={now} spotId={needSpot.get(c.needId)} /></li>)}
          </ul>
          {data && data.activeClaims.length === 0 && <Empty k="board.no_claims" />}
        </section>

        <section className="col" aria-labelledby="col-stock">
          <h2 id="col-stock" className="col-title"><Bi k="board.stock" /></h2>
          <ul className="col-list">
            {data?.stock.map((s) => (
              <li key={s.pointId} className="stock">
                <div className="stock-name">{pointName(s.pointId)}</div>
                <ul className="stock-items">
                  {ITEM_ORDER.filter((k) => k === 'blanket' || s.available[k] !== undefined).map((k) => {
                    const n = s.available[k] ?? 0;
                    return (
                      <li key={k} className={n === 0 ? 'stock-zero' : ''}>
                        <ItemIcon item={k} size={22} />
                        <Cell size="sm" tone={n === 0 ? 'stop' : undefined}>{n}</Cell>
                        {n === 0 && <Bi k="board.empty_stock" inline className="stock-empty" />}
                        <span className="sr-only">{k}</span>
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ul>
        </section>

        <section className={`col col-allgood${allGood ? ' open' : ''}`} aria-labelledby="col-good">
          <button type="button" className="col-toggle" aria-expanded={allGood} onClick={() => setAllGood((v) => !v)} id="col-good">
            <Bi k="board.all_good" />
            <Cell size="sm" tone="clear">{done.length}</Cell>
            <ChevronDown size={20} />
          </button>
          {allGood && (
            <ul className="col-list">
              {done.map((n) => (
                <li key={n.id} className="done">
                  <StatusTag s="delivered" />
                  <span className="done-name">{spotLabel(n.shelterId)}</span>
                  {n.metAt && <span className="muted">{fmtTime(n.metAt)}</span>}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {data && <GapTable data={data} />}

      <section className="board-map" aria-labelledby="map-title">
        <h2 id="map-title" className="col-title"><MapIcon size={20} /><Bi k="board.map" /></h2>
        <Suspense fallback={<div className="map-wait"><Bi k="gen.loading" /></div>}>
          {data ? <BoardMap data={data} /> : <div className="map-wait"><Bi k="gen.loading" /></div>}
        </Suspense>
      </section>
      {data && <DataQualityStrip data={data} demo={isDemo()} />}
      <p className="board-report-link narrow-only"><a className="btn btn-ghost btn-block" href="#/report"><Doc size={20} /><Bi k="board.report_link" inline /></a></p>
    </div>
  );
}

function spotLabel(id: string): string {
  const s = spot(id);
  return s.name;
}

function NeedCard({ need, score, coverage, sightings }: { need: BoardNeed; score: number; coverage?: Coverage[]; sightings?: Sighting[] }) {
  const { t, lang } = useI18n();
  const s = spot(need.shelterId);
  const official = s.kind === 'shelter' ? officialOccupancy(s.id) : null;
  const cov = s.kind === 'cluster' ? coverageFor(s.id, coverage) : undefined;
  return (
    <article className={`need need-${score >= 70 ? 'hot' : score >= 55 ? 'warm' : 'calm'}`}>
      <header className="need-head">
        <span className="need-kind" aria-hidden="true">{s.kind === 'cluster' ? <ClusterIcon size={20} /> : <ShelterIcon size={20} />}</span>
        <h3 className="need-name">
          {s.kind === 'cluster' && lang === 'hi' && s.nameHi ? <span lang="hi">{s.nameHi}</span> : <span lang="en">{s.name}</span>}
        </h3>
        <Cell size="sm" tone={score >= 70 ? 'stop' : score >= 55 ? 'warn' : undefined} label={`${t('run.priority')} ${score}`}>{score}</Cell>
      </header>
      <div className="need-meta">
        {s.kind === 'cluster' ? (
          <span className="tag">≈ {s.approxPeople} · {t('demo.cluster')}</span>
        ) : (
          <span className="tag">{s.district}</span>
        )}
        {!s.locationKnown && <span className="tag tag-stop">{t('board.location_unknown')}</span>}
        {need.flags.womenChildren && <span className="flag" title={t('need.women_children')}><WomenChildren size={20} /><span className="sr-only">{t('need.women_children')}</span></span>}
        {need.flags.elderly && <span className="flag" title={t('need.elderly')}><Elderly size={20} /><span className="sr-only">{t('need.elderly')}</span></span>}
        {need.flags.wetNight && <span className="flag flag-wet" title={t('need.wet')}><Wet size={20} /><span className="sr-only">{t('need.wet')}</span></span>}
        {need.flags.womanVolunteer && <span className="flag" title={t('need.woman_volunteer')}><WomanVolunteer size={20} /><span className="sr-only">{t('need.woman_volunteer')}</span></span>}
        {need.flags.washShelterBlankets && <span className="flag" title={t('need.wash')}><Droplet size={20} /><span className="sr-only">{t('need.wash')}</span></span>}
        <span className="muted src">{need.source}</span>
      </div>
      {s.kind === 'cluster' && s.clusterKind && s.clusterKind !== 'street' && <p className="need-kind"><KindTag kind={s.clusterKind} /></p>}
      {s.kind === 'cluster' && clusterKind({ kind: s.clusterKind }) === 'hospital' && <HospitalHint />}
      <ul className="need-items">
        {ITEM_ORDER.filter((k) => (need.remaining[k] ?? 0) > 0).map((k) => (
          <li key={k}>
            <ItemIcon item={k} size={24} />
            <Cell size="sm">{need.remaining[k]}</Cell>
            <span className="sr-only">{t(`item.${k}`)}</span>
          </li>
        ))}
      </ul>
      {official && (
        <dl className="counts">
          <div>
            <dt lang={lang}>{t('board.official', { n: official.count })}</dt>
            <dd lang={lang}>{t('board.official_when', { date: fmtDate(official.reported) })} · {t('demo.simulated')}</dd>
          </div>
          <div>
            <dt lang={lang}>{t('board.caretaker_says', { n: need.peopleTonight })}</dt>
            <dd lang={lang}>{t('board.caretaker_when', { time: fmtTime(need.updatedAt ?? need.createdAt) })}</dd>
          </div>
        </dl>
      )}
      {s.kind === 'cluster' && <CoordinatorSightings sightings={sightings} clusterId={s.id} />}
      {s.kind === 'cluster' && (
        <p className={`cov${cov ? ' cov-yes' : ''}`} lang={lang}>
          {cov ? t('run.covered_tonight', { by: cov.by, time: fmtTime(cov.at) }) : `${t('board.covered')}: ${t('board.not_covered')}`}
        </p>
      )}
    </article>
  );
}

function ClaimRow({ c, now, spotId }: { c: Claim; now: number; spotId?: string }) {
  const { t } = useI18n();
  const mins = minutesLeft(c.expiresAt, now);
  const s = spot(spotId ?? '');
  return (
    <article className="claim">
      <div className="claim-top">
        <ItemIcon item={c.item} size={28} />
        <Cell size="sm">{c.qty}</Cell>
        <StatusTag s={claimStatus(c)} />
        {c.status === 'held' && (
          <span className="claim-clock" title={t('board.expires_in')}>
            <Cell size="sm" tone={mins <= 10 ? 'stop' : mins <= 20 ? 'warn' : undefined}>{mins}′</Cell>
          </span>
        )}
      </div>
      <p className="claim-route">
        <span>{pointName(c.pointId)}</span>
        <span aria-hidden="true"> → </span>
        <span>{s.name}</span>
      </p>
      <p className="muted">{c.volunteerId.startsWith('demo-') ? 'वॉलंटियर (demo)' : `#${c.volunteerId.slice(-4)}`}</p>
    </article>
  );
}

