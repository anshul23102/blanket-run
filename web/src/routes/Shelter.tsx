import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, isDemo, onSettled } from '../api';
import { officialOccupancy, pointName, SHELTERS, spot } from '../data';
import { Bi, Stacked, formatDate, formatTime, useI18n, useShowBoth } from '../i18n';
import { ITEM_META, moreItemsByGroup, POPULAR_ITEMS } from '../items';
import { Icon, Check, Droplet, Elderly, ItemIcon, People, Phone, Scooter, WomanVolunteer, WomenChildren, Wet } from '../icons';
import { useLive } from '../live';
import { HELPLINES, ITEM_ORDER, type Counts, type ItemType, type NeedFlags, type NeedInput } from '../types';
import { Cell, FireWarning, NetStrip, Sheet, StatusTag, Stepper, Toast, Toggle, TopBar, claimStatus, useNow, useOnline, usePending, useTheme, useToast } from '../ui';
import { ShelterPicker, s2 } from '../components/ShelterPicker';
import { ShelterStepper } from '../components/ShelterStepper';
import {
  KEY_SHELTER, PRESETS, cleanCounts, itemsPhrase, maxFor, pushRecent, readLast, readRecent, totalOf, writeLast, type LastNeed,
} from '../components/shelterLogic';
import '../components/shelter2.css';
import '../shelter3.css';

const MY_SHELTER = KEY_SHELTER;
/** Seconds the caretaker can still cancel after saying Yes. */
const UNDO_SECONDS = 6;
const NO_FLAGS: NeedFlags = { womenChildren: false, elderly: false, wetNight: false, womanVolunteer: false, washShelterBlankets: false };
const located = SHELTERS.slice().sort((a, b) => a.name.localeCompare(b.name));

/** The active language from the screen's own strings; both only per lib/langPolicy.ts. */
function Sx({ k, v, className, dual }: { k: string; v?: Record<string, string | number>; className?: string; dual?: boolean }) {
  return <Stacked k={k} dual={dual} className={className} text={(l) => s2(l, k, v)} />;
}

interface Draft { counts: Counts; people: number; flags: NeedFlags }

