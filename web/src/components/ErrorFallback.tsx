import { Component, type ReactNode } from 'react';
import { translate, type Lang } from '../i18n';
import { shouldStack } from '../lib/langPolicy';
import { HELPLINES } from '../types';

export const lang = (): Lang => ((localStorage.getItem('br-lang') as Lang) === 'en' ? 'en' : 'hi');

/** Three inline glyphs: the fallback must not pull the whole icon set into the first-load bundle. */
const G = {
  alert: 'M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0ZM12 9.5v4M12 17.5h.01',
  refresh: 'M21 12a9 9 0 1 1-9-9c2.5 0 4.9 1 6.7 2.7L21 8M21 3v5h-5',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1Z',
};
function Icon({ name, size }: { name: keyof typeof G; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="ic">
      <path d={G[name]} />
    </svg>
  );
}

/** A bilingual line that needs no React context: used where the app itself may be broken. */
export function L({ k }: { k: string }) {
  const first = lang();
  const second: Lang = first === 'hi' ? 'en' : 'hi';
  // Crash screen: the app itself is broken, so every line stays in both languages (allow-listed 'ui.error_', 'ui.reload').
  return (
    <span className="bi">
      <span lang={first} className="bi-1">{translate(first, k)}</span>
      {shouldStack(k, true) && <span lang={second} className="bi-2">{translate(second, k)}</span>}
    </span>
  );
}

/**
 * If anything breaks, still show the phone numbers and a way back. Plain components only: no context, no
 * router, no network. The two tel: links work even with the rest of the app gone.
 */
export class Crash extends Component<{ children: ReactNode; resetKey?: string }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  /** One broken screen must not break the others: moving to another address gives the next screen a clean start. */
  componentDidUpdate(prev: { resetKey?: string }) {
    if (this.state.failed && prev.resetKey !== this.props.resetKey) this.setState({ failed: false });
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="crash state state-error" role="alert" data-theme="night">
        <span className="state-icon"><Icon name="alert" size={32} /></span>
        <p className="state-title"><L k="ui.error_title" /></p>
        <p className="state-body"><L k="ui.error_body" /></p>
        <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => location.reload()}>
          <Icon name="refresh" size={24} /><L k="ui.reload" />
        </button>
        <div className="state-calls">
          <a className="btn btn-danger btn-call" href={`tel:${HELPLINES.emergency}`}><Icon name="phone" size={24} /><L k="help.call_emergency" /></a>
          <a className="btn btn-go btn-call" href={`tel:${HELPLINES.dusib}`}><Icon name="phone" size={24} /><L k="help.call_shelter_board" /></a>
        </div>
      </div>
    );
  }
}
