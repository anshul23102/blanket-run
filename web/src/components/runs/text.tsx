import type { ReactNode } from 'react';
import { Stacked, type Lang } from '../../i18n';
import en from '../../i18n/runs.en.json';
import hi from '../../i18n/runs.hi.json';

type Dict = Record<string, string>;
type Vars = Record<string, string | number>;

/**
 * A local string lookup for one page (i18n.tsx belongs to the language agent). `key.one` is used when vars.n is exactly 1.
 * One language per string: `T` renders through `Stacked`, so the policy in lib/langPolicy.ts decides single or both.
 */
export function makeText(dicts: Record<Lang, Dict>) {
  const tx = (l: Lang, k: string, v?: Vars): string => {
    const key = v?.n === 1 && (dicts[l][`${k}.one`] ?? dicts.en[`${k}.one`]) ? `${k}.one` : k;
    return (dicts[l][key] ?? dicts.en[key] ?? k).replace(/\{(\w+)\}/g, (_, n: string) => (v && n in v ? String(v[n]) : `{${n}}`));
  };
  /** Plain label in the active language (both only when `dual`, or the key is allow-listed). */
  function T({ k, v, dual, className }: { k: string; v?: Vars; dual?: boolean; className?: string }) {
    return <Stacked k={k} dual={dual} className={className} text={(l) => tx(l, k, v)} />;
  }
  /**
   * A sentence with place names (or other nodes) in it. `slots` fills {name} holes with a node for each language,
   * so an English proper noun sits in a Hindi sentence with its own lang attribute and is read by the right voice.
   */
  function S({ k, v, slots, dual }: { k: string; v?: Vars; slots: Record<string, (l: Lang) => ReactNode>; dual?: boolean }) {
    const line = (l: Lang): ReactNode => {
      const parts = tx(l, k, v).split(/(\{\w+\})/g);
      return <>{parts.map((p, i) => { const m = /^\{(\w+)\}$/.exec(p); return m && slots[m[1]!] ? <span key={i}>{slots[m[1]!]!(l)}</span> : p; })}</>;
    };
    return <Stacked k={k} dual={dual} text={line} />;
  }
  return { tx, T, S };
}

export const { tx: rt, T: Rt, S: Rs } = makeText({ en, hi });
/** A place name in its own script: Hindi where the data has one, otherwise the English name marked lang="en". */
export const place = (name: string, nameHi?: string | null) => (l: Lang): ReactNode => (l === 'hi' && nameHi ? <span lang="hi">{nameHi}</span> : <span lang="en">{name}</span>);
