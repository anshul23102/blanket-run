import type { ReactNode } from 'react';
import { districtOfSpot, spot } from '../../data';
import type { Lang } from '../../i18n';
import { nt } from './text';

/**
 * What to print for a spot. A sensitive street spot (women and children) is never named: area wording only.
 * A street spot has no district of its own; it takes the district of the nearest shelter.
 */
export function spotLabel(id: string, lang: Lang): { node: ReactNode; text: string; district: string; areaOnly: boolean; kind: 'shelter' | 'cluster' } {
  const s = spot(id);
  const district = (s.kind === 'cluster' ? districtOfSpot(id) : s.district) || 'Unknown';
  if (s.kind === 'cluster' && s.sensitive) {
    const text = nt(lang, 'm.area_only');
    return { node: <span lang={lang}>{text}</span>, text, district, areaOnly: true, kind: 'cluster' };
  }
  if (s.kind === 'cluster' && lang === 'hi' && s.nameHi) return { node: <span lang="hi">{s.nameHi}</span>, text: s.nameHi, district, areaOnly: false, kind: 'cluster' };
  return { node: <span lang="en">{s.name}</span>, text: s.name, district, areaOnly: false, kind: s.kind };
}
