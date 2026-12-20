import { Fragment, type ReactNode } from 'react';
import type { Lang } from '../../i18n';
import { dt } from './model';
import { itemName } from '../../items';
import { pointName, spot } from '../../data';
import type { ItemType } from '../../types';

/** `dt()` with node values: `{name}` may be a React node (a place name carrying lang="en"). Plain values fill in as text. */
export function rich(lang: Lang, key: string, vars: Record<string, ReactNode | string | number> = {}): ReactNode {
  const plain: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(vars)) if (typeof v === 'string' || typeof v === 'number') plain[k] = v;
  const parts = dt(lang, key, plain).split(/(\{\w+\})/);
  return (
    <>
      {parts.map((p, i) => {
        const m = /^\{(\w+)\}$/.exec(p);
        const v = m ? vars[m[1]!] : undefined;
        return m && v !== undefined && typeof v !== 'string' && typeof v !== 'number' ? <Fragment key={i}>{v}</Fragment> : p;
      })}
    </>
  );
}

/** A shelter or street spot by name. Official names keep their own script (lang="en"); a street spot has a Hindi name too. */
export function SpotName({ id, lang }: { id: string; lang: Lang }) {
  const s = spot(id);
  return lang === 'hi' && s.kind === 'cluster' && s.nameHi ? <span lang="hi">{s.nameHi}</span> : <span lang="en">{s.name}</span>;
}
export const PointName = ({ id }: { id: string }) => <span lang="en">{pointName(id)}</span>;
export const itemWord = (item: string, lang: Lang): string => itemName(item as ItemType, lang).toLowerCase();
