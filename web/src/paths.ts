/**
 * The route table. One place that says which hash belongs to which page, which frame it gets (shell or bare),
 * which navigation item it lights up, and which agent owns the screen. App.tsx holds the matching component
 * table (`PAGES`): to plug a finished page in, change ONE line there. Nothing in this file imports React.
 */
import type { IconName } from './icons';

/** `/runs` query. The location is rounded to 2 decimals (about 1 km): ranking does not need more, and a precise position in a URL is personal data. */
export function runsPath(from?: { lat: number; lon: number }): string {
  return from ? `/runs?lat=${from.lat.toFixed(2)}&lon=${from.lon.toFixed(2)}` : '/runs';
}

export type RouteId =
  | 'start' | 'dashboard' | 'needs' | 'runs' | 'stock' | 'map' | 'districts' | 'shelters' | 'directory' | 'reports' | 'help' | 'more'
  | 'shelter' | 'token-landing' | 'token' | 'slip' | 'replay' | 'onboarding';

export interface RouteDef {
  id: RouteId;
  /** First hash segment(s) that select this route (`#/needs/42` has first segment `needs`). */
  segs: string[];
  /** `shell`: side or bottom navigation, Night Strip and page header around the page. `bare`: the page owns the whole screen. */
  frame: 'shell' | 'bare';
  /** Which navigation item is lit while this route is open. */
  nav?: NavId;
  /** Agent that owns the screen (DESIGN-V3.md section 11). */
  owner: string;
}

export const ROUTES: RouteDef[] = [
  { id: 'start', segs: [''], frame: 'bare', owner: 'S1' },
  { id: 'dashboard', segs: ['dashboard'], frame: 'shell', nav: 'dashboard', owner: 'D1' },
  { id: 'needs', segs: ['needs'], frame: 'shell', nav: 'needs', owner: 'P1' },
  { id: 'runs', segs: ['runs'], frame: 'shell', nav: 'runs', owner: 'P1' },
  { id: 'stock', segs: ['stock'], frame: 'shell', nav: 'stock', owner: 'P1' },
  { id: 'map', segs: ['map'], frame: 'shell', nav: 'map', owner: 'P1' },
  { id: 'districts', segs: ['districts'], frame: 'shell', nav: 'districts', owner: 'P2' },
  { id: 'shelters', segs: ['shelters'], frame: 'shell', nav: 'districts', owner: 'P2' },
  { id: 'directory', segs: ['directory'], frame: 'shell', nav: 'directory', owner: 'P2' },
  { id: 'reports', segs: ['reports'], frame: 'shell', nav: 'reports', owner: 'P3' },
  { id: 'help', segs: ['help'], frame: 'shell', nav: 'help', owner: 'P3' },
  { id: 'more', segs: ['more'], frame: 'shell', nav: 'more', owner: 'S1' },
  // caretaker flow and print-like pages: no navigation
  { id: 'shelter', segs: ['shelter'], frame: 'bare', owner: 'P3' },
  { id: 'token-landing', segs: ['t'], frame: 'bare', owner: 'P3' },
  { id: 'token', segs: ['token'], frame: 'bare', owner: 'P3' },
  { id: 'slip', segs: ['slip'], frame: 'bare', owner: 'P3' },
  { id: 'replay', segs: ['replay'], frame: 'bare', owner: 'P3' },
  { id: 'onboarding', segs: ['onboarding'], frame: 'bare', owner: 'S1' },
];

/** Old first segments that now live somewhere else. The address bar is rewritten, so back and bookmarks stay clean. */
export const REDIRECTS: Record<string, string> = { board: 'dashboard', volunteer: 'runs', point: 'stock', report: 'reports' };

export interface Resolved {
  def: RouteDef;
  /** Path segments after the first one (`/needs/42` gives `['42']`). */
  rest: string[];
  /** The path to show in the address bar (after redirects). Equal to the input when nothing moved. */
  canonical: string;
}

