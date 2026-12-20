import './volunteer2.css';
import { useEffect, useState } from 'react';
import { Stacked } from '../i18n';
import { Icon, Moon } from '../icons';
import { Button, Sheet } from './ds';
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

/** The active language; both only for allow-listed keys (hold-expiry warnings) or `dual`. See lib/langPolicy.ts. */
export function Vx({ k, v, className, dual }: { k: string; v?: Vars; className?: string; dual?: boolean }) {
  return <Stacked k={k} dual={dual} className={className} text={(l) => vt(l, k, v)} />;
}

/** A sentence with a place name in it, in both languages; the name keeps its own lang so a voice reads it right. */
export function PlaceLine({ k, v, nameEn, nameHi, dual }: { k: string; v?: Vars; nameEn: string; nameHi?: string | null; dual?: boolean }) {
  const line = (l: 'en' | 'hi') => {
    const [a, b = ''] = vt(l, k, { ...v, place: '\u0000' }).split('\u0000');
    const hiName = l === 'hi' && nameHi;
    return <>{a}<span lang={hiName ? 'hi' : 'en'}>{hiName ? nameHi : nameEn}</span>{b}</>;
  };
  return <Stacked k={k} dual={dual} text={line} />;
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
      <p className="hold-cap"><Vx k="v2.hold_bar" v={{ n: mins }} /></p>
      {(st === 'urgent' || st === 'over') && (
        <div className="hold-warn" role="alert">
          <p className="hold-warn-title"><Icon name="alert" size={24} /><Vx k={st === 'over' ? 'v2.hold_expired' : 'v2.hold_warn_title'} v={{ n: mins }} /></p>
          {st === 'urgent' && <p className="hold-warn-body"><Vx k="v2.hold_warn_body" /></p>}
          <div className="hold-warn-btns">
            {st === 'urgent' && <Button variant="secondary" size="lg" block icon="check" onClick={onKeep}><Vx k="v2.hold_keep" /></Button>}
            <Button variant="secondary" size="lg" block onClick={onRelease}><Vx k="v2.hold_release" /></Button>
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
      <div className="rf-sheet">
        <h2 id="release-q" className="rf-sheet-h"><Vx k="v2.release_title" /></h2>
        <p className="rf-sheet-p"><Vx k="v2.release_body" /></p>
        <div className="rf-reasons" role="radiogroup" aria-labelledby="release-q">
          {RELEASE_REASONS.map((r) => (
            <button key={r} type="button" role="radio" aria-checked={reason === r} className={`rf-reason${reason === r ? ' on' : ''}`} onClick={() => setReason(r)}>
              {reason === r ? <Icon name="check" size={22} /> : <span className="rf-dot" aria-hidden="true" />}<Vx k={`v2.reason_${r}`} />
            </button>
          ))}
        </div>
        <p className="rf-sheet-note"><Vx k="v2.release_note" v={{ n: mins }} /></p>
        <Button variant="primary" block disabled={!reason} onClick={() => reason && onRelease(reason)}><Vx k="v2.release_confirm" /></Button>
        <Button variant="secondary" block onClick={onClose}><Vx k="v2.release_keep" /></Button>
      </div>
    </Sheet>
  );
}

/** Shown before a night drop-off. Safety advice only: partner, share the route, 112. Both languages: it is a safety line. */
export function NightSafety({ now, shareHref }: { now: number; shareHref?: string }) {
  if (!isNight(now)) return null;
  return (
    <aside className="rf-night" role="note">
      <p className="rf-night-title"><Moon size={22} /><Vx k="v2.night_title" dual /></p>
      <p className="rf-night-body"><Vx k="v2.night_body" dual /></p>
      {shareHref && <a className="btn btn-secondary btn-md btn-block" href={shareHref} target="_blank" rel="noreferrer"><Vx k="v2.share_route" /></a>}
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
    <div className="rf-low">
      <button type="button" className={`switch${lp.low ? ' switch-on' : ''}`} role="switch" aria-checked={lp.low} onClick={() => lp.setManual(!lp.manual)}>
        <span className="switch-track" aria-hidden="true"><span className="switch-thumb" /></span>
        <Vx k="v2.low_title" />
      </button>
      {lp.low && <p className="rf-low-note"><Vx k={lp.auto && !lp.manual ? 'v2.low_auto' : 'v2.low_on'} /></p>}
    </div>
  );
}
