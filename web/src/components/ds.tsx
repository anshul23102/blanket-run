/**
 * Design-system primitives, "Raat Patti" (docs/DESIGN-SYSTEM.md). Every one has the same states (default, pressed,
 * disabled, loading), the same sizes, a visible focus ring and no colour-only meaning. Screens compose these; they do
 * not restyle them. The CSS is in styles.css (base, buttons, ledger primitives).
 *
 * Buttons   Button, LinkButton, IconButton, IconLink, CallRow / CallButton (a tel: link, number in Plex Mono)
 *           variant="primary|secondary|quiet|danger|go": ONE filled primary per screen (56 px); the rest are outlined.
 * Ledger    Ledger, LedgerRow (spine, rank, title, reason, tag, meta, action), StatusSpine, StatusTag
 * Numbers   Num, Kpi, Scoreboard (KPIs on one ruled band), Meter (labelled bar, value always printed), LevelBars
 * Layout    SectionHeader (22 px bold, 2 px rule), Field (label, control, hint, error), FilterTabs, DefList, HeatStrip
 * Surfaces  Card (the exception: sheet, printed preview, map popup, active run, blocking error), Banner, Chip
 * States    EmptyState, ErrorState, Skeleton (static bar)
 * Overlays  Sheet / Modal (focus trap, Esc, scroll lock, focus return), SheetHead
 * Retired   Tile (the amber slot tile) still works and renders a flat numeral with a caption.
 */
import { createElement, useEffect, useId, useRef, useState, type AnchorHTMLAttributes, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode } from 'react';
import { Bi, translate, useI18n } from '../i18n';
import { numberKey, telHref } from '../lib/emergency';
import { Icon, type IconName } from '../icons';
import { HELPLINES } from '../types';

/** Strip the status glyphs and emoji that old strings carry ("खुला ○", "📞 मदद"): icons do that job now. */
export function stripGlyph(s: string): string {
  return s.replace(/[\u25CB\u25D0\u25B6\u2714\u2705\u{1F4DE}\u{1F50A}]\uFE0F?/gu, '').replace(/\s+!$/, '').replace(/\s{2,}/g, ' ').trim();
}

/* ---------- buttons ---------- */

type Variant = 'primary' | 'secondary' | 'quiet' | 'danger' | 'go';
type Size = 'sm' | 'md' | 'lg';
interface BtnBase {
  variant?: Variant;
  size?: Size;
  block?: boolean;
  icon?: IconName;
  /** i18n key rendered as a bilingual label. Pass children instead for custom content. */
  labelKey?: string;
}
const cls = ({ variant = 'secondary', size = 'md', block }: BtnBase, extra?: string) =>
  `btn btn-${variant} btn-${size}${block ? ' btn-block' : ''}${extra ? ` ${extra}` : ''}`;

export function Spinner({ size = 20 }: { size?: number }) {
  return <span className="spin" style={{ width: size, height: size }} aria-hidden="true" />;
}

export function Button({ variant, size, block, icon, labelKey, loading, children, className, disabled, type = 'button', ...rest }: BtnBase & ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean }) {
  return (
    <button type={type} className={cls({ variant, size, block }, `${loading ? 'is-loading ' : ''}${className ?? ''}`.trim())} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      {loading ? <Spinner /> : icon ? <Icon name={icon} size={size === 'sm' ? 20 : 24} /> : null}
      {labelKey ? <Bi k={labelKey} /> : children}
    </button>
  );
}

export function LinkButton({ variant, size, block, icon, labelKey, children, className, ...rest }: BtnBase & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a className={cls({ variant, size, block }, className)} {...rest}>
      {icon && <Icon name={icon} size={size === 'sm' ? 20 : 24} />}
      {labelKey ? <Bi k={labelKey} /> : children}
    </a>
  );
}

export function IconButton({ icon, label, size = 24, tone, className, ...rest }: { icon: IconName; label: string; size?: number; tone?: 'plain' | 'filled' } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'>) {
  return (
    <button type="button" className={`icon-btn${tone === 'filled' ? ' icon-btn-filled' : ''}${className ? ` ${className}` : ''}`} aria-label={label} title={label} {...rest}>
      <Icon name={icon} size={size} />
    </button>
  );
}

export function IconLink({ icon, label, size = 24, className, ...rest }: { icon: IconName; label: string; size?: number } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'aria-label'>) {
  return (
    <a className={`icon-btn${className ? ` ${className}` : ''}`} aria-label={label} title={label} {...rest}>
      <Icon name={icon} size={size} />
    </a>
  );
}

