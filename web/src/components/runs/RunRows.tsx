import { pointName, spot } from '../../data';
import { itemQty, useI18n } from '../../i18n';
import { Icon } from '../../icons';
import { itemName } from '../../items';
import type { Coverage, Run, Sighting } from '../../types';
import { Button, Ledger, LedgerRow, Num, StatusTag } from '../ds';
import { En } from '../RunFlow';
import { SightingButtons } from '../Sightings';
import { ClusterLines } from './ActiveRun';
import { place, rt, Rs, Rt } from './text';

/** One ranked run as a ledger row: what, how far, why in words, one action. Only the top row carries the primary button. */
export function RunRow({ r, rank, coverage, sightings, highlight, busy, disabled, onClaim }: {
  r: Run; rank: number; coverage?: Coverage[]; sightings?: Sighting[]; highlight: boolean; busy: boolean; disabled: boolean; onClaim: () => void;
}) {
  const { lang, t } = useI18n();
  const s = spot(r.shelterId);
  const unit = itemQty(r.item, r.qty, lang).replace(/^\d+\s*/, '');
  const qtyText = itemQty(r.item, r.qty, lang);
  const first = rank === 1;
  const itemWord = lang === 'en' ? itemName(r.item, 'en').toLowerCase() : itemName(r.item, 'hi');
  const slots = { place: place(s.name, s.nameHi), point: () => <En>{pointName(r.pointId)}</En> };
  return (
    <LedgerRow
      as="li"
      className={highlight ? 'rn-row-next' : undefined}
      tone={first ? 'stop' : 'warn'}
      rank={rank}
      titleAs="h3"
      title={<span lang={lang}><Num>{r.qty}</Num> {unit}</span>}
      tag={<StatusTag tone={first ? 'stop' : 'warn'}><Rt k={first ? 'rn.tag_now' : 'rn.tag_tonight'} /></StatusTag>}
      why={s.kind === 'cluster' && s.approxPeople
        ? <Rs k="rn.why_cluster" v={{ n: s.approxPeople }} slots={slots} />
        : <Rs k="rn.why_shelter" v={{ item: itemWord }} slots={slots} />}
      meta={
        <>
          <span><Icon name="route" size={18} /><span lang={lang}>{rt(lang, 'rn.meta_km', { km: r.distanceKm })}</span></span>
          <span lang={lang}>{rt(lang, 'rn.meta_score', { n: r.priority })}</span>
          {s.kind === 'cluster' && <span className="rn-sim"><Rt k="rn.demo_count" /></span>}
          {s.kind === 'cluster' && <span className="rn-sim"><Icon name="info" size={16} /><Rt k="rn.demo_only" /></span>}
        </>
      }
      action={
        <Button
          variant={first && !disabled ? 'primary' : 'secondary'}
          size="lg"
          onClick={onClaim}
          disabled={busy || disabled}
          aria-busy={busy}
          aria-label={`${t('run.claim_short')}: ${qtyText} · ${s.nameHi && lang === 'hi' ? s.nameHi : s.name}`}
        >
          {t('run.claim_short')}
        </Button>
      }
    >
      {s.kind === 'cluster' && <ClusterLines spotId={r.shelterId} item={r.item} coverage={coverage} sightings={sightings} compact />}
      {(r.flags?.womanVolunteer || r.flags?.washShelterBlankets) && (
        <ul className="rn-flags" aria-label={t('run.notes')}>
          {r.flags.womanVolunteer && <li lang={lang}>{t('run.flag_woman')}</li>}
          {r.flags.washShelterBlankets && <li lang={lang}>{t('run.flag_wash')}</li>}
        </ul>
      )}
      {s.kind === 'cluster' && <SightingButtons clusterId={r.shelterId} />}
    </LedgerRow>
  );
}

export function RunList({ children, label }: { children: React.ReactNode; label: string }) {
  return <Ledger as="ol" aria-label={label} className="rn-list">{children}</Ledger>;
}
