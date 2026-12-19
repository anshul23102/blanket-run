// Shapes and helpers for the official SACHET alert banner and the smog hint. The data comes from the
// feeds Lambda (api/src/feeds); this file only decides what to show.
export interface OfficialAlert {
  id: string;
  sender: string;
  event: string;
  severity: string;
  expiresAt: string;
  districts: string[];
  headline: { en?: string; hi?: string };
  sourceUrl: string;
}

export interface SmogHintLike { level: 'unknown' | 'ok' | 'poor' | 'severe'; masks: boolean; prioritiseVulnerable: boolean }

/** A real alert captured from the live feed on 19 Dec 2026 (fog nowcast of 9 Nov). Demo mode only, labelled as such. */
export const sampleAlert: OfficialAlert = {
  id: '1794187147049022',
  sender: 'IMD-New-Delhi',
  event: 'Very Dense Fog',
  severity: 'Extreme',
  expiresAt: '2026-11-09T09:00:00+05:30',
  districts: ['Central', 'East', 'New Delhi', 'North', 'North East', 'Shahdara', 'South', 'South East'],
  headline: { en: 'Very Dense Fog is very likely to occur at many places over Central, East, New Delhi, North, North East, Shahdara, South, South East in next 3 hours.' },
  sourceUrl: 'https://sachet.ndma.gov.in/cap_public_website/FetchXMLFile?identifier=1794187147049022',
};

/** Official text as published, in the reader's language when the feed has it. Never rewritten. */
export function pickHeadline(a: OfficialAlert, lang: 'hi' | 'en'): { text: string; lang: 'hi' | 'en' } {
  const other = lang === 'hi' ? 'en' : 'hi';
  if (a.headline[lang]) return { text: a.headline[lang]!, lang };
  if (a.headline[other]) return { text: a.headline[other]!, lang: other };
  return { text: a.event, lang: 'en' };
}

export const activeOnly = (alerts: OfficialAlert[], now = new Date()) => alerts.filter((a) => Date.parse(a.expiresAt) > now.getTime());

export function smogKey(h: SmogHintLike): 'smog.priority' | 'smog.mask' | null {
  if (h.prioritiseVulnerable) return 'smog.priority';
  if (h.masks) return 'smog.mask';
  return null;
}
