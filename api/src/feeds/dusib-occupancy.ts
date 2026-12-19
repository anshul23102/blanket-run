// DUSIB occupancy report: https://www.delhishelterboard.in/occupancy-report/
//
// A ~1.1 MB HTML page, one table row per shelter: S.No, NS code, location (with a hidden pop-up block
// holding HRC / agency / division contact names and mobile numbers), capacity, then Day/Night counts
// for 7 dates ("NA" where not reported). We read ONLY: type (section header), NS code, location name,
// row note, capacity and the counts with their report time. The contact block is skipped by
// construction, and every string we do keep is scrubbed of phone-like and email-like text as a
// second line of defence. Blank is null, never 0.
import { USER_AGENT, type OccupancySnapshot, type ShelterNightCount, type ShelterOccupancy, type TextFetch } from './types.js';
import { decodeEntities, stripTags } from './xml.js';

export const OCCUPANCY_URL = 'https://www.delhishelterboard.in/occupancy-report/';

const MONTHS: Record<string, string> = { jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06', jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12' };

/** Remove anything that looks like a phone number or email. */
export function scrub(s: string): string {
  return s
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '')
    .replace(/\+?\d[\d\s-]{8,}\d/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function to24(h: string, m: string, s: string, ap: string): string {
  let hh = Number(h) % 12;
  if (/^p/i.test(ap)) hh += 12;
  return `${String(hh).padStart(2, '0')}:${m}:${s}`;
}

/** "Sat, 19 Dec, 2026 at 10:21:48 am" -> ISO with +05:30. */
function parseAsOf(html: string): string | null {
  const m = /Report Last Updated on\s*(?:\w+,\s*)?(\d{1,2})\s+(\w{3})\w*,?\s+(\d{4})\s+at\s+(\d{1,2}):(\d{2}):(\d{2})\s*([ap]m)/i.exec(html);
  if (!m) return null;
  const mon = MONTHS[m[2]!.toLowerCase()];
  if (!mon) return null;
  return `${m[3]}-${mon}-${m[1]!.padStart(2, '0')}T${to24(m[4]!, m[5]!, m[6]!, m[7]!)}+05:30`;
}

/** The seven "dd/mm/yyyy" column dates, as yyyy-mm-dd. */
function parseDates(html: string): string[] {
  const head = html.slice(0, html.search(/RCC BUILDING|<td colspan="18">/i) > 0 ? html.search(/<td colspan="18">/i) : 20000);
  return [...head.matchAll(/<td colspan="2">(\d{2})\/(\d{2})\/(\d{4})<\/td>/g)].map((m) => `${m[3]}-${m[2]}-${m[1]}`);
}

function parseCell(cell: string): { count: number | null; reportedAt: string | null } {
  const text = stripTags(cell);
  if (!/^\d+$/.test(text)) return { count: null, reportedAt: null }; // "NA", "&nbsp;", empty
  const t = /On\s+(\d{2})\/(\d{2})\/(\d{4})\s+At\s+(\d{1,2}):(\d{2}):(\d{2})\s*([ap]m)/i.exec(decodeEntities(cell));
  const reportedAt = t ? `${t[3]}-${t[2]}-${t[1]}T${to24(t[4]!, t[5]!, t[6]!, t[7]!)}+05:30` : null;
  return { count: Number(text), reportedAt };
}

const intOrNull = (s: string): number | null => (/^\d+$/.test(s.trim()) ? Number(s.trim()) : null);

/** Pure: the report page -> counts per shelter. Throws if no rows (layout changed). */
export function parseOccupancy(html: string, fetchedAt: string): OccupancySnapshot {
  const dates = parseDates(html);
  const shelters: ShelterOccupancy[] = [];
  let type = 'UNKNOWN';
  // The pop-up contact table inside each row has its own <tr>s, so we do not split on <tr>. Instead we
  // find section headers and row starts in order, and treat the text up to the next marker as the segment.
  const marker = /<td colspan="18">([^<]*)<\/td>|<td style="color:#ababab">\d+<\/td>\s*<td[^>]*>([^<]*)<\/td>/g;
  const marks = [...html.matchAll(marker)];
  marks.forEach((m, k) => {
    if (m[1] !== undefined) { type = stripTags(m[1]); return; }
    const nsCode = stripTags(m[2] ?? '');
    if (!/^\d+$/.test(nsCode)) return;
    const seg = html.slice(m.index! + m[0].length, marks[k + 1]?.index ?? html.length);
    // The location cell holds the pop-up with contacts. Take only the anchor text and the sibling note span.
    const name = /<a href="#" onclick="return spop\(\d+\)">([\s\S]*?)<\/a>\s*&nbsp;\s*<span style="color:#ff0000">([^<]*)<\/span>/.exec(seg);
    const close = /<\/div>\s*<\/td>/.exec(seg);
    if (!name || !close) return;
    const numbers = seg.slice(close.index + close[0].length).split('</tr>')[0]!;
    const cells = [...numbers.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)].map((c) => c[1]!);
    const capacity = intOrNull(stripTags(cells[0] ?? ''));
    const nights: ShelterNightCount[] = dates.map((date, i) => {
      const day = parseCell(cells[1 + 2 * i] ?? '');
      const night = parseCell(cells[2 + 2 * i] ?? '');
      return { date, day: day.count, night: night.count, reportedAt: night.reportedAt ?? day.reportedAt };
    });
    const latest = [...nights].reverse().find((n) => n.night !== null) ?? null;
    const note = scrub(stripTags(name[2]!));
    shelters.push({
      nsCode, shelterId: `S${nsCode}`, name: scrub(stripTags(name[1]!)), type, capacity,
      note: note || null, nights, latest,
    });
  });
  if (shelters.length === 0) throw new Error('DUSIB occupancy: no shelter rows found (layout changed?)');
  return { source: 'DUSIB', sourceUrl: OCCUPANCY_URL, asOf: parseAsOf(html), fetchedAt, shelters };
}

/** "Official: 37/60 (DUSIB, night of 2026-12-18)". null when no count was ever reported: unknown, not zero. */
export function officialLine(s: ShelterOccupancy): { text: string; night: number; capacity: number | null } | null {
  if (!s.latest || s.latest.night === null) return null;
  const cap = s.capacity === null ? '?' : String(s.capacity);
  return { text: `Official: ${s.latest.night}/${cap} (DUSIB, night of ${s.latest.date})`, night: s.latest.night, capacity: s.capacity };
}

/** One polite GET. Run it at most a couple of times a day. */
export async function fetchOccupancy(f: TextFetch, opts: { now?: Date } = {}): Promise<OccupancySnapshot> {
  const r = await f(OCCUPANCY_URL, { method: 'GET', headers: { 'user-agent': USER_AGENT, accept: 'text/html' } });
  if (!r.ok) throw new Error(`DUSIB occupancy ${r.status}`);
  return parseOccupancy(await r.text(), (opts.now ?? new Date()).toISOString());
}
