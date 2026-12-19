/**
 * Design-system primitives. Every one has the same states (default, pressed, disabled, loading),
 * the same sizes, a visible focus ring and no colour-only meaning. Screens compose these; they do
 * not restyle them. The CSS is in styles.css under "components".
 *
 * Button        <Button variant="primary|secondary|quiet|danger|go" size="md|lg|sm" block icon loading />
 * LinkButton    the same look on an <a> (navigation and tel: links)
 * IconButton    48 px square, `label` is required (it becomes aria-label and tooltip)
 * Card          surface with one radius and one shadow; tone="default|raised|info|warn|danger|go"
 * Chip          pill toggle / filter; `selected` sets aria-pressed
 * Tile          the amber slot tile: live number in a dark slot, caption under it
 * Banner        info / warn / danger, always icon + word + text
 * EmptyState, ErrorState, Skeleton
 * Sheet / Modal dialog with focus trap, Esc, scroll lock and focus return
 * CallButton    a tel: link: phone icon, number in the slot font, agency label
 */
import { useEffect, useId, useRef, useState, type AnchorHTMLAttributes, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode } from 'react';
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

/** The signature: a live number in a dark slot with amber digits and its caption below. */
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
