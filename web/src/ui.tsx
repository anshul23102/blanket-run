import { AlertCentre } from './components/AlertCentre';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Bi, formatDate, formatTime, useI18n, type Lang } from './i18n';
import { getOutbox, isDemo } from './api';
import { HELPLINES, type Claim, type ColdNight, type ItemType } from './types';
import { Icon, ItemIcon, type IconName } from './icons';
import { temperatureCaption, temperatureReading } from './lib/temperature';
import { CallButton, IconButton, IconLink, Sheet, SheetHead, stripGlyph, useMedia } from './components/ds';
import { useShell, useShowBoth } from './components/shell/ctx';

// The design-system primitives live in components/ds.tsx; screens import everything from here.
export * from './components/ds';
export { useShowBoth } from './components/shell/ctx';

/* ---------- formatting: Latin digits everywhere ---------- */

const currentLang = (): Lang => ((typeof localStorage !== 'undefined' && localStorage.getItem('br-lang')) === 'en' ? 'en' : 'hi');
/** Per-language time ("9:00 PM" / "रात 9:00 बजे"). Pass `lang` when you have it; otherwise the saved choice is used. */
export function fmtTime(iso: string | number | Date, lang: Lang = currentLang()): string {
  return formatTime(lang, iso);
}
export function fmtDate(iso: string | number | Date, lang: Lang = currentLang()): string {
  return formatDate(lang, iso);
}
export function minutesLeft(iso: string, now = Date.now()): number {
  return Math.max(0, Math.ceil((new Date(iso).getTime() - now) / 60_000));
}
export function useNow(ms = 15_000): number {
  const [n, setN] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setN(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return n;
}

/* ---------- theme: night for volunteers, light for caretakers, remembered ---------- */

export type Theme = 'night' | 'day';
const THEME_KEY = 'br-theme';
/** One remembered choice for the whole app. `scope` only decides the first-visit default for a screen. */
export function useTheme(_scope: string, fallback: Theme): [Theme, () => void] {
  const [theme, setTheme] = useState<Theme>(() => (localStorage.getItem(THEME_KEY) as Theme) || fallback);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'night' ? '#0B1220' : '#F4F5F1');
  }, [theme]);
  return [
    theme,
    () =>
      setTheme((t) => {
        const next = t === 'night' ? 'day' : 'night';
        localStorage.setItem(THEME_KEY, next);
        return next;
      }),
  ];
}

/* ---------- the signature: an indicator-board cell ---------- */

export function Cell({ children, size = 'md', tone, label }: { children: ReactNode; size?: 'sm' | 'md' | 'lg' | 'xl'; tone?: 'warn' | 'stop' | 'clear'; label?: string }) {
  return (
    <span className={`cell cell-${size}${tone ? ` cell-${tone}` : ''}`} role={label ? 'img' : undefined} aria-label={label}>
      {children}
    </span>
  );
}

/* ---------- status: colour + shape + word ---------- */

type StatusKey = 'open' | 'claimed' | 'on_way' | 'delivered' | 'problem';
export function claimStatus(c: Claim): StatusKey {
  if (c.status === 'held') return 'claimed';
  if (c.status === 'picked') return 'on_way';
  if (c.status === 'delivered') return 'delivered';
  return 'problem';
}
const STATUS_ICON: Record<StatusKey, IconName> = { open: 'open', claimed: 'hold', on_way: 'on_way', delivered: 'check_circle', problem: 'alert' };
/** Colour + icon shape + word. The icon replaces the old text glyphs, so those are stripped from the word. */
export function StatusTag({ s }: { s: StatusKey }) {
  const { t } = useI18n();
  return (
    <span className={`status status-${s}`}>
      <Icon name={STATUS_ICON[s]} size={16} />
      {stripGlyph(t(`status.${s}`))}
    </span>
  );
}

/* ---------- item label ---------- */

export function ItemLabel({ item, size = 32, qty }: { item: ItemType; size?: number; qty?: number }) {
  return (
    <span className="item-label">
      <ItemIcon item={item} size={size} />
      {qty !== undefined && <Cell size="sm">{qty}</Cell>}
      <Bi k={`item.${item}`} />
    </span>
  );
}

/* ---------- stepper: never a keyboard ---------- */

