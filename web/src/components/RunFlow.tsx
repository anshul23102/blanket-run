import './volunteer2.css';
import { useEffect, useState } from 'react';
import { useI18n } from '../i18n';
import { Check, Moon } from '../icons';
import { Sheet } from '../ui';
import en from '../i18n/volunteer2.en.json';
import hi from '../i18n/volunteer2.hi.json';

// Pieces of the volunteer run flow that are pure or self-contained, so they can be tested without the whole route.

type Dict = Record<string, string>;
const DICT: Record<'en' | 'hi', Dict> = { en, hi };
type Vars = Record<string, string | number>;

/** Look up a volunteer2 string. `key.one` is used when vars.n is exactly 1. */
export function vt(l: 'en' | 'hi', k: string, v?: Vars): string {
  const key = v?.n === 1 && (DICT[l][`${k}.one`] ?? DICT.en[`${k}.one`]) ? `${k}.one` : k;
  return (DICT[l][key] ?? DICT.en[key] ?? k).replace(/\{(\w+)\}/g, (_, n: string) => (v && n in v ? String(v[n]) : `{${n}}`));
}

/** Hindi first, English second, each with its own lang attribute. `en` marks text that must be read in English (place names). */
export function Vx({ k, v, className }: { k: string; v?: Vars; className?: string }) {
  const { lang, other } = useI18n();
  const a = vt(lang, k, v);
  const b = vt(other, k, v);
  return (
    <span className={`bi${className ? ` ${className}` : ''}`}>
      <span lang={lang} className="bi-1">{a}</span>
      {a !== b && <span lang={other} className="bi-2">{b}</span>}
    </span>
  );
}

/** A sentence with a place name in it, in both languages; the name keeps its own lang so a voice reads it right. */
export function PlaceLine({ k, v, nameEn, nameHi }: { k: string; v?: Vars; nameEn: string; nameHi?: string | null }) {
  const { lang, other } = useI18n();
  const line = (l: 'en' | 'hi', cls: string) => {
    const [a, b = ''] = vt(l, k, { ...v, place: '\u0000' }).split('\u0000');
    const hiName = l === 'hi' && nameHi;
    return (
      <span lang={l} className={cls}>{a}<span lang={hiName ? 'hi' : 'en'}>{hiName ? nameHi : nameEn}</span>{b}</span>
    );
  };
  return <span className="bi">{line(lang, 'bi-1')}{line(other, 'bi-2')}</span>;
}

/** An English proper noun (a shelter or collection point) inside a Hindi sentence, read by an English voice. */
export function En({ children }: { children: string }) {
  return <span lang="en">{children}</span>;
}

export const HOLD_TOTAL_MIN = 45;
export const WARN_MIN = 10;
export const UNDO_MS = 6000;

export type HoldState = 'ok' | 'soon' | 'urgent' | 'over';
export function holdState(mins: number): HoldState {
  return mins <= 0 ? 'over' : mins <= WARN_MIN ? 'urgent' : mins <= 20 ? 'soon' : 'ok';
}
export function holdPct(mins: number): number {
  return Math.max(0, Math.min(100, Math.round((mins / HOLD_TOTAL_MIN) * 100)));
}
/** Night drop-offs: 8 PM to 6 AM local time. */
export function isNight(ms: number): boolean {
  const h = new Date(ms).getHours();
  return h >= 20 || h < 6;
}

export const RELEASE_REASONS = ['far', 'late', 'unwell', 'vehicle', 'other'] as const;
export type ReleaseReason = (typeof RELEASE_REASONS)[number];

/** Items are one per person: n items cover up to n people. Counts only. */
export function peopleCovered(items: number, counted?: number): number {
  return counted !== undefined ? counted : items;
}

/** Hold timer: minutes as a number, a bar, and (at 10 minutes or less) an alert with the two real choices. */
export function HoldMeter({ mins, status, onKeep, onRelease }: { mins: number; status: 'held' | 'picked'; onKeep: () => void; onRelease: () => void }) {
  if (status !== 'held') return null;
  const st = holdState(mins);
  return (
    <div className={`hold hold-${st}`}>
      <div className="hold-bar" role="img" aria-label={vt('en', 'v2.hold_bar', { n: mins })}>
        <span className="hold-fill" style={{ width: `${holdPct(mins)}%` }} />
      </div>
      <p className="muted hold-cap"><Vx k="v2.hold_bar" v={{ n: mins }} /></p>
      {(st === 'urgent' || st === 'over') && (
        <div className="hold-warn" role="alert">
          <p className="hold-warn-title"><Vx k={st === 'over' ? 'v2.hold_expired' : 'v2.hold_warn_title'} v={{ n: mins }} /></p>
          {st === 'urgent' && <p className="note"><Vx k="v2.hold_warn_body" /></p>}
          <div className="hold-warn-btns">
            {st === 'urgent' && <button type="button" className="btn btn-primary btn-block btn-xl" onClick={onKeep}><Check size={24} /><Vx k="v2.hold_keep" /></button>}
            <button type="button" className="btn btn-ghost btn-block btn-xl" onClick={onRelease}><Vx k="v2.hold_release" /></button>
          </div>
        </div>
      )}
    </div>
  );
}

