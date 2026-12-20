import { useEffect, useState } from 'react';
import { pointName, pointOf, spot } from '../../data';
import { Bi, formatTime, itemQty, useI18n } from '../../i18n';
import { Cluster as ClusterIcon, Eye, Icon, ItemIcon, Sleep, Shelter as ShelterIcon, Point as PointIcon, WomenChildren } from '../../icons';
import { runSentence } from '../../lib/speak';
import { clusterKind, displayPoint } from '../../lib/clusters';
import { routeShareText, waShareUrl } from '../../lib/share';
import type { Coverage, ItemType, Sighting } from '../../types';
import { minutesLeft } from '../../ui';
import { Button, Num, StatusTag } from '../ds';
import { ListenButton } from '../ListenButton';
import { NavigateButton } from '../NavigateButton';
import { EveryRunHelplines, Tx } from '../NearbyHelp';
import { En, HoldMeter, NightSafety, PlaceLine, UNDO_MS, Vx, peopleCovered, vt } from '../RunFlow';
import { HospitalHint, KindTag, SightingButtons, SightingLine } from '../Sightings';
import { place, rt, Rt } from './text';
import { vibrate, type Done, type Mine } from './mine';
import '../../runs.css';

export { UNDO_MS };
export type UndoAt = { kind: 'pick' | 'deliver'; until: number } | null;

