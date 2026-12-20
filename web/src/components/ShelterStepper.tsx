import { useCallback, useEffect, useRef, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import { Bi, useI18n } from '../i18n';
import { Icon } from '../icons';
import { HOLD_EVERY_MS, HOLD_FIRST_MS, holdStep, stepValue } from './shelterLogic';

/**
 * Big − / + stepper for the shelter screen. A tap moves by 1; holding the button repeats, faster the longer you hold
 * (1, then 5 after 2 s, then 10 after 4 s). Never a keyboard. Keyboard and screen-reader users get plain clicks.
 * The count is read out by one shared live region on the screen, so each stepper stays quiet (aria-live off).
 */
export function ShelterStepper({
  value, onChange, labelKey, icon, min = 0, max = 2000, chips = [], decLabel, incLabel, valueLabel, className,
}: {
  value: number; onChange: (n: number) => void; labelKey: string; icon?: ReactNode; min?: number; max?: number; chips?: number[];
  decLabel: string; incLabel: string; valueLabel: string; className?: string;
}) {
  const { t } = useI18n();
  const name = t(labelKey);
  const valueRef = useRef(value);
  valueRef.current = value;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lastPointer = useRef(-Infinity); // ms of the last pointer event on a button: a click right after one is the same press
  const change = useRef(onChange);
  change.current = onChange;

  const stop = useCallback(() => { clearTimeout(timer.current); timer.current = undefined; }, []);
  useEffect(() => stop, [stop]);

  const apply = (dir: 1 | -1, amount: number) => {
    const next = stepValue(valueRef.current, dir, amount, min, max);
    if (next !== valueRef.current) { valueRef.current = next; change.current(next); }
    return next;
  };
  const begin = (dir: 1 | -1) => (e: PointerEvent) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    lastPointer.current = Date.now();
    apply(dir, 1);
    const started = Date.now();
    const tick = () => {
      const before = valueRef.current;
      const after = apply(dir, holdStep(Date.now() - started));
      if (after === before) return stop(); // hit the limit
      timer.current = setTimeout(tick, HOLD_EVERY_MS);
    };
    stop();
    timer.current = setTimeout(tick, HOLD_FIRST_MS);
  };
  /* A click with no pointer press before it comes from the keyboard or a screen reader: handle it here. */
  const click = (dir: 1 | -1) => () => {
    if (Date.now() - lastPointer.current < 700) return;
    apply(dir, 1);
  };
  const end = () => { stop(); lastPointer.current = Date.now(); };

  const handlers = (dir: 1 | -1) => ({
    onPointerDown: begin(dir), onPointerUp: end, onPointerLeave: end, onPointerCancel: end, onClick: click(dir),
    onContextMenu: (e: MouseEvent) => e.preventDefault(),
  });

  return (
    <div className={`stepper sh2-stepper${value > 0 ? ' stepper-on' : ''}${className ? ` ${className}` : ''}`}>
      <div className="stepper-head">
        {icon}
        <Bi k={labelKey} />
      </div>
      <div className="stepper-row">
        <button type="button" className="step-btn sh2-hold" disabled={value <= min} aria-label={decLabel} {...handlers(-1)}>
          <Icon name="minus" size={30} strokeWidth={2.8} />
        </button>
        <output className="step-val" aria-live="off" aria-label={valueLabel} data-testid="step-val">{value}</output>
        <button type="button" className="step-btn sh2-hold" disabled={value >= max} aria-label={incLabel} {...handlers(1)}>
          <Icon name="plus" size={30} strokeWidth={2.8} />
        </button>
      </div>
      {chips.length > 0 && (
        <div className="chips">
          {chips.map((c) => (
            <button key={c} type="button" className="chip chip-num" onClick={() => apply(1, c)} aria-label={`${name} +${c}`}>+{c}</button>
          ))}
          {value > 0 && (
            <button type="button" className="chip chip-num chip-quiet" onClick={() => { valueRef.current = min; change.current(min); }} aria-label={`${name} 0`}>0</button>
          )}
        </div>
      )}
    </div>
  );
}
