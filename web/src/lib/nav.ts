// Navigation deep links. No routing API, no key: we hand the destination to the maps app the volunteer
// already has (research/08). Two-wheeler mode because runs happen by scooter at night.

export interface LatLng { lat: number; lng: number }

function check(p: LatLng): LatLng {
  if (!Number.isFinite(p.lat) || !Number.isFinite(p.lng) || Math.abs(p.lat) > 90 || Math.abs(p.lng) > 180) {
    throw new RangeError('invalid coordinates');
  }
  return p;
}

export function googleNavUrl(p: LatLng): string {
  check(p);
  return `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}&travelmode=two-wheeler&dir_action=navigate`;
}

export function appleMapsUrl(p: LatLng): string {
  check(p);
  return `https://maps.apple.com/?daddr=${p.lat},${p.lng}&dirflg=d`;
}

/** RFC 5870 geo: URI. Android offers every installed maps app (OsmAnd, Mappls, Google). */
export function geoUrl(p: LatLng, label?: string): string {
  check(p);
  const base = `geo:${p.lat},${p.lng}?q=${p.lat},${p.lng}`;
  const clean = label?.replace(/[()]/g, '').trim();
  return clean ? `${base}(${encodeURIComponent(clean)})` : base;
}

export function navLinks(p: LatLng, label?: string) {
  return { google: googleNavUrl(p), apple: appleMapsUrl(p), geo: geoUrl(p, label) };
}

/** iPhones and iPads (including iPadOS reporting as Mac with touch). */
export function isApple(ua: string, maxTouchPoints = 0): boolean {
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && maxTouchPoints > 1);
}
