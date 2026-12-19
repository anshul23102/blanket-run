import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import { officialOccupancy, pointName, SHELTERS, spot } from '../data';
import { Bi, useI18n } from '../i18n';
import { ITEM_META, moreItemsByGroup, POPULAR_ITEMS } from '../items';
import { Check, Droplet, Elderly, ItemIcon, People, Scooter, WomanVolunteer, WomenChildren, Wet } from '../icons';
import { useLive } from '../live';
import { ITEM_ORDER, type Counts, type ItemType, type NeedFlags, type NeedInput } from '../types';
import { Cell, FireWarning, NetStrip, Sheet, StatusTag, Stepper, Toast, Toggle, TopBar, claimStatus, fmtDate, fmtTime, useTheme, useToast } from '../ui';

const MY_SHELTER = 'br-my-shelter';
const NO_FLAGS: NeedFlags = { womenChildren: false, elderly: false, wetNight: false, womanVolunteer: false, washShelterBlankets: false };
const located = SHELTERS.filter((s) => s.locationKnown).sort((a, b) => a.name.localeCompare(b.name));

export default function Shelter({ someoneElse = false, presetShelter }: { someoneElse?: boolean; presetShelter?: string }) {
  const { t, lang } = useI18n();
  const [theme, toggleTheme] = useTheme('shelter', 'day');
  const [shelterId, setShelterId] = useState(() => presetShelter ?? localStorage.getItem(MY_SHELTER) ?? 'S002');
  const view = useLive(`/shelters/${shelterId}`, () => api.shelterView(shelterId), [shelterId]);
  const [counts, setCounts] = useState<Counts>({});
  const [people, setPeople] = useState(0);
  const [flags, setFlags] = useState<NeedFlags>(NO_FLAGS);
  const [prefilled, setPrefilled] = useState<string | null>(null);
  const [recvOpen, setRecvOpen] = useState(false);
  const [toast, showToast, closeToast] = useToast();
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!someoneElse && !presetShelter) localStorage.setItem(MY_SHELTER, shelterId);
  }, [shelterId, someoneElse, presetShelter]);

  /* Start from tonight's open request so an update is a nudge, not a re-entry. */
  useEffect(() => {
    const need = view.data?.need;
    if (someoneElse || prefilled === shelterId || view.data === null) return;
    if (need && need.status === 'open') {
      setCounts({ ...need.requested });
      setPeople(need.peopleTonight);
      setFlags({ ...NO_FLAGS, ...need.flags });
    } else {
      setCounts({});
      setPeople(0);
      setFlags(NO_FLAGS);
    }
    setPrefilled(shelterId);
  }, [view.data, shelterId, someoneElse, prefilled]);

  const total = ITEM_ORDER.reduce((s, k) => s + (counts[k] ?? 0), 0);
  /* Popular items first; everything else sits under "More items", open by itself when it already holds a count. */
  const moreGroups = useMemo(() => moreItemsByGroup(), []);
  const moreCount = moreGroups.reduce((n, g) => n + g.items.filter((i) => (counts[i] ?? 0) > 0).length, 0);
  const [moreOpen, setMoreOpen] = useState(false);
  useEffect(() => { if (moreCount > 0) setMoreOpen(true); }, [moreCount]);
  const stepper = (item: ItemType) => (
    <Stepper
      key={item}
      labelKey={`item.${item}`}
      icon={<ItemIcon item={item} size={44} />}
      value={counts[item] ?? 0}
      {...(ITEM_META[item].unit === 'servings' ? { chips: [10, 50] } : {})}
      onChange={(n) => setCounts((c) => ({ ...c, [item]: n }))}
    />
  );
  const need = view.data?.need ?? null;
  const incoming = view.data?.incoming ?? [];
  const official = officialOccupancy(shelterId);
  const s = spot(shelterId);

  async function send() {
    if (total === 0) {
      showToast({ k: 'need.nothing_yet', tone: 'warn' });
      return;
    }
    setSending(true);
    const requested: Counts = {};
    for (const k of ITEM_ORDER) if (counts[k]) requested[k] = counts[k];
    const input: NeedInput = {
      id: !someoneElse && need?.status === 'open' ? need.id : undefined,
      shelterId, requested, remaining: requested, flags, peopleTonight: people, source: someoneElse ? 'token' : 'app',
    };
    const res = await api.postNeed(input);
    setSending(false);
    if ('vibrate' in navigator) navigator.vibrate([40]);
    showToast({ k: res.status === 'queued' ? 'need.sent_offline' : res.status === 'sent' ? 'need.sent_ok' : 'err.generic', tone: res.status === 'rejected' ? 'stop' : 'ok' });
    view.refresh();
  }

  const incomingCounts = useMemo(() => {
    const c: Counts = {};
    for (const cl of incoming) c[cl.item] = (c[cl.item] ?? 0) + cl.qty;
    return c;
  }, [incoming]);

  return (
    <div className="screen phone shelter">
      <TopBar titleKey={someoneElse ? 'need.for_someone_else' : 'role.shelter'} theme={theme} onTheme={toggleTheme} />
      <NetStrip />

      {someoneElse ? (
        <div className="callout">
          <People size={32} />
          <div>
            <p className="lede"><Bi k="need.for_someone_else_hint" /></p>
          </div>
        </div>
      ) : null}

      <label className="picker">
        <span className="picker-label"><Bi k={presetShelter ? 'token.for' : someoneElse ? 'need.someone_else_where' : 'need.your_shelter'} /></span>
        <select value={shelterId} onChange={(e) => { setShelterId(e.target.value); setPrefilled(null); }} disabled={!!presetShelter}>
          {located.map((x) => (
            <option key={x.id} value={x.id}>{x.name} · {x.district}</option>
          ))}
        </select>
      </label>

      {!someoneElse && official && (
        <dl className="counts counts-shelter">
          <div>
            <dt lang={lang}>{t('board.official', { n: official.count })}</dt>
            <dd lang={lang}>{t('board.official_when', { date: fmtDate(official.reported) })} · {t('demo.simulated')}</dd>
          </div>
          {need && (
            <div>
              <dt lang={lang}>{t('board.caretaker_says', { n: need.peopleTonight })}</dt>
              <dd lang={lang}>{t('board.caretaker_when', { time: fmtTime(need.updatedAt ?? need.createdAt) })}</dd>
            </div>
          )}
        </dl>
      )}

      {!someoneElse && incoming.length > 0 && (
        <section className="incoming" aria-labelledby="incoming-title">
          <h2 id="incoming-title" className="section-title"><Scooter size={22} /><Bi k="recv.incoming" /></h2>
          <ul>
            {incoming.map((c) => (
              <li key={c.id} className="incoming-row">
                <ItemIcon item={c.item} size={36} />
                <Cell size="md">{c.qty}</Cell>
                <StatusTag s={claimStatus(c)} />
                <span className="muted">{pointName(c.pointId)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!someoneElse && need && (
        <div className="recv-row">
          <button type="button" className="btn btn-go btn-block" onClick={() => setRecvOpen(true)}>
            <Check size={24} /><Bi k="recv.button" />
          </button>
        </div>
      )}

      <form className="need-form" onSubmit={(e) => { e.preventDefault(); void send(); }}>
        <h2 className="form-title"><Bi k="need.title" /></h2>
        <div className="steppers">
          {POPULAR_ITEMS.map((item: ItemType) => stepper(item))}
        </div>
        <button
          type="button" className="btn btn-ghost btn-block more-items-toggle"
          aria-expanded={moreOpen} aria-controls="more-items" onClick={() => setMoreOpen((o) => !o)}
        >
          <Bi k={moreOpen ? 'need.fewer_items' : 'need.more_items'} />{!moreOpen && moreCount > 0 && <span className="muted"> ({moreCount})</span>}
        </button>
        {moreOpen && (
          <div id="more-items" className="more-items">
            {moreGroups.map(({ group, items }) => (
              <section key={group} className="item-group" aria-labelledby={`grp-${group}`}>
                <h3 id={`grp-${group}`} className="item-group-title"><Bi k={`group.${group}`} /></h3>
                <div className="steppers">{items.map((item: ItemType) => stepper(item))}</div>
              </section>
            ))}
          </div>
        )}

        <div className="toggles">
          <Toggle on={flags.womenChildren} onChange={(v) => setFlags((f) => ({ ...f, womenChildren: v }))} labelKey="need.women_children" icon={<WomenChildren size={34} />} />
          <Toggle on={flags.elderly} onChange={(v) => setFlags((f) => ({ ...f, elderly: v }))} labelKey="need.elderly" icon={<Elderly size={34} />} />
          <Toggle on={flags.wetNight} onChange={(v) => setFlags((f) => ({ ...f, wetNight: v }))} labelKey="need.wet" icon={<Wet size={34} />} />
          <Toggle on={!!flags.washShelterBlankets} onChange={(v) => setFlags((f) => ({ ...f, washShelterBlankets: v }))} labelKey="need.wash" icon={<Droplet size={34} />} />
          <Toggle on={!!flags.womanVolunteer} onChange={(v) => setFlags((f) => ({ ...f, womanVolunteer: v }))} labelKey="need.woman_volunteer" icon={<WomanVolunteer size={34} />} />
        </div>

        <Stepper labelKey="need.people_tonight" icon={<People size={40} />} value={people} onChange={setPeople} chips={[10, 50]} max={3000} />

        <div className="actionbar actionbar-sticky">
          <button type="submit" className="btn btn-primary btn-block btn-xl" disabled={sending} aria-busy={sending}>
            <Bi k="need.send" />
            {total > 0 && <Cell size="sm">{total}</Cell>}
          </button>
        </div>
      </form>

      {!someoneElse && (
        <a className="btn btn-ghost btn-block someone" href="#/shelter/else">
          <People size={24} /><Bi k="need.for_someone_else" />
        </a>
      )}

      <FireWarning />

      {need && (
        <ReceiveSheet
          open={recvOpen}
          onClose={() => setRecvOpen(false)}
          expected={Object.keys(incomingCounts).length ? incomingCounts : need.requested}
          onConfirm={async (received) => {
            setRecvOpen(false);
            await api.confirm(need.id, received);
            showToast({ k: 'recv.done' });
            view.refresh();
          }}
        />
      )}
      <p className="shelter-name muted">{s.name}</p>
      <Toast msg={toast} onClose={closeToast} />
    </div>
  );
}

function ReceiveSheet({ open, onClose, expected, onConfirm }: { open: boolean; onClose: () => void; expected: Counts; onConfirm: (c: Counts) => void }) {
  const [partial, setPartial] = useState(false);
  const [got, setGot] = useState<Counts>(expected);
  useEffect(() => {
    if (open) {
      setPartial(false);
      setGot(expected);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const items = ITEM_ORDER.filter((k) => (expected[k] ?? 0) > 0);
  return (
    <Sheet open={open} onClose={onClose} labelledBy="recv-title">
      <div className="confirm">
        <h2 id="recv-title" className="confirm-q"><Bi k="recv.title" /></h2>
        <ul className="recv-items">
          {items.map((k) => (
            <li key={k}><ItemIcon item={k} size={40} /><Cell size="md">{expected[k]}</Cell></li>
          ))}
        </ul>
        {!partial ? (
          <>
            <button type="button" className="btn btn-go btn-block btn-xl" onClick={() => onConfirm(expected)}><Bi k="recv.yes" /></button>
            <button type="button" className="btn btn-ghost btn-block" onClick={() => setPartial(true)}><Bi k="recv.partial" /></button>
            <button type="button" className="btn btn-ghost btn-block btn-stop-ghost" onClick={() => onConfirm({})}><Bi k="recv.no" /></button>
          </>
        ) : (
          <>
            <p className="lede"><Bi k="recv.how_many" /></p>
            {items.map((k) => (
              <Stepper key={k} labelKey={`item.${k}`} icon={<ItemIcon item={k} size={36} />} value={got[k] ?? 0} max={expected[k]} chips={[]} onChange={(n) => setGot((g) => ({ ...g, [k]: n }))} />
            ))}
            <button type="button" className="btn btn-primary btn-block btn-xl" onClick={() => onConfirm(got)}><Check size={24} /><Bi k="gen.yes" /></button>
          </>
        )}
      </div>
    </Sheet>
  );
}