/** Turn a hash path such as `/volunteer?lat=1` into the route that renders it. Unknown paths fall back to Start. */
export function resolveRoute(path: string): Resolved {
  const [pathname = '/', ...q] = path.split('?');
  const query = q.length ? `?${q.join('?')}` : '';
  const [, first = '', ...rest] = pathname.split('/');
  const seg = REDIRECTS[first] ?? first;
  const def = ROUTES.find((r) => r.segs.includes(seg)) ?? ROUTES[0]!;
  const moved = seg !== first;
  return { def, rest: rest.filter(Boolean), canonical: moved ? `/${[seg, ...rest].join('/')}${query}` : path };
}

/* ---------- roles and navigation ---------- */

export type Role = 'coordinator' | 'volunteer' | 'shelter' | 'point';
export const ROLES: Role[] = ['coordinator', 'volunteer', 'shelter', 'point'];
export const ROLE_HOME: Record<Role, string> = { coordinator: '#/dashboard', volunteer: '#/runs', shelter: '#/shelter', point: '#/stock' };
export const ROLE_ICON: Record<Role, IconName> = { coordinator: 'map', volunteer: 'scooter', shelter: 'shelter', point: 'point' };

export type NavId = 'dashboard' | 'needs' | 'runs' | 'stock' | 'map' | 'districts' | 'directory' | 'reports' | 'help' | 'more' | 'tonight';
export interface NavItem { id: NavId; href: string; icon: IconName; labelKey: string; shortKey?: string }
export const NAV_ITEMS: Record<NavId, NavItem> = {
  dashboard: { id: 'dashboard', href: '#/dashboard', icon: 'thermo', labelKey: 'nav.dashboard' },
  needs: { id: 'needs', href: '#/needs', icon: 'alert', labelKey: 'nav.needs' },
  runs: { id: 'runs', href: '#/runs', icon: 'scooter', labelKey: 'nav.runs' },
  stock: { id: 'stock', href: '#/stock', icon: 'point', labelKey: 'nav.stock' },
  map: { id: 'map', href: '#/map', icon: 'map', labelKey: 'nav.map' },
  districts: { id: 'districts', href: '#/districts', icon: 'shelter', labelKey: 'nav.districts', shortKey: 'nav.districts_short' },
  directory: { id: 'directory', href: '#/directory', icon: 'phone', labelKey: 'nav.directory' },
  reports: { id: 'reports', href: '#/reports', icon: 'doc', labelKey: 'nav.reports' },
  help: { id: 'help', href: '#/help', icon: 'help', labelKey: 'nav.help' },
  more: { id: 'more', href: '#/more', icon: 'settings', labelKey: 'nav.more' },
  tonight: { id: 'tonight', href: '#/shelter', icon: 'shelter', labelKey: 'nav.tonight' },
};

/** Side navigation (desktop) per role. */
export const SIDE_NAV: Record<Role, NavId[]> = {
  coordinator: ['dashboard', 'needs', 'runs', 'stock', 'map', 'districts', 'directory', 'reports', 'help'],
  volunteer: ['runs', 'needs', 'map', 'directory', 'help'],
  shelter: ['tonight', 'directory', 'help'],
  point: ['stock', 'directory', 'help'],
};
/** Bottom navigation (phone) per role: five items at most. "More" lists the rest. */
export const BOTTOM_NAV: Record<Role, NavId[]> = {
  coordinator: ['dashboard', 'needs', 'runs', 'map', 'more'],
  volunteer: ['runs', 'map', 'directory', 'help'],
  shelter: ['tonight', 'directory', 'help'],
  point: ['stock', 'directory', 'help'],
};
/** Pages the "More" page lists (every shell page, so nothing is unreachable on a phone). */
export const MORE_LIST: NavId[] = ['dashboard', 'needs', 'runs', 'stock', 'map', 'districts', 'directory', 'reports', 'help'];
