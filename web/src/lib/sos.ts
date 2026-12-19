// SOS text builder. Output is plain text the volunteer reads aloud on 112 or pastes into WhatsApp /
// Telegram / SMS. Nothing is sent anywhere by us. Unknown parts are left out, never printed as blanks.
import { translate } from '../i18n';

export type SosCondition = 'cold' | 'not_responding' | 'child' | 'woman' | 'smoke' | 'elderly' | 'bed' | 'other';
export const SOS_CONDITIONS: SosCondition[] = ['cold', 'not_responding', 'child', 'woman', 'smoke', 'elderly', 'bed', 'other'];

export interface SosInput {
  landmark?: string;
  lat?: number;
  lng?: number;
  people?: number;
  condition?: SosCondition;
}

const MAX_LANDMARK = 200;
const MAX_PEOPLE = 999;

export const formatCoord = (n: number) => n.toFixed(5);
const validCoord = (lat?: number, lng?: number): lat is number =>
  typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

export function mapsLink(lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${formatCoord(lat)},${formatCoord(lng)}`;
}

function oneLang(i: SosInput, lang: 'hi' | 'en', withLink: boolean): string[] {
  const t = (k: string) => translate(lang, k);
  const lines = [t('sos.title')];
  const landmark = i.landmark?.replace(/\s+/g, ' ').trim().slice(0, MAX_LANDMARK);
  if (landmark) lines.push(`${t('sos.place')}: ${landmark}`);
  if (validCoord(i.lat, i.lng)) {
    lines.push(`${t('sos.gps')}: ${formatCoord(i.lat)}, ${formatCoord(i.lng!)}`);
    if (withLink) lines.push(`${t('sos.map')}: ${mapsLink(i.lat, i.lng!)}`);
  }
  if (typeof i.people === 'number' && Number.isFinite(i.people) && i.people >= 1) {
    lines.push(`${t('sos.people')}: ${Math.min(MAX_PEOPLE, Math.floor(i.people))}`);
  }
  if (i.condition) lines.push(`${t('sos.condition')}: ${t(`sos.cond.${i.condition}`)}`);
  return lines;
}

/** 'both' = Hindi block, then English block; the map link appears once. */
export function buildSos(i: SosInput, lang: 'hi' | 'en' | 'both'): string {
  if (lang === 'both') {
    return [...oneLang(i, 'hi', true), '', ...oneLang(i, 'en', false), '', translate('hi', 'sos.footer'), translate('en', 'sos.footer')].join('\n');
  }
  return [...oneLang(i, lang, true), '', translate(lang, 'sos.footer')].join('\n');
}