/**
 * A tel: link. Blanket Run never places a call: the person taps this themselves. The number is always
 * printed big in a slot tile next to the agency name, so it can be read out or dialled by hand.
 */
export function CallRow({ number, tone = 'go', labelKey }: { number: string; tone?: 'stop' | 'warn' | 'go'; labelKey?: string }) {
  const long = number.replace(/\D/g, '').length > 6;
  // The agency name (help.num.<digits>) is preferred; labelKey is the fallback for a number without one.
  const agency = numberKey(number);
  const key = translate('en', agency) !== agency ? agency : (labelKey ?? agency);
  return (
    <a className={`callrow callrow-${tone}`} href={telHref(number)}>
      <span className={`cell ${long ? 'cell-sm' : 'cell-lg'} callrow-num`}>{number}</span>
      <span className="callrow-label"><Bi k={key} /></span>
      <span className="callrow-icon" aria-hidden="true"><Icon name="phone" size={26} /></span>
    </a>
  );
}

export function CallButton({ number, labelKey, tone = 'go' }: { number: string; labelKey?: string; tone?: 'go' | 'stop'; size?: Size }) {
  return <CallRow number={number} labelKey={labelKey} tone={tone} />;
}

/* ---------- surfaces ---------- */

type CardTone = 'default' | 'raised' | 'info' | 'warn' | 'danger' | 'go';
export function Card({ tone = 'default', as: As = 'div', className, children, ...rest }: { tone?: CardTone; as?: 'div' | 'section' | 'li' | 'article'; className?: string; children: ReactNode } & Omit<HTMLAttributes<HTMLElement>, 'className'>) {
  return (
    <As className={`card card-${tone}${className ? ` ${className}` : ''}`} {...(rest as object)}>
      {children}
    </As>
  );
}

export function Chip({ selected, icon, tone, className, children, ...rest }: { selected?: boolean; icon?: IconName; tone?: 'stop' | 'warn' } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className={`chip${selected ? ' chip-on' : ''}${tone ? ` chip-${tone}` : ''}${className ? ` ${className}` : ''}`} aria-pressed={selected === undefined ? undefined : selected} {...rest}>
      {icon && <Icon name={icon} size={20} />}
      {children}
    </button>
  );
}

/** A live number (Plex Mono 700, straight on the ground) with its caption below. Kept for old screens; new code uses Kpi. */
export function Tile({ value, label, tone, size = 'md', hint, className }: { value: ReactNode; label?: ReactNode; tone?: 'warn' | 'stop' | 'clear'; size?: 'sm' | 'md' | 'lg' | 'xl'; hint?: ReactNode; className?: string }) {
  return (
    <div className={`slot-tile${className ? ` ${className}` : ''}`}>
      <span className={`cell cell-${size}${tone ? ` cell-${tone}` : ''}`}>{value}</span>
      {label && <span className="slot-tile-label">{label}</span>}
      {hint && <span className="slot-tile-hint">{hint}</span>}
    </div>
  );
}

/* ---------- banner, empty, error, skeleton ---------- */

const BANNER_ICON: Record<'info' | 'warn' | 'danger', IconName> = { info: 'info', warn: 'alert', danger: 'danger' };
export function Banner({ tone = 'info', word = true, children, className, role }: { tone?: 'info' | 'warn' | 'danger'; word?: boolean; children: ReactNode; className?: string; role?: 'note' | 'alert' | 'status' }) {
  const { t } = useI18n();
  return (
    <div className={`banner banner-${tone}${className ? ` ${className}` : ''}`} role={role ?? (tone === 'danger' ? 'alert' : 'note')}>
      <Icon name={BANNER_ICON[tone]} size={24} />
      <div className="banner-body">
        {word && <strong className="banner-word">{t(`ui.banner_${tone}`)}</strong>}
        {children}
      </div>
    </div>
  );
}

export function EmptyState({ icon = 'check_circle', titleKey = 'ui.empty_title', bodyKey, children }: { icon?: IconName; titleKey?: string; bodyKey?: string; children?: ReactNode }) {
  return (
    <div className="state state-empty">
      <span className="state-icon"><Icon name={icon} size={32} /></span>
      <p className="state-title"><Bi k={titleKey} /></p>
      {bodyKey && <p className="state-body"><Bi k={bodyKey} /></p>}
      {children}
    </div>
  );
}