export function Stepper({
  value, onChange, min = 0, max = 2000, chips = [5, 10], labelKey, icon,
}: { value: number; onChange: (n: number) => void; min?: number; max?: number; chips?: number[]; labelKey: string; icon?: ReactNode }) {
  const { t } = useI18n();
  const name = t(labelKey);
  const set = (n: number) => onChange(Math.min(max, Math.max(min, n)));
  return (
    <div className={`stepper${value > 0 ? ' stepper-on' : ''}`}>
      <div className="stepper-head">
        {icon}
        <Bi k={labelKey} />
      </div>
      <div className="stepper-row">
        <button type="button" className="step-btn" onClick={() => set(value - 1)} disabled={value <= min} aria-label={`${name} −1`}>
          <Icon name="minus" size={28} strokeWidth={2.6} />
        </button>
        <output className="step-val" aria-live="off" aria-label={`${name}: ${value}`}>
          {value}
        </output>
        <button type="button" className="step-btn" onClick={() => set(value + 1)} disabled={value >= max} aria-label={`${name} +1`}>
          <Icon name="plus" size={28} strokeWidth={2.6} />
        </button>
      </div>
      {chips.length > 0 && (
        <div className="chips">
          {chips.map((c) => (
            <button key={c} type="button" className="chip chip-num" onClick={() => set(value + c)} aria-label={`${name} +${c}`}>
              +{c}
            </button>
          ))}
          {value > 0 && (
            <button type="button" className="chip chip-num chip-quiet" onClick={() => set(0)} aria-label={`${name} 0`}>
              0
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------- toggle tile ---------- */

export function Toggle({ on, onChange, labelKey, icon }: { on: boolean; onChange: (v: boolean) => void; labelKey: string; icon: ReactNode }) {
  return (
    <button type="button" className={`toggle${on ? ' toggle-on' : ''}`} aria-pressed={on} onClick={() => onChange(!on)}>
      <span className="toggle-icon">{icon}</span>
      <Bi k={labelKey} />
      <span className="toggle-mark" aria-hidden="true">{on ? <Icon name="check" size={22} strokeWidth={3} /> : null}</span>
    </button>
  );
}

/* ---------- help: always one tap away, works offline (bundled) ---------- */

export function HelpSheet({ open, onClose, startOnHypo = false }: { open: boolean; onClose: () => void; startOnHypo?: boolean }) {
  return (
    <Sheet open={open} onClose={onClose} labelledBy="help-title">
      <SheetHead id="help-title" titleKey="help.title" onClose={onClose} />
      <div className="call-grid">
        <CallButton number={HELPLINES.emergency} tone="stop" />
        <CallButton number={HELPLINES.dusib} />
        <CallButton number="102" labelKey="help.call_ambulance" />
        <CallButton number={HELPLINES.controlRoom} labelKey="help.control_room" />
      </div>
      <HypoCheck defaultOpen={startOnHypo} />
      <FireWarning />
    </Sheet>
  );
}

/** Five signs. Tapping a sign marks it seen; any sign raises the call buttons. */
export function HypoCheck({ defaultOpen = true }: { defaultOpen?: boolean }) {
  const { t } = useI18n();
  const [seen, setSeen] = useState<number[]>([]);
  const toggle = (i: number) => setSeen((s) => (s.includes(i) ? s.filter((x) => x !== i) : [...s, i]));
  return (
    <details className="hypo" open={defaultOpen}>
      <summary>
        <Icon name="thermo" size={24} />
        <Bi k="safety.hypo_title" />
        <Icon name="chevron_down" size={20} className="summary-caret" />
      </summary>
      <ul className="signs">
        {[1, 2, 3, 4, 5].map((i) => (
          <li key={i}>
            <button type="button" className={`sign${seen.includes(i) ? ' sign-on' : ''}`} aria-pressed={seen.includes(i)} onClick={() => toggle(i)}>
              <span className="sign-box" aria-hidden="true">{seen.includes(i) ? <Icon name="check" size={20} strokeWidth={3} /> : null}</span>
              <Bi k={`safety.sign${i}`} />
            </button>
          </li>
        ))}
      </ul>
      {seen.length > 0 && (
        <div className="hypo-alert" role="alert">
          <Icon name="alert" size={22} />
          <span>
            <strong>{t('safety.signs_seen', { n: seen.length })}</strong> · {t('safety.call_now')}
          </span>
        </div>
      )}
      <p className="note note-stop"><Bi k="safety.hypo_worse" /></p>
      <div className="call-grid call-grid-2">
        <CallButton number={HELPLINES.emergency} tone="stop" />
        <CallButton number={HELPLINES.dusib} />
      </div>
      <p className="note"><Bi k="safety.hypo_do" /></p>
      <p className="note"><Bi k="safety.hypo_dont" /></p>
      <p className="note"><Bi k="safety.wet" /></p>
    </details>
  );
}

export function FireWarning({ compact }: { compact?: boolean }) {
  return (
    <div className={`fire${compact ? ' fire-compact' : ''}`} role="note">
      <Icon name="fire_ban" size={compact ? 28 : 32} />
      <div>
        <Bi k="safety.fire_closed_room" />
        {!compact && (
          <>
            <Bi k="safety.fire_sleep" />
            <Bi k="safety.co_signs" />
          </>
        )}
      </div>
    </div>
  );
}

/* ---------- network and outbox status ---------- */

export function useOnline(): boolean {
  const [on, setOn] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  useEffect(() => {
    const up = () => setOn(true);
    const down = () => setOn(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return on;
}

export function usePending(): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    const ob = getOutbox();
    const read = () => void ob.pending().then((p) => setN(p.filter((r) => r.attempts > 0).length)); // only writes that already failed once
    read();
    return ob.subscribe(read);
  }, []);
  return n;
}

export function NetStrip() {
  const online = useOnline();
  const pending = usePending();
  const { t } = useI18n();
  if (online && pending === 0) return null;
  return (
    <div className={`netstrip${online ? '' : ' netstrip-off'}`} role="status">
      <Icon name={online ? 'refresh' : 'wifi_off'} size={20} />
      <span>{online ? t('net.pending', { n: pending }) : t('net.offline')}</span>
      {pending > 0 && <Cell size="sm">{pending}</Cell>}
    </div>
  );
}

/* ---------- top bar ---------- */

/** The name of a language in its own script: shown on the button that switches to it. */
export const LANG_NAME = { hi: 'हिन्दी', en: 'English' } as const;

export function LangButton() {
  const { lang, setLang } = useI18n();
  const target = lang === 'hi' ? 'en' : 'hi';
  return (
    <button type="button" className="pill" onClick={() => setLang(target)} lang={target}>
      <Icon name="language" size={20} />
      <span>{LANG_NAME[target]}</span>
    </button>
  );
}

/** A link to the Help page. Neutral colour and a life-ring: it opens a page, it does not place a call. */
export function HelpLink({ compact }: { compact?: boolean }) {
  const { lang, t } = useI18n();
  const word = stripGlyph(t('help.button'));
  return (
    <a className={`help-link${compact ? ' help-link-compact' : ''}`} href="#/help">
      <Icon name="help" size={22} />
      <span lang={lang}>{word}</span>
    </a>
  );
}

export function DemoBadge() {
  const { t } = useI18n();
  return isDemo() ? <span className="demo-badge"><Icon name="info" size={16} />{t('ui.demo_badge')}</span> : null;
}

/**
 * One sticky row: back, title, help. On a phone the language and theme controls sit in a quiet row
 * under it (they scroll away); from 640 px up they join the main row. `right` is for a screen's own
 * action (for example a call link) and sits before Help.
 */
export function TopBar({ titleKey, theme, onTheme, onBack, right }: { titleKey: string; theme?: Theme; onTheme?: () => void; onBack?: () => void; right?: ReactNode; wrap?: boolean }) {
  const { lang, t } = useI18n();
  const { inShell } = useShell();
  const wide = useMedia('(min-width: 640px)');
  // Inside the shell the language switch, day/night, bell, help and navigation already sit in the shell header.
  if (inShell) {
    return (
      <div className="topbar topbar-shell">
        {onBack && <IconButton icon="back" label={t('gen.back')} onClick={onBack} />}
        <h1 className="topbar-title" lang={lang}>{t(titleKey)}</h1>
        {right}
      </div>
    );
  }
  const themeBtn = onTheme && (
    <IconButton icon={theme === 'night' ? 'sun' : 'moon'} label={theme === 'night' ? t('gen.theme_day') : t('gen.theme_night')} onClick={onTheme} />
  );
  return (
    <>
      <header className="topbar" role="banner">
        {onBack ? (
          <IconButton icon="back" label={t('gen.back')} onClick={onBack} />
        ) : (
          <IconLink icon="back" label={lang === 'hi' ? 'होम' : 'Home'} href="#/" />
        )}
        <h1 className="topbar-title" lang={lang}>{t(titleKey)}</h1>
        {wide && (
          <>
            <DemoBadge />
            <LangButton />
            {themeBtn}
          </>
        )}
        {right}
        <AlertCentre />
        <HelpLink />
      </header>
      {!wide && (
        <div className="toolbar">
          <DemoBadge />
          <span className="toolbar-gap" />
          <LangButton />
          {themeBtn}
        </div>
      )}
    </>
  );
}

/* ---------- toast + undo bar ---------- */

export interface ToastMsg {
  id: number;
  k: string;
  vars?: Record<string, string | number>;
  tone?: 'ok' | 'warn' | 'stop';
  undo?: () => void;
  /** Stops the auto-dismiss (hover or keyboard focus on the toast): the person keeps it until they close it. */
  hold?: () => void;
}
export function useToast(): [ToastMsg | null, (m: Omit<ToastMsg, 'id'>) => void, () => void] {
  const [msg, setMsg] = useState<ToastMsg | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const show = (m: Omit<ToastMsg, 'id'>) => {
    clearTimeout(timer.current);
    setMsg({ ...m, id: Date.now(), hold: () => clearTimeout(timer.current) });
    timer.current = setTimeout(() => setMsg(null), m.undo ? 10000 : 5000);
  };
  return [msg, show, () => setMsg(null)];
}
const TOAST_ICON = { ok: 'check_circle', warn: 'alert', stop: 'danger' } as const;
/** A bottom sheet above the safe area and above the sticky action bar: it never covers the header or the card being acted on. */
export function Toast({ msg, onClose }: { msg: ToastMsg | null; onClose: () => void }) {
  const { t, lang } = useI18n();
  const tone = msg?.tone ?? 'ok';
  // A permanent, empty-at-first live region: screen readers only announce text added to a region that already exists.
  const spoken = msg ? stripGlyph(t(msg.k, msg.vars)) : '';
  return (
    <>
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true" lang={lang}>{spoken}</div>
      {msg && (
        <div className="toast-dock">
          <div className={`toast toast-${tone}`} key={msg.id} onMouseEnter={msg.hold} onFocus={msg.hold}>
            <Icon name={TOAST_ICON[tone]} size={24} />
            <Bi k={msg.k} vars={msg.vars} />
            {msg.undo && (
              <button
                type="button"
                className="toast-undo"
                onClick={() => {
                  msg.undo?.();
                  onClose();
                }}
              >
                <Icon name="undo" size={20} />
                <Bi k="run.undo" />
              </button>
            )}
            <button type="button" className="toast-close" onClick={onClose} aria-label={t('gen.close')}>
              <Icon name="x" size={20} />
            </button>
            {msg.undo && <span className="toast-timer" aria-hidden="true" />}
          </div>
        </div>
      )}
    </>
  );
}

/* ---------- night banner ---------- */

export function NightBanner({ night, compact, past }: { night: ColdNight | null; compact?: boolean; past?: boolean }) {
  const { t, t2, lang, other } = useI18n();
  const { inShell } = useShell();
  const both = useShowBoth();
  const now = useNow(60_000);
  if (inShell && !past) return null; // the shell's Night Strip already says it
  if (!night) return <div className="night night-loading" aria-busy="true" />;
  const level = t(`night.${night.level}`);
  const reading = temperatureReading(night, { demo: isDemo(), past });
  const cap = temperatureCaption(reading, now);
  const tone = night.level === 'severe_cold_wave' || night.level === 'cold_wave' ? 'stop' : night.level === 'cold' ? 'warn' : undefined;
  // One language (the active one). The other shows only when the person turned on "Show both languages".
  return (
    <div className={`night night-${night.level}${compact ? ' night-compact' : ''}`}>
      <Icon name="thermo" size={compact ? 22 : 28} />
      <span className="night-text">
        <span lang={lang} className="bi-1">{t(past ? 'night.banner_past' : 'night.banner', { level })}</span>
        {both && <span lang={other} className="bi-2">{t2(past ? 'night.banner_past' : 'night.banner', { level: t2(`night.${night.level}`) })}</span>}
      </span>
      <span className="night-temp night-temp-col" data-simulated={reading.simulated ? 'true' : 'false'}>
        <Cell size={compact ? 'sm' : 'md'} tone={tone} label={`${reading.value}°C, ${cap[lang]}`}>
          {reading.value}°C
        </Cell>
        <small className={`night-src${reading.simulated ? ' night-src-sim' : ''}`} lang={lang}>{cap[lang]}</small>
        {both && !compact && <small className="night-src muted" lang={other}>{cap[other]}</small>}
      </span>
      {night.wet && <span className="status status-problem"><Icon name="wet" size={16} />{t('night.wet')}</span>}
    </div>
  );
}

export function Empty({ k }: { k: string }) {
  return (
    <p className="empty">
      <Icon name="check_circle" size={24} />
      <Bi k={k} />
    </p>
  );
}