/** Whole seconds left in an undo window, ticking once a second only while the window is open. */
export function useUndoSeconds(until?: number): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!until) return;
    const tick = () => setN(Math.max(0, Math.ceil((until - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [until]);
  return n;
}

/** Where from and where to, as two ruled lines. The leg you are on is the bold one. */
export function Route({ pointId, spotId, now }: { pointId: string; spotId: string; now?: 'pickup' | 'drop' }) {
  const { lang } = useI18n();
  const s = spot(spotId);
  return (
    <div className="rn-route">
      <div className="rn-leg" data-now={now === 'pickup' || undefined}>
        <PointIcon size={22} />
        <div><p className="rn-leg-k"><Rt k="rn.pickup_at" /></p><p className="rn-leg-v"><En>{pointName(pointId)}</En></p></div>
      </div>
      <div className="rn-leg" data-now={now === 'drop' || undefined}>
        {s.kind === 'cluster' ? <ClusterIcon size={22} /> : <ShelterIcon size={22} />}
        <div><p className="rn-leg-k"><Rt k="rn.deliver_to" /></p><p className="rn-leg-v">{place(s.name, s.nameHi)(lang)}</p></div>
      </div>
    </div>
  );
}

/** What a street spot adds: its kind, the sensitive-group note, the last sighting, the simulated head count and cover tonight. */
export function ClusterLines({ spotId, item, coverage, sightings, compact }: { spotId: string; item: ItemType; coverage?: Coverage[]; sightings?: Sighting[]; compact?: boolean }) {
  const { t, lang } = useI18n();
  const s = spot(spotId);
  if (s.kind !== 'cluster' || !s.approxPeople) return null;
  const cov = coverage?.filter((c) => c.spotId === spotId).sort((a, b) => b.at.localeCompare(a.at))[0];
  const kind = clusterKind({ kind: s.clusterKind });
  return (
    <div className="rn-cluster">
      {kind !== 'street' && <p><KindTag kind={kind} /></p>}
      {kind === 'hospital' && <HospitalHint />}
      {s.sensitive && (
        <p className="rn-sens" role="note"><WomenChildren size={22} /><span><Bi k="cluster.sensitive_note" /><span lang={lang}> {t('cluster.sensitive_ask')}</span></span></p>
      )}
      <SightingLine sightings={sightings} clusterId={spotId} />
      {!compact && <p lang={lang}>{t('run.load', { n: s.approxPeople, item: itemQty(item, Math.ceil((s.approxPeople * 11) / 10), lang) })} <span className="rn-sim"><Rt k="rn.demo_count" /></span></p>}
      {cov && <p lang={lang}>{t('run.covered_tonight', { by: cov.by, time: formatTime(lang, cov.at) })}</p>}
    </div>
  );
}

/** Quiet mode at a street spot: one big tap per person covered. Counts only. The count lives in the parent so the bar can read it. */
export function QuietMode({ max, counts, woke, setWoke, onTap }: { max: number; counts: { asleep: number; woke: number }; woke: boolean; setWoke: (v: boolean) => void; onTap: () => void }) {
  const total = counts.asleep + counts.woke;
  return (
    <div className="rn-quiet">
      <p className="rn-quiet-head"><Sleep size={22} /><Bi k="run.quiet_title" inline /> <span className="rn-quiet-note"><Bi k="run.quiet_note" inline /></span> <span className="rn-sim"><Icon name="info" size={16} /><Rt k="rn.demo_only" /></span></p>
      <button type="button" className="rn-count" onClick={onTap} disabled={total >= max}>
        <Num className="rn-count-n">{total}</Num>
        <span className="rn-count-l"><span className="rn-plus">+1</span> <Bi k={woke ? 'quiet.btn_woke' : 'quiet.btn_asleep'} inline /></span>
      </button>
      <button type="button" className={`switch${woke ? ' switch-on' : ''}`} role="switch" aria-checked={woke} onClick={() => setWoke(!woke)}>
        <span className="switch-track" aria-hidden="true"><span className="switch-thumb" /></span>
        <Eye size={20} /><Bi k="run.quiet_woke" inline />
      </button>
      <p className="rn-quiet-split"><Rt k="rn.quiet_split" v={{ a: counts.asleep, w: counts.woke }} /></p>
    </div>
  );
}

export function ActiveRun({ c, now, coverage, sightings, undoAt, onPicked, onDeliver, onRelease, onUndo, onQuietDone }: {
  c: Mine; now: number; coverage?: Coverage[]; sightings?: Sighting[]; undoAt: UndoAt;
  onPicked: () => void; onDeliver: () => void; onRelease: () => void; onUndo: () => void; onQuietDone: (q: { asleep: number; woke: number }) => void;
}) {
  const { t, lang } = useI18n();
  const s = spot(c.spotId);
  const mins = minutesLeft(c.expiresAt, now);
  const p = pointOf(c.pointId);
  // A women/children cluster is only ever pointed to by area (2 decimals, about 1 km) for a volunteer.
  const pin = s.lat !== null ? displayPoint({ lat: s.lat, lon: s.lon! }, s.sensitive, 'volunteer') : null;
  const dest = c.status === 'held' ? p && { lat: p.lat, lon: p.lon } : pin ? { lat: pin.lat, lon: pin.lon } : null;
  const blurred = c.status !== 'held' && !!pin?.blurred;
  const isCluster = s.kind === 'cluster';
  const share = dest ? waShareUrl(routeShareText({ label: s.name, lat: dest.lat, lng: dest.lon }, 'hi')) : undefined;
  const undoSecs = useUndoSeconds(undoAt?.until);
  const nextKey = c.status === 'held' ? 'v2.next_pick' : isCluster ? 'v2.next_quiet' : c.km ? 'v2.next_drop_km' : 'v2.next_drop';
  const [woke, setWoke] = useState(false);
  const [counts, setCounts] = useState({ asleep: 0, woke: 0 });
  const total = counts.asleep + counts.woke;
  const tap = () => {
    if (total >= c.qty) return;
    vibrate([25]);
    setCounts((k) => (woke ? { ...k, woke: k.woke + 1 } : { ...k, asleep: k.asleep + 1 }));
  };
  const holdTone = mins <= 10 ? 'stop' : mins <= 20 ? 'warn' : 'go';
  const step = c.status === 'picked' ? 2 : 1;
  const unit = itemQty(c.item, c.qty, lang).replace(/^\d+\s*/, '');
  return (
    <>
      <section className="rn-active" aria-labelledby="active-title">
        <div className="rn-card">
          <div className="rn-card-head">
            <h2 id="active-title"><Bi k="run.current" /></h2>
            {c.status === 'held' && <StatusTag tone={holdTone} icon="clock"><span lang={lang}>{t('run.hold_countdown', { n: mins })}</span></StatusTag>}
          </div>
          <div className="rn-hero">
            <ItemIcon item={c.item} size={56} />
            <Num className="rn-hero-n">{c.qty}</Num>
            <span className="rn-hero-item" lang={lang}>{unit}</span>
          </div>
          <ol className="rn-steps" aria-label={t('run.progress')}>
            <li className="done"><Icon name="check" size={18} /><Bi k="step.claimed" inline /></li>
            <li className={step === 1 ? 'now' : 'done'} aria-current={step === 1 ? 'step' : undefined}>{step === 2 && <Icon name="check" size={18} />}<Bi k="run.picked_up" inline /></li>
            <li className={step === 2 ? 'now' : ''} aria-current={step === 2 ? 'step' : undefined}><Bi k="run.delivered" inline /></li>
          </ol>
          <HoldMeter mins={mins} status={c.status === 'picked' ? 'picked' : 'held'} onKeep={onPicked} onRelease={onRelease} />
          <p className="rn-next" aria-live="polite">
            <span className="rn-next-k"><Vx k="v2.next_label" /></span>
            <span className="rn-next-v">
              <PlaceLine k={nextKey} nameEn={isCluster || c.status === 'picked' ? s.name : pointName(c.pointId)} nameHi={isCluster || c.status === 'picked' ? s.nameHi : null} v={{ n: c.qty, item: unit, km: c.km ?? '' }} />
            </span>
          </p>
          <Route pointId={c.pointId} spotId={c.spotId} now={c.status === 'held' ? 'pickup' : 'drop'} />
          <ClusterLines spotId={c.spotId} item={c.item} coverage={coverage} sightings={sightings} />
          {c.local === 'queued' && <p className="rn-note"><Bi k="need.sent_offline" /></p>}
          {blurred && <p className="rn-note"><Bi k="cluster.pin_blurred" inline /></p>}
          {c.status === 'picked' && isCluster && <QuietMode max={c.qty} counts={counts} woke={woke} setWoke={setWoke} onTap={tap} />}
          {c.status === 'picked' && <NightSafety now={now} shareHref={share} />}
          <div className="rn-tools">
            {dest && <NavigateButton lat={dest.lat} lon={dest.lon} label={s.name} />}
            <ListenButton text={runSentence({ [c.item]: c.qty }, s.nameHi ?? s.name)} lang={lang} />
          </div>
          <details className="rn-more">
            <summary><Tx k="nearby2.every_run" /></summary>
            <EveryRunHelplines bare />
          </details>
          {isCluster && <SightingButtons clusterId={c.spotId} />}
          {c.status === 'held'
            ? <div className="rn-cant"><Button variant="quiet" onClick={onRelease}><Vx k="v2.cant_make" /></Button><p className="fine"><Rt k="rn.handback_hint" /></p></div>
            : <p className="fine"><Vx k="v2.picked_cannot" /></p>}
        </div>
      </section>
      <div className={`rn-bar${undoAt ? ' has-undo' : ''}`} role="group" aria-label={rt(lang, 'rn.bar_label')}>
        {c.status === 'held' && <Button variant="primary" size="lg" block onClick={onPicked}><Bi k="run.picked_up" /></Button>}
        {c.status === 'picked' && !isCluster && <Button variant="primary" size="lg" block icon="check" onClick={onDeliver}><Bi k="run.delivered" /></Button>}
        {c.status === 'picked' && isCluster && (
          <Button variant="primary" size="lg" block icon="check" disabled={total === 0} onClick={() => onQuietDone(counts)}>
            <Bi k="run.delivered" /><Num>{total}/{c.qty}</Num>
          </Button>
        )}
        {undoAt?.kind === 'pick' && <Button variant="secondary" size="lg" onClick={onUndo}><Vx k="v2.undo_in" v={{ n: undoSecs }} /></Button>}
      </div>
    </>
  );
}

/** After "Delivered": plain words on what it covers, and the undo while it is still open. */
export function DoneBlock({ d, undoable, onUndo, onClose }: { d: Done; undoable: boolean; onUndo: () => void; onClose: () => void }) {
  const { lang } = useI18n();
  const secs = useUndoSeconds(undoable ? d.undoUntil : undefined);
  const n = peopleCovered(d.qty, d.counted);
  return (
    <>
      <section className="rn-done" role="status" aria-labelledby="done-title">
        <h2 id="done-title"><Vx k="v2.done_title" /></h2>
        <p lang={lang}>{vt(lang, 'v2.done_items', { n: d.qty, item: itemQty(d.item, d.qty, lang).replace(/^\d+\s*/, '') })}</p>
        <p className="rn-done-people"><Vx k={d.counted !== undefined ? 'v2.done_counted' : 'v2.done_people'} v={{ n }} /></p>
      </section>
      <div className="rn-bar has-undo" role="group" aria-label={rt(lang, 'rn.bar_label')}>
        <Button variant="primary" size="lg" block icon="check" onClick={onClose}><Vx k="v2.done_next" /></Button>
        {undoable && secs > 0 && <Button variant="secondary" size="lg" onClick={onUndo}><Vx k="v2.undo_in" v={{ n: secs }} /></Button>}
      </div>
    </>
  );
}