/** An error always carries the way out: retry, and the two numbers that work without this app. */
export function ErrorState({ titleKey = 'ui.error_title', bodyKey = 'ui.error_body', onRetry, retryKey = 'ui.retry', helplines = true }: { titleKey?: string; bodyKey?: string; onRetry?: () => void; retryKey?: string; helplines?: boolean }) {
  return (
    <div className="state state-error" role="alert">
      <span className="state-icon"><Icon name="alert" size={32} /></span>
      <p className="state-title"><Bi k={titleKey} /></p>
      <p className="state-body"><Bi k={bodyKey} /></p>
      {onRetry && <Button variant="primary" block icon="refresh" labelKey={retryKey} onClick={onRetry} />}
      {helplines && (
        <div className="state-calls">
          <CallButton number={HELPLINES.emergency} tone="stop" />
          <CallButton number={HELPLINES.dusib} />
        </div>
      )}
    </div>
  );
}

export function Skeleton({ lines = 3, height, className }: { lines?: number; height?: number; className?: string }) {
  const { t } = useI18n();
  return (
    <div className={`skeleton${className ? ` ${className}` : ''}`} role="status" aria-busy="true" aria-label={t('gen.loading')}>
      {Array.from({ length: lines }, (_, i) => (
        <span key={i} className="skeleton-line" style={{ height, width: i === lines - 1 && lines > 1 ? '60%' : '100%' }} />
      ))}
    </div>
  );
}

/* ---------- sheet / modal ---------- */

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

