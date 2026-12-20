import { useMemo } from 'react';
import { api } from '../../api';
import { pointName, spot } from '../../data';
import { itemQty, useI18n } from '../../i18n';
import { Icon } from '../../icons';
import { useLive } from '../../live';
import type { BoardNeed, Claim } from '../../types';
import { minutesLeft, useNow } from '../../ui';
import { Button, DefList, Ledger, LedgerRow, LinkButton, Num, SectionHeader, Skeleton, StatusTag, type Tone } from '../ds';
import { En } from '../RunFlow';
import { onTheWayOrder } from './mine';
import { place, rt, Rs, Rt } from './text';

/** Where a claim is going: the need's spot when the board knows it. */
function destOf(c: Claim, needs: BoardNeed[]) {
  const n = needs.find((x) => x.id === c.needId);
  return n ? spot(n.shelterId) : null;
}

function holdTag(c: Claim, now: number): { tone: Tone; key: string; n: number } {
  if (c.status === 'picked') return { tone: 'info', key: 'rn.c_tag_picked', n: 0 };
  const m = minutesLeft(c.expiresAt, now);
  if (m <= 0) return { tone: 'stop', key: 'rn.c_tag_over', n: 0 };
  if (m <= 10) return { tone: 'stop', key: 'rn.c_tag_soon', n: m };
  return { tone: 'warn', key: 'rn.c_tag_left', n: m };
}

function ClaimRow({ c, needs, now }: { c: Claim; needs: BoardNeed[]; now: number }) {
  const { lang } = useI18n();
  const dest = destOf(c, needs);
  const tag = holdTag(c, now);
  const slots = { point: () => <En>{pointName(c.pointId)}</En>, place: dest ? place(dest.name, dest.nameHi) : () => <span>{rt(lang, 'rn.c_unknown')}</span> };
  const unit = itemQty(c.item, c.qty, lang).replace(/^\d+\s*/, '');
  return (
    <LedgerRow
      tone={tag.tone === 'info' ? 'info' : tag.tone}
      href={`#/runs/${encodeURIComponent(c.id)}`}
      title={<span lang={lang}><Num>{c.qty}</Num> {unit}</span>}
      tag={<StatusTag tone={tag.tone} icon={c.status === 'picked' ? 'route' : 'clock'}><Rt k={tag.key} v={{ n: tag.n }} dual={tag.key === 'rn.c_tag_soon' || tag.key === 'rn.c_tag_over'} /></StatusTag>}
      why={<Rs k={c.status === 'picked' ? 'rn.c_why_picked' : 'rn.c_why_held'} slots={slots} />}
      action={<span className="rn-open"><Rt k="rn.c_open" /></span>}
    />
  );
}

/** Coordinator: runs on the way, holds that end soonest first. Reads the board only when this component is on screen. */
export function OnTheWay() {
  const { lang } = useI18n();
  const live = useLive('/board', api.board);
  const now = useNow(15_000);
  const list = useMemo(() => onTheWayOrder(live.data?.activeClaims ?? [], now), [live.data, now]);
  const held = list.filter((c) => c.status === 'held').length;
  return (
    <section className="rn-sec" aria-labelledby="otw-h">
      <SectionHeader id="otw-h" title={<Rt k="rn.c_title" />} count={live.data ? list.length : undefined} />
      <p className="fine rn-sec-note"><Rt k="rn.c_note" /></p>
      {!live.data && !live.error && <Skeleton lines={3} />}
      {!live.data && !!live.error && <p className="rn-err" role="alert"><Rt k="rn.c_err" /></p>}
      {live.data && list.length === 0 && <p className="rn-empty" role="status"><Icon name="check_circle" size={24} /><Rt k="rn.c_none" /></p>}
      {live.data && list.length > 0 && (
        <>
          <p className="fine" lang={lang}>{rt(lang, 'rn.c_counts', { held, picked: list.length - held })}</p>
          <Ledger as="ol" aria-label={rt(lang, 'rn.c_title')}>
            {list.map((c) => <ClaimRow key={c.id} c={c} needs={live.data!.needs} now={now} />)}
          </Ledger>
        </>
      )}
    </section>
  );
}

/** `#/runs/:claimId` for a coordinator: one run in flight, read only. */
export function ClaimDetail({ id }: { id: string }) {
  const { lang } = useI18n();
  const live = useLive('/board', api.board);
  const now = useNow(15_000);
  const c = live.data?.activeClaims.find((x) => x.id === id);
  if (!live.data) return live.error ? <p className="rn-err" role="alert"><Rt k="rn.c_err" /></p> : <Skeleton lines={4} />;
  if (!c) return <p className="rn-missing" role="status"><Rt k="rn.c_missing" /></p>;
  const dest = destOf(c, live.data.needs);
  const tag = holdTag(c, now);
  return (
    <section className="rn-sec" aria-labelledby="cd-h">
      <SectionHeader id="cd-h" title={<Rt k="rn.detail_title" />} />
      <DefList items={[
        [<Rt k="rn.c_item" />, <span lang={lang}><Num>{c.qty}</Num> {itemQty(c.item, c.qty, lang).replace(/^\d+\s*/, '')}</span>],
        [<Rt k="rn.c_status" />, <StatusTag tone={tag.tone} icon={c.status === 'picked' ? 'route' : 'clock'}><Rt k={tag.key} v={{ n: tag.n }} /></StatusTag>],
        [<Rt k="rn.c_from" />, <En>{pointName(c.pointId)}</En>],
        [<Rt k="rn.c_to" />, dest ? place(dest.name, dest.nameHi)(lang) : <Rt k="rn.c_unknown" />],
      ]} />
      <div className="rn-actions">
        <LinkButton variant="secondary" href={`#/needs/${encodeURIComponent(c.needId)}`}><Rt k="rn.c_need" /></LinkButton>
        <Button variant="quiet" onClick={() => { location.hash = '#/runs'; }}><Rt k="rn.c_back" /></Button>
      </div>
    </section>
  );
}
