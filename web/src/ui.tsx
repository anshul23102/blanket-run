import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Bi, useI18n } from './i18n';
import { getOutbox, isDemo } from './api';
import { HELPLINES, type Claim, type ColdNight, type ItemType } from './types';
import {
  Alert, Back, Check, CloudOff, FlameBan, ItemIcon, Minus, Moon, Phone, Plus, Sun, Thermo,
} from './icons';

/* ---------- formatting: Latin digits everywhere ---------- */

export function fmtTime(iso: string | number | Date): string {
  return new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase();
}
export function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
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
export function useTheme(scope: string, fallback: Theme): [Theme, () => void] {
  const key = `br-theme-${scope}`;
  const [theme, setTheme] = useState<Theme>(() => (localStorage.getItem(key) as Theme) || fallback);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'night' ? '#0E1626' : '#F4F6F4');
  }, [theme]);
  return [
    theme,
    () =>
      setTheme((t) => {
        const next = t === 'night' ? 'day' : 'night';
        localStorage.setItem(key, next);
        return next;
      }),
  ];
}

/* ---------- the signature: an indicator-board cell ---------- */

export function Cell({ children, size = 'md', tone, label }: { children: ReactNode; size?: 'sm' | 'md' | 'lg' | 'xl'; tone?: 'warn' | 'stop' | 'clear'; label?: string }) {
  return (
    <span className={`cell cell-${size}${tone ? ` cell-${tone}` : ''}`} aria-label={label}>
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
export function StatusTag({ s }: { s: StatusKey }) {
  const { t } = useI18n();
  return <span className={`status status-${s}`}>{t(`status.${s}`)}</span>;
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
          <Minus size={28} />
        </button>
        <output className="step-val" role="status" aria-live="polite" aria-label={`${name}: ${value}`}>
          {value}
        </output>
        <button type="button" className="step-btn" onClick={() => set(value + 1)} disabled={value >= max} aria-label={`${name} +1`}>
          <Plus size={28} />
        </button>
      </div>
      {chips.length > 0 && (
        <div className="chips">
          {chips.map((c) => (
            <button key={c} type="button" className="chip" onClick={() => set(value + c)} aria-label={`${name} +${c}`}>
              +{c}
            </button>
          ))}
          {value > 0 && (
            <button type="button" className="chip chip-quiet" onClick={() => set(0)} aria-label={`${name} 0`}>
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
      <span className="toggle-mark" aria-hidden="true">{on ? <Check size={22} /> : null}</span>
    </button>
  );
}

/* ---------- sheets ---------- */

export function Sheet({ open, onClose, children, labelledBy, tone }: { open: boolean; onClose: () => void; children: ReactNode; labelledBy: string; tone?: 'alert' }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      prev?.focus?.();
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="scrim" onClick={onClose}>
      <div
        className={`sheet${tone ? ` sheet-${tone}` : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        ref={ref}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}

export function CallButton({ number, labelKey, tone = 'go' }: { number: string; labelKey: string; tone?: 'go' | 'stop' }) {
  return (
    <a className={`btn btn-call btn-${tone}`} href={`tel:${number.replace(/[^0-9+]/g, '')}`}>
      <Phone size={24} />
      <Bi k={labelKey} />
    </a>
  );
}

/* ---------- help: always one tap away, works offline (bundled) ---------- */

export function HelpSheet({ open, onClose, startOnHypo = false }: { open: boolean; onClose: () => void; startOnHypo?: boolean }) {
  return (
    <Sheet open={open} onClose={onClose} labelledBy="help-title">
      <div className="sheet-head">
        <h2 id="help-title"><Bi k="help.title" /></h2>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="बंद करें / Close">
          <Back size={22} style={{ transform: 'rotate(-90deg)' }} />
        </button>
      </div>
      <div className="call-grid">
        <CallButton number={HELPLINES.emergency} labelKey="help.call_emergency" tone="stop" />
        <CallButton number={HELPLINES.dusib} labelKey="help.call_shelter_board" />
        <CallButton number="108" labelKey="help.call_ambulance" />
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
        <Thermo size={24} />
        <Bi k="safety.hypo_title" />
      </summary>
      <ul className="signs">
        {[1, 2, 3, 4, 5].map((i) => (
          <li key={i}>
            <button type="button" className={`sign${seen.includes(i) ? ' sign-on' : ''}`} aria-pressed={seen.includes(i)} onClick={() => toggle(i)}>
              <span className="sign-box" aria-hidden="true">{seen.includes(i) ? <Check size={20} /> : null}</span>
              <Bi k={`safety.sign${i}`} />
            </button>
          </li>
        ))}
      </ul>
      {seen.length > 0 && (
        <div className="hypo-alert" role="alert">
          <Alert size={22} />
          <span>
            <strong>{t('safety.signs_seen', { n: seen.length })}</strong> · {t('safety.call_now')}
          </span>
        </div>
      )}
      <p className="note note-stop"><Bi k="safety.hypo_worse" /></p>
      <div className="call-grid call-grid-2">
        <CallButton number={HELPLINES.emergency} labelKey="help.call_emergency" tone="stop" />
        <CallButton number={HELPLINES.dusib} labelKey="help.call_shelter_board" />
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
      <FlameBan size={compact ? 26 : 32} />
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
      <CloudOff size={20} />
      <span>{online ? t('net.pending', { n: pending }) : t('net.offline')}</span>
      {pending > 0 && <Cell size="sm">{pending}</Cell>}
    </div>
  );
}

/* ---------- top bar ---------- */

export function TopBar({ titleKey, theme, onTheme, onBack, right, wrap }: { titleKey: string; theme?: Theme; onTheme?: () => void; onBack?: () => void; right?: ReactNode; wrap?: boolean }) {
  const { lang, setLang, t } = useI18n();
  const [help, setHelp] = useState(false);
  return (
    <>
      <header className={`topbar${wrap ? ' topbar-wrap' : ''}`}>
        {onBack ? (
          <button type="button" className="icon-btn" onClick={onBack} aria-label={`${t('gen.back')}`}>
            <Back size={24} />
          </button>
        ) : (
          <a className="icon-btn" href="#/" aria-label={t('home.title')}>
            <Back size={24} />
          </a>
        )}
        <h1 className="topbar-title"><Bi k={titleKey} /></h1>
        {isDemo() && (
          <span className="demo-badge wide-only" title="Demo data">
            <span lang="hi">डेमो</span> <span lang="en">Demo</span>
          </span>
        )}
        {right}
        <button type="button" className="pill" onClick={() => setLang(lang === 'hi' ? 'en' : 'hi')} lang={lang === 'hi' ? 'en' : 'hi'} aria-label={t('gen.lang_toggle')}>
          <span className="wide-only">{t('gen.lang_toggle')}</span>
          <span className="narrow-only" aria-hidden="true">{t('gen.lang_short')}</span>
        </button>
        {onTheme && (
          <button type="button" className="icon-btn" onClick={onTheme} aria-label={theme === 'night' ? t('gen.theme_day') : t('gen.theme_night')}>
            {theme === 'night' ? <Sun size={22} /> : <Moon size={22} />}
          </button>
        )}
        <button type="button" className="help-btn" onClick={() => setHelp(true)}>
          <Phone size={20} />
          <span lang={lang}>{t('help.button').replace('📞', '').trim()}</span>
        </button>
      </header>
      {isDemo() && (
        <p className="demo-strip narrow-only">
          <span lang="hi">डेमो डेटा</span> · <span lang="en">Demo data</span>
        </p>
      )}
      <HelpSheet open={help} onClose={() => setHelp(false)} startOnHypo={false} />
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
}
export function useToast(): [ToastMsg | null, (m: Omit<ToastMsg, 'id'>) => void, () => void] {
  const [msg, setMsg] = useState<ToastMsg | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const show = (m: Omit<ToastMsg, 'id'>) => {
    clearTimeout(timer.current);
    setMsg({ ...m, id: Date.now() });
    timer.current = setTimeout(() => setMsg(null), m.undo ? 5000 : 4000);
  };
  return [msg, show, () => setMsg(null)];
}
export function Toast({ msg, onClose }: { msg: ToastMsg | null; onClose: () => void }) {
  if (!msg) return null;
  return (
    <div className={`toast toast-${msg.tone ?? 'ok'}`} role="status" aria-live="polite" key={msg.id}>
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
          <Bi k="run.undo" />
        </button>
      )}
      {msg.undo && <span className="toast-timer" aria-hidden="true" />}
    </div>
  );
}

/* ---------- night banner ---------- */

export function NightBanner({ night, compact, past }: { night: ColdNight | null; compact?: boolean; past?: boolean }) {
  const { t, t2, lang, other } = useI18n();
  if (!night) return <div className="night night-loading" aria-busy="true" />;
  const level = t(`night.${night.level}`);
  const tone = night.level === 'severe_cold_wave' || night.level === 'cold_wave' ? 'stop' : night.level === 'cold' ? 'warn' : undefined;
  return (
    <div className={`night night-${night.level}${compact ? ' night-compact' : ''}`}>
      <Thermo size={compact ? 20 : 26} />
      <span className="night-text">
        <span lang={lang} className="bi-1">{t(past ? 'night.banner_past' : 'night.banner', { level })}</span>
        {!compact && <span lang={other} className="bi-2">{t2(past ? 'night.banner_past' : 'night.banner', { level: t2(`night.${night.level}`) })}</span>}
      </span>
      <Cell size={compact ? 'sm' : 'md'} tone={tone} label={`${night.minTempC}°C`}>
        {night.minTempC}°C
      </Cell>
      {night.wet && <span className="status status-problem">{t('night.wet')}</span>}
    </div>
  );
}

export function Empty({ k }: { k: string }) {
  return (
    <p className="empty">
      <Check size={22} />
      <Bi k={k} />
    </p>
  );
}
