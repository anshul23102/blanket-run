// NDMA SACHET (CAP 1.2) alerts for Delhi.
//
// Gotchas from research/08: the "RSS" URL answers a plain GET with an HTML page (not RSS), a HEAD request
// gets 403, so we only ever GET; each item links to FetchXMLFile?identifier=<id> which returns CAP XML.
// We show the OFFICIAL text and link back to the source; we never paraphrase an alert.
import type { ColdNight } from '../../../core/src/types.js';
import { stripTags, tagBlocks, tagText } from './xml.js';
import { USER_AGENT, type SachetAlert, type TextFetch } from './types.js';

export const FEED_URL = 'https://sachet.ndma.gov.in/cap_public_website/rss/rss_delhi.xml';
export const CAP_URL = (id: string) => `https://sachet.ndma.gov.in/cap_public_website/FetchXMLFile?identifier=${id}`;

export interface FeedItem { identifier: string; url: string; headline: string; published: string | null }

/** Pure: the HTML-wrapped feed page -> its alert links, newest first (feed order). */
export function parseFeedIndex(html: string): FeedItem[] {
  const out: FeedItem[] = [];
  const re = /<a\s+href="(https?:\/\/[^"]*FetchXMLFile\?identifier=(\d+))"[^>]*>([\s\S]*?)<\/a>\s*<\/dd>\s*<dt>[\s\S]*?<span class="comments">([^<]*)<\/span>/g;
  for (let m = re.exec(html); m; m = re.exec(html)) {
    const t = Date.parse(m[4]!.trim());
    out.push({ identifier: m[2]!, url: m[1]!, headline: stripTags(m[3]!), published: Number.isNaN(t) ? null : new Date(t).toISOString() });
  }
  return out;
}

function params(info: string): Record<string, string> {
  const o: Record<string, string> = {};
  for (const p of tagBlocks(info, 'parameter')) {
    const k = tagText(p, 'valueName');
    const v = tagText(p, 'value');
    if (k && v) o[k] = v;
  }
  return o;
}

const splitList = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean);

/** Pure: one CAP 1.2 document -> a SachetAlert. null when it is not CAP, not "Actual", or a cancellation. */
export function parseCap(xml: string): SachetAlert | null {
  if (!/<(?:\w+:)?alert[\s>]/.test(xml)) return null;
  const rawId = tagText(xml, 'identifier');
  if (!rawId) return null;
  if ((tagText(xml, 'status') ?? 'Actual') !== 'Actual') return null;
  if (tagText(xml, 'msgType') === 'Cancel') return null;
  const id = rawId.replace(/^IN-/, '').replace(/_\d+$/, '');
  const infos = tagBlocks(xml, 'info');
  if (infos.length === 0) return null;

  const headline: SachetAlert['headline'] = {};
  const districts = new Set<string>();
  let expires = 0;
  let primary = infos[0]!;
  for (const info of infos) {
    const lang = (tagText(info, 'language') ?? '').toLowerCase();
    const h = tagText(info, 'headline');
    if (lang.startsWith('hi') && h) headline.hi = h;
    if (lang.startsWith('en')) {
      if (h) headline.en = h;
      primary = info;
    }
    const exp = Date.parse(tagText(info, 'expires') ?? '');
    if (!Number.isNaN(exp)) expires = Math.max(expires, exp);
    const dn = params(info).districtNames;
    if (dn) splitList(dn).forEach((d) => districts.add(d));
    else {
      const area = tagText(info, 'areaDesc');
      if (area) splitList(area.replace(/\s+districts?(?:\s+of\s+[\w ]+)?$/i, '')).forEach((d) => districts.add(d));
    }
  }
  // Latest expiry as the original string with its +05:30 offset.
  const expiresAt = infos.map((i) => tagText(i, 'expires')).filter((x): x is string => !!x)
    .sort((a, b) => Date.parse(b) - Date.parse(a))[0];
  if (!expiresAt || !expires) return null;
  const instruction = tagText(primary, 'instruction');
  return {
    id,
    sender: tagText(xml, 'sender') ?? 'unknown',
    sent: tagText(xml, 'sent') ?? '',
    event: tagText(primary, 'event') ?? 'Alert',
    severity: tagText(primary, 'severity') ?? 'Unknown',
    urgency: tagText(primary, 'urgency') ?? 'Unknown',
    expiresAt,
    districts: [...districts],
    headline,
    ...(instruction ? { instruction } : {}),
    sourceUrl: CAP_URL(id),
  };
}

export function activeAlerts(alerts: SachetAlert[], now: Date): SachetAlert[] {
  return alerts.filter((a) => Date.parse(a.expiresAt) > now.getTime());
}

type Level = ColdNight['level'];
const ORDER: Level[] = ['normal', 'cold', 'cold_wave', 'severe_cold_wave'];
const higher = (a: Level | null, b: Level | null): Level | null => (!a ? b : !b ? a : ORDER.indexOf(a) >= ORDER.indexOf(b) ? a : b);

export interface AlertImpact { minLevel: Level | null; wet: boolean; fog: boolean }

/** Pure: what the active official alerts mean for the night level. Never lowers anything. */
export function alertImpact(alerts: SachetAlert[]): AlertImpact {
  let minLevel: Level | null = null;
  let wet = false;
  let fog = false;
  for (const a of alerts) {
    const e = a.event.toLowerCase();
    if (/severe\s+cold\s+wave/.test(e)) minLevel = higher(minLevel, 'severe_cold_wave');
    else if (/cold\s+wave/.test(e)) minLevel = higher(minLevel, 'cold_wave');
    else if (/cold\s+day|ground\s+frost/.test(e)) minLevel = higher(minLevel, 'cold');
    if (/fog/.test(e)) { fog = true; minLevel = higher(minLevel, 'cold'); }
    if (/rain|thunder|hail|drizzle/.test(e)) { wet = true; minLevel = higher(minLevel, 'cold'); }
  }
  return { minLevel, wet, fog };
}

/** Pure: raise a ColdNight using official alerts. Level and wet can only go up. */
export function applyImpact<T extends ColdNight>(night: T, impact: AlertImpact): T {
  return { ...night, level: higher(night.level, impact.minLevel) ?? night.level, wet: night.wet || impact.wet };
}

export interface SachetResult { alerts: SachetAlert[]; failed: number; fetchedAt: string }

async function get(f: TextFetch, url: string): Promise<string> {
  const r = await f(url, { method: 'GET', headers: { 'user-agent': USER_AGENT, accept: 'text/html,application/xml,*/*' } });
  if (!r.ok) throw new Error(`SACHET ${r.status} for ${url}`);
  return r.text();
}

/**
 * GET the feed page, then GET the CAP XML of the newest `maxItems` (default 8) alerts, one at a time.
 * Individual CAP failures are counted, not thrown; an unreachable or unparseable index throws.
 */
export async function fetchSachet(f: TextFetch, opts: { now?: Date; maxItems?: number } = {}): Promise<SachetResult> {
  const now = opts.now ?? new Date();
  const items = parseFeedIndex(await get(f, FEED_URL));
  if (items.length === 0) throw new Error('SACHET feed has no items (layout changed?)');
  const alerts: SachetAlert[] = [];
  let failed = 0;
  for (const item of items.slice(0, opts.maxItems ?? 8)) {
    try {
      const a = parseCap(await get(f, item.url));
      if (a) alerts.push(a);
    } catch {
      failed++;
    }
  }
  return { alerts: activeAlerts(alerts, now), failed, fetchedAt: now.toISOString() };
}