export default function Shelter({ someoneElse = false, presetShelter }: { someoneElse?: boolean; presetShelter?: string }) {
  const { t, lang, other } = useI18n();
  const both = useShowBoth();
  const [theme, toggleTheme] = useTheme('shelter', 'day');
  /* No silent default: a first-time caretaker must choose their own shelter before anything can be sent. */
  const [shelterId, setShelterId] = useState(() => presetShelter ?? localStorage.getItem(MY_SHELTER) ?? '');
  const view = useLive(`/shelters/${shelterId || 'none'}`, () => (shelterId ? api.shelterView(shelterId) : Promise.resolve({ need: null, incoming: [] })), [shelterId]);
  const [counts, setCounts] = useState<Counts>({});
  const [people, setPeople] = useState(0);
  const [flags, setFlags] = useState<NeedFlags>(NO_FLAGS);
  const [prefilled, setPrefilled] = useState<string | null>(null);
  const [recvOpen, setRecvOpen] = useState(false);
  const [toast, showToast, closeToast] = useToast();
  const [draft, setDraft] = useState<Draft | null>(null); // the read-back sheet is open for this
  const [hold, setHold] = useState<{ draft: Draft; left: number } | null>(null); // said Yes, can still cancel
  const [note, setNote] = useState<string | null>(null);
  const [recent, setRecent] = useState<string[]>(() => readRecent());
  const [last, setLast] = useState<LastNeed | null>(() => readLast());
  const online = useOnline();
  const pending = usePending();
  const now = useNow(30_000);
  const keepOwn = !someoneElse && !presetShelter;

  useEffect(() => {
    if (!someoneElse && !presetShelter && shelterId) {
      localStorage.setItem(MY_SHELTER, shelterId);
      setRecent(pushRecent(shelterId));
    }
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

  /* A request that waited in the outbox settles later: reflect it in the status card. */
  useEffect(() => onSettled((req, res) => {
    if (req.kind !== 'need') return;
    setLast((l) => {
      if (!l || l.shelterId !== (req.body as NeedInput | null)?.shelterId) return l;
      const next: LastNeed = { ...l, state: res.status === 'sent' ? 'sent' : 'rejected' };
      writeLast(next);
      return next;
    });
    view.refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), []);

  const total = totalOf(counts);
  /* Popular items first; everything else sits under "More items", open by itself when it already holds a count. */
  const moreGroups = useMemo(() => moreItemsByGroup(), []);
  const moreCount = moreGroups.reduce((n, g) => n + g.items.filter((i) => (counts[i] ?? 0) > 0).length, 0);
  const [moreOpen, setMoreOpen] = useState(false);
  useEffect(() => { if (moreCount > 0) setMoreOpen(true); }, [moreCount]);

  /* One polite live region for the whole screen: it speaks the last stepper change once you stop pressing. */
  const [spoken, setSpoken] = useState('');
  const speakTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const announce = (text: string) => { clearTimeout(speakTimer.current); speakTimer.current = setTimeout(() => setSpoken(text), 600); };
  useEffect(() => () => clearTimeout(speakTimer.current), []);

  const stepper = (item: ItemType) => {
    const name = t(`item.${item}`);
    const v = counts[item] ?? 0;
    return (
      <ShelterStepper
        key={item}
        labelKey={`item.${item}`}
        icon={<ItemIcon item={item} size={44} />}
        value={v}
        max={maxFor(item)}
        chips={ITEM_META[item].unit === 'servings' ? [10, 50] : [5, 10]}
        decLabel={s2(lang, 's2.dec', { item: name })}
        incLabel={s2(lang, 's2.inc', { item: name })}
        valueLabel={`${name}: ${v}`}
        onChange={(n) => { setCounts((c) => ({ ...c, [item]: n })); announce(s2(lang, 's2.sr_changed', { item: name, n })); }}
      />
    );
  };
  const need = view.data?.need ?? null;
  const incoming = view.data?.incoming ?? [];
  const official = shelterId ? officialOccupancy(shelterId) : null;
  const s = shelterId ? spot(shelterId) : null;
  const myLast = keepOwn && last && last.shelterId === shelterId ? last : null;

  /* ---- sending: form or bundle -> read-back -> Yes -> short cancel window -> send ---- */
  const current = (): Draft => ({ counts: cleanCounts(counts), people, flags });
  function review(d: Draft) {
    if (!shelterId) { setNote(s2(lang, 's2.need_shelter')); return; }
    if (totalOf(d.counts) === 0) { showToast({ k: 'need.nothing_yet', tone: 'warn' }); return; }
    setNote(null);
    setDraft(d);
  }
  function adopt(d: Draft) { setCounts({ ...d.counts }); setPeople(d.people); setFlags(d.flags); }

  const commit = useCallback(async (d: Draft) => {
    const requested = cleanCounts(d.counts);
    const input: NeedInput = {
      id: !someoneElse && need?.status === 'open' ? need.id : undefined,
      shelterId, requested, remaining: requested, flags: d.flags, peopleTonight: d.people, source: someoneElse ? 'token' : 'app',
    };
    const res = await api.postNeed(input);
    if ('vibrate' in navigator) navigator.vibrate([40]);
    if (keepOwn) {
      const rec: LastNeed = { shelterId, at: new Date().toISOString(), counts: requested, people: d.people, flags: d.flags, state: res.status === 'queued' ? 'queued' : res.status === 'sent' ? 'sent' : 'rejected' };
      writeLast(rec);
      setLast(rec);
    }
    showToast({ k: res.status === 'queued' ? 'need.sent_offline' : res.status === 'sent' ? 'need.sent_ok' : 'err.generic', tone: res.status === 'rejected' ? 'stop' : 'ok' });
    view.refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shelterId, someoneElse, need?.id, need?.status, keepOwn]);
  const commitRef = useRef(commit);
  commitRef.current = commit;
  const holdRef = useRef(hold);
  holdRef.current = hold;

  function confirm(d: Draft) {
    setDraft(null);
    adopt(d);
    setHold({ draft: d, left: UNDO_SECONDS });
  }
  useEffect(() => {
    if (!hold) return;
    if (hold.left <= 0) {
      const d = hold.draft;
      setHold(null);
      void commitRef.current(d);
      return;
    }
    const id = setTimeout(() => setHold((h) => (h ? { ...h, left: h.left - 1 } : h)), 1000);
    return () => clearTimeout(id);
  }, [hold]);
  /* Leaving the screen or the app while the window is open means "send it now", never "lose it". */
  useEffect(() => {
    const flush = () => {
      const h = holdRef.current;
      if (h) { holdRef.current = null; setHold(null); void commitRef.current(h.draft); }
    };
    const onVis = () => { if (document.visibilityState === 'hidden') flush(); };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', flush);
    return () => { document.removeEventListener('visibilitychange', onVis); window.removeEventListener('pagehide', flush); flush(); };
  }, []);
  function undo() {
    setHold(null);
    setNote(s2(lang, 's2.cancelled'));
  }
  useEffect(() => { if (!note) return; const id = setTimeout(() => setNote(null), 6000); return () => clearTimeout(id); }, [note]);

  const incomingCounts = useMemo(() => {
    const c: Counts = {};
    for (const cl of incoming) c[cl.item] = (c[cl.item] ?? 0) + cl.qty;
    return c;
  }, [incoming]);

  /* ---- status card ---- */
  const open = need?.status === 'open';
  const showStatus = !!myLast && !hold && (myLast.state !== 'sent' || open || view.data === null);
  const mins = myLast ? Math.max(0, Math.floor((now - new Date(myLast.at).getTime()) / 60_000)) : 0;
  const ago = mins < 1 ? s2(lang, 's2.ago_now') : mins < 60 ? s2(lang, 's2.ago_min', { n: mins }) : s2(lang, 's2.ago_hr', { n: Math.floor(mins / 60) });
  const statusTone = !myLast ? '' : myLast.state === 'rejected' ? 'stop' : myLast.state === 'queued' ? 'warn' : 'go';

  return (
    <div className="screen shelter">
      <TopBar titleKey={someoneElse ? 'need.for_someone_else' : 'role.shelter'} theme={theme} onTheme={toggleTheme} />
      <NetStrip />
      <div className="phone shelter-body">
      <div className="sh2-sr" role="status" aria-live="polite" aria-atomic="true" lang={lang}>{spoken}</div>

      {someoneElse ? (
        <p className="sh3-intro">
          <People size={32} />
          <span><Bi k="need.for_someone_else_hint" /></span>
        </p>
      ) : null}

      <div className="sh-cols">
      <div className="sh-left">
      <div className="pad"><ShelterPicker
        options={located}
        value={shelterId}
        recent={keepOwn || someoneElse ? recent : []}
        locked={!!presetShelter}
        labelKey={presetShelter ? 'token.for' : someoneElse ? 'need.someone_else_where' : 'need.your_shelter'}
        onChange={(id) => { setShelterId(id); setPrefilled(null); setNote(null); }}
      /></div>

      {note && <p className="sh3-note" role="status" lang={lang}>{note}</p>}

      {shelterId && (
        <>
          {showStatus && myLast && (
            <section className={`sh2-status sh2-status-${statusTone}`} aria-labelledby="sh2-status-t">
              <h2 id="sh2-status-t">
                {myLast.state === 'rejected' ? <Icon name="alert" size={26} /> : myLast.state === 'queued' ? <Icon name="wifi_off" size={26} /> : <Check size={26} />}
                <Sx k={myLast.state === 'queued' ? 's2.status_queued' : myLast.state === 'rejected' ? 's2.status_rejected' : 's2.status_sent'} />
              </h2>
              <p><strong>{itemsPhrase(lang, myLast.counts)}</strong></p>
              <p className="muted">{s2(lang, 's2.at', { time: formatTime(lang, myLast.at), ago })}</p>
              {myLast.state === 'sent' && (
                <>
                  <p><Sx k={incoming.length > 0 ? 's2.status_coming' : 's2.status_waiting'} /></p>
                  {isDemo() && <p className="muted" lang={lang}>{s2(lang, 's2.demo')}</p>}
                </>
              )}
              {myLast.state === 'queued' && (
                <>
                  <p><Sx k="s2.status_queued_hint" /></p>
                  {pending > 0 && <p className="muted">{s2(lang, 's2.waiting_n', { n: pending })}{online ? '' : ` · ${t('net.offline')}`}</p>}
                </>
              )}
              {myLast.state === 'rejected' && <p><Sx k="s2.status_rejected_hint" /></p>}
              {myLast.state !== 'sent' && (
                <a className="sh2-call" href={`tel:${HELPLINES.dusib}`}>
                  <Phone size={28} /><span><strong>{s2(lang, 's2.call')}</strong></span>
                </a>
              )}
            </section>
          )}

          {!someoneElse && official && (
            <dl className="counts counts-shelter">
              <div>
                <dt lang={lang}>{t('board.official', { n: official.count })}</dt>
                <dd lang={lang}>{t('board.official_when', { date: formatDate(lang, official.reported) })} · {t('demo.simulated')}</dd>
              </div>
              {need && (
                <div>
                  <dt lang={lang}>{t('board.caretaker_says', { n: need.peopleTonight })}</dt>
                  <dd lang={lang}>{t('board.caretaker_when', { time: formatTime(lang, need.updatedAt ?? need.createdAt) })}</dd>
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
              <button type="button" className="btn btn-secondary btn-lg btn-block" onClick={() => setRecvOpen(true)}>
                <Check size={24} /><Bi k="recv.button" />
              </button>
            </div>
          )}

        </>
      )}
      </div>

      <div className="sh-right">
      {!shelterId && (
        <a className="sh2-call" href={`tel:${HELPLINES.dusib}`}>
          <Phone size={32} />
          <span><strong>{s2(lang, 's2.call')}</strong><small>{s2(lang, 's2.call_sub')}</small></span>
        </a>
      )}
      {shelterId && (
        <>
          <section className="sh2-quick" aria-labelledby="sh2-quick-t">
            <h2 id="sh2-quick-t"><Sx k="s2.quick" /></h2>
            <p className="sh2-note"><Sx k="s2.quick_hint" /></p>
            <div className="sh2-presets">
              {myLast && totalOf(myLast.counts) > 0 && (
                <button type="button" className="sh2-preset" onClick={() => review({ counts: myLast.counts, people: myLast.people, flags: myLast.flags })}>
                  <Check size={28} />
                  <span><Sx k="s2.same_again" /><small lang={lang}>{itemsPhrase(lang, myLast.counts)}</small></span>
                </button>
              )}
              {PRESETS.map((p) => {
                const first = (Object.keys(p.counts)[0] ?? 'blanket') as ItemType;
                return (
                  <button key={p.id} type="button" className="sh2-preset" onClick={() => review({ counts: p.counts, people, flags })}>
                    <ItemIcon item={first} size={36} />
                    <span>
                      <span lang={lang}>{itemsPhrase(lang, p.counts)}</span>
                      {both && <small lang={other}>{itemsPhrase(other, p.counts)}</small>}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <form className="need-form" onSubmit={(e) => { e.preventDefault(); review(current()); }}>
            <h2 className="form-title"><Bi k="need.title" /></h2>
            <p className="sh2-note"><Sx k="s2.hold_hint" /></p>
            <div className="steppers">
              {POPULAR_ITEMS.map((item: ItemType) => stepper(item))}
            </div>
            <button
              type="button" className="btn btn-secondary btn-block more-items-toggle"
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

            <ShelterStepper
              labelKey="need.people_tonight" icon={<People size={40} />} value={people} max={3000} chips={[10, 50]}
              onChange={(n) => { setPeople(n); announce(s2(lang, 's2.sr_changed', { item: t('need.people_tonight'), n })); }}
              decLabel={s2(lang, 's2.dec', { item: t('need.people_tonight') })} incLabel={s2(lang, 's2.inc', { item: t('need.people_tonight') })}
              valueLabel={`${t('need.people_tonight')}: ${people}`}
            />

            <div className="actionbar actionbar-sticky">
            {hold && (
            <div className="sh2-hold-bar">
              <p lang={lang}>{s2(lang, 's2.sending', { n: hold.left })}</p>
              <button type="button" className="btn btn-danger btn-lg" onClick={undo}>{s2(lang, 's2.undo')}{both && <span lang={other}> · {s2(other, 's2.undo')}</span>}</button>
            </div>
          )}
              {!hold && (
                <button type="submit" className="btn btn-primary btn-lg btn-block">
                  <Bi k="need.send" />
                  {total > 0 && <Cell size="sm">{total}</Cell>}
                </button>
              )}
            </div>
          </form>

          {!someoneElse && (
            <a className="btn btn-secondary btn-block someone" href="#/shelter/else">
              <People size={24} /><Bi k="need.for_someone_else" />
            </a>
          )}
        </>
      )}

      {shelterId && <section className="sh2-callwrap" aria-labelledby="sh2-call-t">
        <h2 id="sh2-call-t" className="sh2-note"><Sx k="s2.call_title" /></h2>
        <a className="sh2-call" href={`tel:${HELPLINES.dusib}`}>
          <Phone size={32} />
          <span><strong>{s2(lang, 's2.call')}</strong><small>{s2(lang, 's2.call_sub')}</small></span>
        </a>
      </section>}
      </div>
      </div>

      <FireWarning />
      </div>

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
      <ReadBack
        draft={draft}
        shelterName={s?.name ?? ''}
        replaces={!someoneElse && open}
        onYes={(d) => confirm(d)}
        onChange={() => { if (draft) adopt(draft); setDraft(null); }}
      />
      {s && <p className="shelter-name muted" lang="en">{s.name}</p>}
      <Toast msg={toast} onClose={closeToast} />
    </div>
  );
}

/** "आपने मांगा: 30 कंबल. भेजें?" The plain read-back that stands between a tap and a send. */
function ReadBack({ draft, shelterName, replaces, onYes, onChange }: { draft: Draft | null; shelterName: string; replaces: boolean; onYes: (d: Draft) => void; onChange: () => void }) {
  const { lang, other } = useI18n();
  const both = useShowBoth();
  const d = draft ?? { counts: {}, people: 0, flags: NO_FLAGS };
  const sentence = (l: 'hi' | 'en') => `${s2(l, 's2.asked')} ${itemsPhrase(l, d.counts)}${l === 'hi' ? '।' : '.'} ${s2(l, 's2.send_q')}`;
  const flagText = (l: 'hi' | 'en') => [
    d.flags.womenChildren && s2(l, 's2.flag_wc'), d.flags.elderly && s2(l, 's2.flag_el'), d.flags.wetNight && s2(l, 's2.flag_wet'),
    d.flags.washShelterBlankets && s2(l, 's2.flag_wash'), d.flags.womanVolunteer && s2(l, 's2.flag_wv'),
  ].filter(Boolean).join(', ');
  /* Same rule as the rest of the app: Hindi is spoken only when the phone has a Hindi voice, otherwise no button. */
  const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window
    && (lang === 'en' || window.speechSynthesis.getVoices().some((v) => /^hi([-_]|$)/i.test(v.lang)));
  const speak = () => {
    try {
      const u = new SpeechSynthesisUtterance(sentence(lang));
      u.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    } catch { /* no voice installed: the text is still on screen */ }
  };
  return (
    <Sheet open={!!draft} onClose={onChange} labelledBy="rb-title">
      <div className="sh2-sheet">
        <h2 id="rb-title" className="sh2-readback" lang={lang}>{sentence(lang)}</h2>
        {both && <p className="sh2-readback-en" lang={other}>{sentence(other)}</p>}
        <ul className="sh2-readback-list">
          {ITEM_ORDER.filter((k) => (d.counts[k] ?? 0) > 0).map((k) => (
            <li key={k}><ItemIcon item={k} size={40} /><Cell size="md">{d.counts[k]}</Cell><Bi k={`item.${k}`} /></li>
          ))}
        </ul>
        {d.people > 0 && <p className="sh2-note" lang={lang}>{s2(lang, 's2.people_line', { n: d.people })}</p>}
        {flagText(lang) && <p className="sh2-note" lang={lang}>{s2(lang, 's2.flags_line', { flags: flagText(lang) })}</p>}
        {shelterName && <p className="sh2-note">{s2(lang, 's2.for_shelter')} <span lang="en">{shelterName}</span></p>}
        {replaces && <p className="sh2-note"><Sx k="s2.replaces" /></p>}
        <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => draft && onYes(draft)}><Check size={26} /><Sx k="s2.yes_send" /></button>
        <button type="button" className="btn btn-secondary btn-block" onClick={onChange}><Sx k="s2.change_it" /></button>
        {canSpeak && <button type="button" className="btn btn-quiet btn-block" onClick={speak}>{s2(lang, 's2.listen')}</button>}
      </div>
    </Sheet>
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
            <button type="button" className="btn btn-go btn-lg btn-block" onClick={() => onConfirm(expected)}><Bi k="recv.yes" /></button>
            <button type="button" className="btn btn-secondary btn-block" onClick={() => setPartial(true)}><Bi k="recv.partial" /></button>
            <button type="button" className="btn btn-quiet btn-block" onClick={() => onConfirm({})}><Bi k="recv.no" /></button>
          </>
        ) : (
          <>
            <p className="lede"><Bi k="recv.how_many" /></p>
            {items.map((k) => (
              <Stepper key={k} labelKey={`item.${k}`} icon={<ItemIcon item={k} size={36} />} value={got[k] ?? 0} max={expected[k]} chips={[]} onChange={(n) => setGot((g) => ({ ...g, [k]: n }))} />
            ))}
            <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => onConfirm(got)}><Check size={24} /><Bi k="gen.yes" /></button>
          </>
        )}
      </div>
    </Sheet>
  );
}
