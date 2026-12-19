// Emergency sheet by situation, not by agency (research/08 section 3.1). Numbers live here; every
// word the volunteer reads lives in i18n/help.*.json so Hindi and English stay in step.
// Blanket Run never places a call: each number is a tel: link the volunteer taps themselves.

import emergency from '../../../data/emergency.json';

export interface Situation {
  id: SituationId;
  /** Press the first one first. Display form (dashes allowed); use telHref() for the link. */
  numbers: string[];
  tone: 'stop' | 'warn' | 'go';
}

export type SituationId =
  | 'not_responding' | 'hypothermia' | 'child_alone' | 'woman_danger'
  | 'smoke' | 'elderly' | 'mental' | 'needs_bed';

export const SITUATIONS: Situation[] = emergency.situations as Situation[];

/** Where Himmat Plus (Delhi Police women-safety app) lives, for the women-volunteer prompt. */
export const HIMMAT_PLUS_URL: string = emergency.himmatPlus.play;

/** "011-2337 8789" -> "01123378789"; a leading + is kept. */
export function digitsOf(n: string): string {
  return n.replace(/(?!^\+)[^0-9]/g, '');
}

export const telHref = (n: string) => `tel:${digitsOf(n)}`;

export const situationKeys = (id: SituationId | string) => ({
  title: `help.sit.${id}.title`,
  say: `help.sit.${id}.say`,
  do: `help.sit.${id}.do`,
});

/** i18n key for the label of a number (agency name). */
export const numberKey = (n: string) => `help.num.${digitsOf(n)}`;
