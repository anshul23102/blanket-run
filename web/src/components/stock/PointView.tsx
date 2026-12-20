import { useState } from 'react';
import { POINTS, districtOfPoint, pointName, pointOf } from '../../data';
import { useI18n } from '../../i18n';
import { Icon, ItemIcon } from '../../icons';
import { itemName } from '../../items';
import { navLinks } from '../../lib/nav';
import { Button, DefList, Ledger, LedgerRow, LinkButton, Num, SectionHeader, Skeleton } from '../ds';
import { LogStock } from './LogStock';
import { nonZero } from './stockLogic';
import { sk, St } from './text';
import { useStock } from './useStock';
import '../../stock.css';

/** `#/stock/:pointId`: one collection point, what it holds now, and the Log stock form with a confirm. */
export function PointView({ pointId, canRead, switcher, onPick }: { pointId: string; canRead: boolean; switcher?: boolean; onPick?: (id: string) => void }) {
  const { lang, t } = useI18n();
  const data = useStock(canRead);
  const [version, setVersion] = useState(0);
  const point = pointOf(pointId);
  if (!point) {
    return (
      <section className="sk-sec">
        <SectionHeader title={<St k="sk.missing_h" />} />
        <p className="sk-note" role="status"><St k="sk.missing" /></p>
        <LinkButton variant="secondary" href="#/stock"><St k="sk.back" /></LinkButton>
      </section>
    );
  }
  const record = data.stock.find((s) => s.pointId === pointId);
  const now = record ? nonZero(record.available) : [];
  const demo = point.name.startsWith('Demo');
  const hours = (point as { hours?: string }).hours; // shown only when the data has it; today it has none
  const maps = navLinks({ lat: point.lat, lng: point.lon }, pointName(pointId)).google;
  const district = districtOfPoint(pointId);
  return (
    <>
      {switcher && (
        <label className="sk-pick">
          <span className="fine"><St k="sk.choose" /></span>
          <select value={pointId} onChange={(e) => onPick?.(e.target.value)}>
            {POINTS.map((p) => <option key={p.id} value={p.id}>{pointName(p.id)} ({t('demo.tag')})</option>)}
          </select>
        </label>
      )}
      <section className="sk-sec" aria-labelledby="sk-pt-h">
        <h2 id="sk-pt-h" className="sk-pt"><span lang="en">{pointName(pointId)}</span></h2>
        {demo && <p className="fine sk-open"><Icon name="info" size={18} /><St k="sk.demo_point" /></p>}
        <DefList items={[
          ...(district ? [[<St k="sk.district" />, <span lang="en">{district}</span>] as [React.ReactNode, React.ReactNode]] : []),
          ...(hours ? [[<St k="sk.hours" />, hours] as [React.ReactNode, React.ReactNode]] : []),
          [<St k="sk.where" />, <a href={maps} target="_blank" rel="noreferrer"><St k="sk.maps" /></a>],
        ]} />
      </section>

      <section className="sk-sec" aria-labelledby="sk-now-h">
        <SectionHeader id="sk-now-h" title={<St k="sk.now_h" />} count={now.length || undefined} />
        {data.loading ? <Skeleton lines={3} /> : !data.readable ? (
          <p className="sk-note"><St k="sk.now_unseen" /></p>
        ) : now.length === 0 ? (
          <p className="sk-note"><St k="sk.now_none" /></p>
        ) : (
          <Ledger aria-label={sk(lang, 'sk.now_h')}>
            {now.map(([k, n]) => (
              <LedgerRow key={k} density="dense" title={<span className="sk-item"><ItemIcon item={k} size={28} /><span lang={lang}>{itemName(k, lang)}</span></span>} action={<Num className="sk-count">{n}</Num>} />
            ))}
          </Ledger>
        )}
      </section>

      <LogStock key={`${pointId}-${version}-${record?.version ?? 0}-${data.loading ? 'l' : 'r'}`} pointId={pointId} initial={record?.available ?? {}} onSaved={() => { setVersion((v) => v + 1); data.refresh(); }} />
      <p className="sk-back"><Button variant="quiet" onClick={() => { location.hash = '#/stock'; }}><Icon name="back" size={20} /><St k="sk.back" /></Button></p>
    </>
  );
}
