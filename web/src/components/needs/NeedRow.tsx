import type { ReactNode } from 'react';
import { StatusTag, LedgerRow, Num } from '../ds';
import { Icon, ItemIcon } from '../../icons';
import { itemName } from '../../items';
import { useI18n } from '../../i18n';
import { ITEM_ORDER, type ColdNight } from '../../types';
import { reasonFlags, scoreTone, type NeedRow } from '../../lib/needs-view';
import { spotLabel } from './place';
import { districtName, nt } from './text';

/** The reason in words: cold level, how much is missing, then the flags. One language. */
export function reasonLine(row: NeedRow, night: ColdNight, lang: 'hi' | 'en'): string {
  const parts = [nt(lang, `n.cold_${night.level}`), nt(lang, 'n.missing', { n: row.units })];
  for (const r of reasonFlags(row.need, row.shelter, night)) parts.push(nt(lang, `n.why_${r}`));
  return parts.join(' · ');
}

/** Up to three items with the most missing, named in words with their counts; "+N" for the rest. */
export function ItemChips({ remaining, max = 3 }: { remaining: Record<string, number | undefined>; max?: number }) {
  const { lang } = useI18n();
  const list = ITEM_ORDER.map((k) => ({ k, q: Math.max(0, remaining[k] ?? 0) })).filter((x) => x.q > 0).sort((a, b) => b.q - a.q);
  const shown = list.slice(0, max);
  return (
    <>
      {shown.map(({ k, q }) => (
        <span key={k}><ItemIcon item={k} size={18} /><span lang={lang}>{itemName(k, lang)}</span> <Num>{q}</Num></span>
      ))}
      {list.length > max && <span lang={lang}>+{list.length - max}</span>}
    </>
  );
}

export function NeedLedgerRow({ row, rank, night, current }: { row: NeedRow; rank: number; night: ColdNight; current: boolean }) {
  const { lang } = useI18n();
  const place = spotLabel(row.need.shelterId, lang);
  const review = !!row.need.needsReview;
  const tone = scoreTone(row.score, review);
  const tag: ReactNode = (
    <div className="nd-tags">
      <StatusTag tone={tone === 'idle' ? 'idle' : tone} icon={tone === 'stop' ? 'alert' : tone === 'warn' ? 'clock' : review ? 'info' : 'help_circle'}>
        <span lang={lang}>{nt(lang, 'n.score', { n: row.score })}</span>
      </StatusTag>
      {review && <StatusTag tone="info" icon="eye"><span lang={lang}>{nt(lang, 'n.review_tag')}</span></StatusTag>}
    </div>
  );
  return (
    <LedgerRow
      tone={tone}
      rank={rank}
      title={place.node}
      tag={tag}
      why={<span lang={lang}>{reasonLine(row, night, lang)}</span>}
      meta={
        <>
          <span lang={lang}><Icon name="pin" size={18} />{districtName(lang, place.district)}</span>
          <ItemChips remaining={row.need.remaining} />
        </>
      }
      href={`#/needs/${encodeURIComponent(row.need.id)}`}
      current={current}
      titleAs="h3"
    />
  );
}
