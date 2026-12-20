import type { ReactNode } from 'react';
import type { Lang } from '../../i18n';
import { isApple } from '../../lib/nav';
import { placeNav, type Place } from '../../lib/map-view';
import { districtName, nt } from '../needs/text';

/** The name as plain text. A blurred spot gets an area wording, never a name. */
export function placeText(p: Place, lang: Lang): string {
  if (p.areaOnly) return nt(lang, 'm.area_name', { district: districtName(lang, p.district) });
  return lang === 'hi' && p.nameHi ? p.nameHi : p.name;
}

/** The name as a node with the right `lang`: place names keep their own script. */
export function placeNode(p: Place, lang: Lang): ReactNode {
  if (p.areaOnly) return <span lang={lang}>{placeText(p, lang)}</span>;
  return lang === 'hi' && p.nameHi ? <span lang="hi">{p.nameHi}</span> : <span lang="en">{p.name}</span>;
}

/** "Shelter, tent, general" / "Street spot, hospital" / "Collection point", in one language. */
export function placeKindText(p: Place, lang: Lang): string {
  if (p.layer === 'point') return nt(lang, 'm.t_layer_point');
  if (p.layer === 'spot') return p.areaOnly ? nt(lang, 'm.area_only') : `${nt(lang, 'm.t_layer_spot')}, ${nt(lang, `m.s_${p.spotKind ?? 'street'}`)}`;
  const parts = [nt(lang, 'm.t_layer_shelter')];
  if (p.shelterKind) parts.push(nt(lang, `m.k_${p.shelterKind}`));
  if (p.purpose && p.purpose !== 'general') parts.push(nt(lang, `m.p_${p.purpose}`));
  return parts.join(', ');
}

/** The one Navigate target for this device: Apple Maps on an iPhone or iPad, Google Maps elsewhere. */
export function primaryNav(p: Place): string | null {
  const n = placeNav(p);
  if (!n) return null;
  const apple = typeof navigator !== 'undefined' && isApple(navigator.userAgent, navigator.maxTouchPoints);
  return apple ? n.apple : n.google;
}