export function Sheet({ open, onClose, children, labelledBy, tone, centered }: { open: boolean; onClose: () => void; children: ReactNode; labelledBy: string; tone?: 'alert'; centered?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  // Callers pass a new onClose every render; keep it in a ref so the effect runs only when `open` changes
  // (otherwise focus jumped back to the dialog on every 15 s refresh).
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const node = ref.current;
    node?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return closeRef.current();
      if (e.key !== 'Tab' || !node) return;
      const items = Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null);
      if (items.length === 0) { e.preventDefault(); return node.focus(); }
      const first = items[0]!;
      const last = items[items.length - 1]!;
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === node)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      prev?.focus?.();
    };
  }, [open]);
  if (!open) return null;
  return (
    <div className={`scrim${centered ? ' scrim-center' : ''}`} onClick={onClose}>
      <div
        className={`sheet${tone ? ` sheet-${tone}` : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        ref={ref}
        onClick={(e) => e.stopPropagation()}
      >
        <span className="sheet-grab" aria-hidden="true" />
        {children}
      </div>
    </div>
  );
}
export const Modal = (p: Parameters<typeof Sheet>[0]) => <Sheet {...p} centered />;

/** Title row for a sheet: heading on the left, a 48 px close on the right. */
export function SheetHead({ id, titleKey, onClose }: { id: string; titleKey: string; onClose: () => void }) {
  const { t } = useI18n();
  return (
    <div className="sheet-head">
      <h2 id={id}><Bi k={titleKey} /></h2>
      <IconButton icon="x" label={t('gen.close')} onClick={onClose} />
    </div>
  );
}

/* ---------- small hooks ---------- */

export function useMedia(query: string): boolean {
  const get = () => (typeof window === 'undefined' || !window.matchMedia ? false : window.matchMedia(query).matches);
  const [m, setM] = useState(get);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setM(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return m;
}

export function useUid(prefix = 'id'): string {
  return `${prefix}-${useId().replace(/:/g, '')}`;
}

/* =====================================================================================================
   Raat Patti primitives
   ===================================================================================================== */

/** Status tone: stop = act now, warn = tonight / expiring, go = done / fine, info = check, idle = open / unknown. */
export type Tone = 'stop' | 'warn' | 'go' | 'info' | 'idle';

const TONE_ICON: Record<Tone, IconName> = { stop: 'alert', warn: 'clock', go: 'check_circle', info: 'info', idle: 'help_circle' };

/** A number in Plex Mono 700, tabular. Latin digits always. */
export function Num({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={`num${className ? ` ${className}` : ''}`}>{children}</span>;
}

/** Standalone 6 px status bar for custom layouts. Decorative: a word or tag must sit beside it. */
export function StatusSpine({ tone = 'idle', className }: { tone?: Tone; className?: string }) {
  return <span className={`spine${className ? ` ${className}` : ''}`} data-s={tone} aria-hidden="true" />;
}

/** Icon + word, coloured by tone. The word is required: colour is never the only cue. */
export function StatusTag({ tone = 'idle', icon, children, className }: { tone?: Tone; icon?: IconName; children: ReactNode; className?: string }) {
  return (
    <span className={`stag${className ? ` ${className}` : ''}`} data-s={tone}>
      <Icon name={icon ?? TONE_ICON[tone]} size={18} />
      {children}
    </span>
  );
}

/** A ruled list. Use `as="ol"` when order matters (ranked needs). Give it an aria-label. */
export function Ledger({ as = 'ul', className, children, ...rest }: { as?: 'ul' | 'ol' | 'div'; className?: string; children: ReactNode } & Omit<HTMLAttributes<HTMLElement>, 'className'>) {
  return createElement(as, { className: `ledger${className ? ` ${className}` : ''}`, ...rest }, children);
}

/**
 * One ruled row: spine in the status colour, optional rank, title, a reason line, tag, a meta line (icons plus numbers)
 * and the action on the right. Pass `href` to make the whole row a link, `onSelect` to make it a button; otherwise it
 * is a plain `li`. `density`: dense (coordinator desktop), default, roomy (caretaker: 24 px rows).
 */
export function LedgerRow({ tone, rank, title, why, tag, meta, action, href, onSelect, current, density, titleAs = 'h3', as, className, children }: {
  tone?: Tone;
  rank?: number | string;
  title: ReactNode;
  why?: ReactNode;
  tag?: ReactNode;
  meta?: ReactNode;
  action?: ReactNode;
  href?: string;
  onSelect?: () => void;
  current?: boolean;
  density?: 'dense' | 'roomy';
  titleAs?: 'h2' | 'h3' | 'h4' | 'p';
  as?: 'li' | 'div';
  className?: string;
  children?: ReactNode;
}) {
  const cls = `lrow${rank !== undefined ? ' has-rank' : ''}${density ? ` lrow-${density}` : ''}${className ? ` ${className}` : ''}`;
  const body = (
    <>
      {rank !== undefined && <span className="lrow-rank" aria-hidden="true">{rank}</span>}
      <div className="lrow-main">
        {createElement(titleAs, { className: 'lrow-title' }, title)}
        {tag}
        {why && <p className="lrow-why">{why}</p>}
        {meta && <div className="lrow-meta">{meta}</div>}
        {children}
      </div>
      {action && <div className="lrow-act">{action}</div>}
    </>
  );
  const common = { className: cls, 'data-s': tone, 'aria-current': current ? ('true' as const) : undefined };
  if (href) return <li className="lrow-li"><a {...common} href={href}>{body}</a></li>;
  if (onSelect) return <li className="lrow-li"><button type="button" {...common} onClick={onSelect}>{body}</button></li>;
  return createElement(as ?? 'li', common, body);
}

/** A KPI on the scoreboard: label, big Plex Mono number, optional unit and sub-line. `null` shows `unknown`, never 0. */
export function Kpi({ label, value, unit, sub, asOf, tone, unknown, className }: {
  label: ReactNode;
  value: number | string | null | undefined;
  unit?: ReactNode;
  sub?: ReactNode;
  asOf?: ReactNode;
  tone?: Tone;
  unknown?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`kpi${className ? ` ${className}` : ''}`} data-s={tone}>
      <p className="kpi-label">{label}</p>
      <span className="kpi-value">
        {value === null || value === undefined ? <span className="kpi-unknown">{unknown ?? '-'}</span> : <>{value}{unit && <small>{unit}</small>}</>}
      </span>
      {sub && <span className="fine">{sub}</span>}
      {asOf && <span className="fine">{asOf}</span>}
    </div>
  );
}

/** Four numbers on one ruled band (two by two on a phone). Children are `Kpi`. */
export function Scoreboard({ children, label }: { children: ReactNode; label?: string }) {
  return <div className="score" role="group" aria-label={label}>{children}</div>;
}

/** Page section heading: 22 px bold with a 2 px ink rule, optional count and a "see all" slot. */
export function SectionHeader({ title, count, more, id, level = 2 }: { title: ReactNode; count?: number | string; more?: ReactNode; id?: string; level?: 2 | 3 }) {
  return (
    <div className="sechead">
      {createElement(`h${level}`, { id }, title)}
      {count !== undefined && <span className="sechead-count">{count}</span>}
      {more && <span className="sechead-more">{more}</span>}
    </div>
  );
}

interface FieldControlProps { id: string; 'aria-describedby'?: string; 'aria-invalid'?: true; 'aria-required'?: true }

/**
 * Label above, control, hint and error below. Children is a render function so the control gets the ids:
 * `<Field label="..." error={e}>{(p) => <input {...p} />}</Field>`. Errors carry an icon and a word, role=alert.
 */
export function Field({ label, hint, error, required, children, className }: {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  children: (p: FieldControlProps) => ReactNode;
  className?: string;
}) {
  const id = useUid('fld');
  const hintId = hint ? `${id}-hint` : undefined;
  const errId = error ? `${id}-err` : undefined;
  const describedby = [hintId, errId].filter(Boolean).join(' ') || undefined;
  return (
    <div className={`field${className ? ` ${className}` : ''}`}>
      <label className="field-label" htmlFor={id}>{label}</label>
      {children({ id, 'aria-describedby': describedby, 'aria-invalid': error ? true : undefined, 'aria-required': required ? true : undefined })}
      {hint && <span className="field-hint" id={hintId}>{hint}</span>}
      {error && <span className="field-error" id={errId} role="alert"><Icon name="alert" size={18} />{error}</span>}
    </div>
  );
}

/**
 * A labelled bar. The value is always printed (`valueText`), so the bar is never the only cue. `partial` hatches the fill
 * for incomplete data (a night still being reported). `tone` colours the fill only.
 */
export function Meter({ label, value, max, valueText, tone, partial, className }: {
  label: ReactNode;
  value: number;
  max: number;
  valueText?: ReactNode;
  tone?: Tone;
  partial?: boolean;
  className?: string;
}) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className={`meter${partial ? ' meter-partial' : ''}${className ? ` ${className}` : ''}`} data-s={tone}>
      <div className="meter-head">
        <span>{label}</span>
        <span className="meter-value">{valueText ?? `${value} / ${max}`}</span>
      </div>
      <div className="meter-track" role="meter" aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} aria-valuetext={typeof valueText === 'string' ? valueText : undefined} aria-label={typeof label === 'string' ? label : undefined}>
        <div className="meter-fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/** Cold level 0 to 3 as stacked bars (the word always sits next to it). */
export function LevelBars({ level }: { level: 0 | 1 | 2 | 3 }) {
  return (
    <span className="levelbars" aria-hidden="true">
      <i className={level >= 1 ? '' : 'off'} />
      <i className={level >= 2 ? '' : 'off'} />
      <i className={level >= 3 ? '' : 'off'} />
    </span>
  );
}

/** Filter tabs: text, a 4 px underline on the current one. Buttons with aria-pressed (they filter one list, they do not route). */
export function FilterTabs<T extends string>({ items, value, onChange, label }: {
  items: { id: T; label: ReactNode; count?: number }[];
  value: T;
  onChange: (id: T) => void;
  label: string;
}) {
  return (
    <div className="tabs" role="group" aria-label={label}>
      {items.map((it) => (
        <button key={it.id} type="button" className="tab" aria-pressed={it.id === value} onClick={() => onChange(it.id)}>
          {it.label}
          {it.count !== undefined && <span className="tab-count">{it.count}</span>}
        </button>
      ))}
    </div>
  );
}

/** Term and detail pairs for a detail pane. */
export function DefList({ items, className }: { items: [ReactNode, ReactNode][]; className?: string }) {
  return (
    <dl className={`deflist${className ? ` ${className}` : ''}`}>
      {items.map(([k, v], i) => (
        <div key={i} style={{ display: 'contents' }}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export interface HeatItem { id: string; name: ReactNode; value: number | string; level: 0 | 1 | 2 | 3; href?: string; /** words for a screen reader, e.g. "Severe, 24 short" */ sr?: string }

/** The one allowed grid: a strip of districts. The number is printed in every cell; level 2 and 3 are hatched, 3 has a top bar. */
export function HeatStrip({ items, label }: { items: HeatItem[]; label: string }) {
  return (
    <ul className="heat" aria-label={label}>
      {items.map((it) => {
        const inner = (
          <>
            <span className="heat-name">{it.name}</span>
            <span className="heat-value num">{it.value}</span>
            {it.sr && <span className="sr-only">{it.sr}</span>}
          </>
        );
        return (
          <li key={it.id}>
            {it.href ? <a className="heat-cell" data-h={it.level} href={it.href}>{inner}</a> : <div className="heat-cell" data-h={it.level}>{inner}</div>}
          </li>
        );
      })}
    </ul>
  );
}
