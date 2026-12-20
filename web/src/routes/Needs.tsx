import { useMemo, useState } from 'react';
import '../needs.css';
import { api, isDemo } from '../api';
import { districtOfPoint, districtOfSpot, SHELTERS, SPOTS } from '../data';
import { formatTime, useI18n } from '../i18n';
import { itemName } from '../items';
import { useLive } from '../live';
import { Banner, Button, ErrorState, FilterTabs, Field, Ledger, SectionHeader, Skeleton } from '../components/ds';
import { NeedDetail } from '../components/needs/NeedDetail';
import { NeedLedgerRow } from '../components/needs/NeedRow';
import { districtName, nt } from '../components/needs/text';
import { districtLabels, metCount, NEED_TABS, openByDistrict, rankNeeds, tabCounts, type NeedTab } from '../lib/needs-view';
import { NO_FILTER, type BoardFilter } from '../lib/board-next';
import { ITEM_ORDER, type BoardView } from '../types';
import { useNow } from '../ui';

const PAGE = 40;
const DISTRICTS = districtLabels(SHELTERS);

/** #/needs and #/needs/:needId. Every open request ranked by core's priority(), with the reason in words. */
export default function Needs({ rest = [] }: { rest?: string[] }) {
  const { lang } = useI18n();
  const { data, error, updatedAt, refresh } = useLive<BoardView>('/board', api.board);
  const now = useNow(15_000);
  const [tab, setTab] = useState<NeedTab>('all');
  const [filter, setFilter] = useState<BoardFilter>(NO_FILTER);
  const [limit, setLimit] = useState(PAGE);
  const needId = rest[0] ? decodeURIComponent(rest[0]) : '';
  const L = (k: string, v?: Record<string, string | number>) => nt(lang, k, v);

  const base = useMemo(
    () => (data ? { data, spots: SPOTS, districtOfSpot, districtOfPoint } : null),
    [data],
  );
  const rows = useMemo(() => (base ? rankNeeds({ ...base, filter, tab }) : []), [base, filter, tab]);
  const counts = useMemo(() => (base ? tabCounts({ ...base, filter }) : null), [base, filter]);
  const everyRow = useMemo(() => (base ? rankNeeds(base) : []), [base]);
  const perDistrict = useMemo(() => (data ? openByDistrict(DISTRICTS, data.needs, districtOfSpot) : DISTRICTS.map((label) => ({ label, open: 0 }))), [data]);
  const detail = needId ? everyRow.find((r) => r.need.id === needId) ?? null : null;
  const filtered = filter.district !== '' || filter.item !== '' || tab !== 'all';
  const setF = (patch: Partial<BoardFilter>) => { setFilter((f) => ({ ...f, ...patch })); setLimit(PAGE); };
  const clear = () => { setFilter(NO_FILTER); setTab('all'); setLimit(PAGE); };

  const tabItems = NEED_TABS.map((id) => ({ id, label: <span lang={lang}>{L(`n.f_${id}`)}</span>, count: counts ? counts[id] : undefined }));

  return (
    <div className="nd-page" data-detail={needId ? '1' : '0'}>
      <header className="nd-head">
        <h1 lang={lang}>{L('n.title')}</h1>
        <p className="nd-sub" lang={lang}>{L('n.sub')}</p>
        {/* The line is always there (a blank one until the first answer) so the page does not jump when the data arrives. */}
        <p className="fine" lang={lang} aria-hidden={updatedAt ? undefined : true}>{updatedAt ? L('n.updated', { time: formatTime(lang, updatedAt) }) : '\u00a0'}</p>
        {isDemo() && <Banner tone="info" word={false}><span lang={lang}>{L('n.demo')}</span></Banner>}
      </header>

      <div className="nd-filters">
        <FilterTabs items={tabItems} value={tab} onChange={(t) => { setTab(t); setLimit(PAGE); }} label={L('n.filters')} />
        <div className="nd-selects">
          <Field label={<span lang={lang}>{L('n.district')}</span>} hint={<span lang={lang}>{L('n.district_note')}</span>}>
            {(p) => (
              <select {...p} className="nd-select" value={filter.district} onChange={(e) => setF({ district: e.target.value })}>
                <option value="">{L('n.any_district')}</option>
                {perDistrict.map((d) => (
                  <option key={d.label} value={d.label}>{L('n.district_opt', { name: districtName(lang, d.label), n: d.open })}</option>
                ))}
              </select>
            )}
          </Field>
          <Field label={<span lang={lang}>{L('n.item')}</span>}>
            {(p) => (
              <select {...p} className="nd-select" value={filter.item} onChange={(e) => setF({ item: e.target.value })}>
                <option value="">{L('n.any_item')}</option>
                {ITEM_ORDER.map((k) => <option key={k} value={k}>{itemName(k, lang)}</option>)}
              </select>
            )}
          </Field>
          {filtered && <Button variant="quiet" onClick={clear}><span lang={lang}>{L('n.clear')}</span></Button>}
        </div>
      </div>

      {!data && error ? (
        <ErrorState onRetry={refresh} />
      ) : !data ? (
        <div role="status" aria-live="polite" aria-label={L('n.loading')}><Skeleton lines={6} /></div>
      ) : (
        <div className="nd-body">
          <section className="nd-list" aria-labelledby="nd-list-h">
            <SectionHeader id="nd-list-h" title={<span lang={lang}>{L('n.list')}</span>} count={rows.length} />
            {rows.length === 0 ? (
              everyRow.length === 0 ? (
                <p className="nd-empty" lang={lang}>{L('n.none_at_all')}</p>
              ) : (
                <div className="nd-empty-state">
                  <h3 lang={lang}>{L('n.none_title')}</h3>
                  <p lang={lang}>{L('n.none_body')}</p>
                  <Button variant="secondary" onClick={clear}><span lang={lang}>{L('n.clear')}</span></Button>
                </div>
              )
            ) : (
              <>
                <Ledger as="ol" aria-label={L('n.list')}>
                  {rows.slice(0, limit).map((r, i) => (
                    <NeedLedgerRow key={r.need.id} row={r} rank={i + 1} night={data.night} current={r.need.id === needId} />
                  ))}
                </Ledger>
                {rows.length > limit && (
                  <div className="nd-more">
                    <p className="fine" lang={lang}>{L('n.shown_of', { shown: limit, n: rows.length })}</p>
                    <Button variant="secondary" onClick={() => setLimit((l) => l + PAGE)}><span lang={lang}>{L('n.more', { n: Math.min(PAGE, rows.length - limit) })}</span></Button>
                  </div>
                )}
              </>
            )}
            {metCount(data.needs) > 0 && <p className="fine nd-met" lang={lang}>{L('n.met', { n: metCount(data.needs) })}</p>}
          </section>

          <aside className="nd-pane" aria-label={L('n.why_h')}>
            {detail ? (
              <NeedDetail row={detail} data={data} now={now} backHref="#/needs" onChanged={refresh} />
            ) : needId ? (
              <div className="nd-detail">
                <a className="nd-back" href="#/needs" lang={lang}>{L('n.back')}</a>
                <p lang={lang}>{L('n.not_found')}</p>
              </div>
            ) : (
              <div className="nd-detail nd-detail-empty">
                <h2 lang={lang}>{L('n.detail_empty_title')}</h2>
                <p lang={lang}>{L('n.detail_empty')}</p>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