/** "I can't make it": one reason chip, no free text, nothing about the person. The reason stays on the phone. */
export function ReleaseSheet({ open, mins, onClose, onRelease }: { open: boolean; mins: number; onClose: () => void; onRelease: (r: ReleaseReason) => void }) {
  const [reason, setReason] = useState<ReleaseReason | null>(null);
  useEffect(() => { if (!open) setReason(null); }, [open]);
  return (
    <Sheet open={open} onClose={onClose} labelledBy="release-q">
      <div className="confirm release">
        <h2 id="release-q" className="confirm-q"><Vx k="v2.release_title" /></h2>
        <p className="lede"><Vx k="v2.release_body" /></p>
        <div className="chips" role="radiogroup" aria-labelledby="release-q">
          {RELEASE_REASONS.map((r) => (
            <button key={r} type="button" role="radio" aria-checked={reason === r} className={`chip${reason === r ? ' chip-on' : ''}`} onClick={() => setReason(r)}>
              {reason === r && <Check size={20} />}<Vx k={`v2.reason_${r}`} />
            </button>
          ))}
        </div>
        <p className="note"><Vx k="v2.release_note" v={{ n: mins }} /></p>
        <button type="button" className="btn btn-warn btn-block btn-xl" disabled={!reason} onClick={() => reason && onRelease(reason)}><Vx k="v2.release_confirm" /></button>
        <button type="button" className="btn btn-ghost btn-block btn-xl" onClick={onClose}><Vx k="v2.release_keep" /></button>
      </div>
    </Sheet>
  );
}

/** Shown before a night drop-off. Safety advice only: partner, share the route, 112. */
export function NightSafety({ now, shareHref }: { now: number; shareHref?: string }) {
  if (!isNight(now)) return null;
  return (
    <aside className="night-safety" role="note">
      <p className="night-title"><Moon size={22} /><Vx k="v2.night_title" /></p>
      <p><Vx k="v2.night_body" /></p>
      {shareHref && <a className="btn btn-ghost btn-block" href={shareHref} target="_blank" rel="noreferrer"><Vx k="v2.share_route" /></a>}
    </aside>
  );
}

/** Low battery: the Battery API where the browser has it, plus Data Saver, plus a manual switch kept on this phone. */
const LOW_KEY = 'br-low-power';
interface BatteryLike { level: number; charging: boolean; addEventListener: (t: string, f: () => void) => void; removeEventListener: (t: string, f: () => void) => void }
export function useLowPower(): { low: boolean; auto: boolean; manual: boolean; setManual: (v: boolean) => void } {
  const [manual, setM] = useState(() => { try { return localStorage.getItem(LOW_KEY) === '1'; } catch { return false; } });
  const [auto, setAuto] = useState(() => {
    const c = (typeof navigator !== 'undefined' ? (navigator as unknown as { connection?: { saveData?: boolean } }).connection : undefined);
    return !!c?.saveData;
  });
  useEffect(() => {
    const nav = navigator as unknown as { getBattery?: () => Promise<BatteryLike> };
    if (!nav.getBattery) return;
    let bat: BatteryLike | undefined;
    let alive = true;
    const upd = () => bat && setAuto(bat.level <= 0.2 && !bat.charging);
    nav.getBattery().then((b) => { if (!alive) return; bat = b; upd(); b.addEventListener('levelchange', upd); b.addEventListener('chargingchange', upd); }).catch(() => {});
    return () => { alive = false; bat?.removeEventListener('levelchange', upd); bat?.removeEventListener('chargingchange', upd); };
  }, []);
  const setManual = (v: boolean) => { setM(v); try { localStorage.setItem(LOW_KEY, v ? '1' : '0'); } catch { /* private mode */ } };
  return { low: manual || auto, auto, manual, setManual };
}

export function LowPowerSwitch({ lp }: { lp: ReturnType<typeof useLowPower> }) {
  return (
    <div className="lowpower">
      <button type="button" className={`switch${lp.low ? ' switch-on' : ''}`} role="switch" aria-checked={lp.low} onClick={() => lp.setManual(!lp.manual)}>
        <span className="switch-track" aria-hidden="true"><span className="switch-thumb" /></span>
        <Vx k="v2.low_title" />
      </button>
      {lp.low && <p className="muted"><Vx k={lp.auto && !lp.manual ? 'v2.low_auto' : 'v2.low_on'} /></p>}
    </div>
  );
}
