import type { ReactNode } from 'react';
import { Button, DefList, LinkButton } from '../ds';
import { Icon } from '../../icons';
import { formatDate, useI18n } from '../../i18n';
import { placeNav, type Place } from '../../lib/map-view';
import { placeKindText, placeNode, placeText } from './placeText';
import { districtName, nt } from '../needs/text';

/** The chosen place in full: what it is, who runs it, what is missing, and the three ways to get directions. */
export function PlacePanel({ p, onClose }: { p: Place; onClose: () => void }) {
  const { lang } = useI18n();
  const L = (k: string, v?: Record<string, string | number>) => nt(lang, k, v);
  const nav = placeNav(p);
  const rows: [ReactNode, ReactNode][] = [];
  rows.push([<span lang={lang} key="k1">{L('m.district')}</span>, <span lang={lang} key="v1">{districtName(lang, p.district)}</span>]);
  if (p.capacity !== undefined) rows.push([<span lang={lang} key="k2">{L('m.kind')}</span>, <span lang={lang} key="v2">{placeKindText(p, lang)}</span>]);
  return (
    <section className="mp-panel" aria-labelledby="mp-sel-h">
      <div className="mp-panel-head">
        <p className="mp-eyebrow" id="mp-sel-eyebrow" lang={lang}>{L('m.sel_h')}</p>
        <Button variant="quiet" onClick={onClose} aria-label={L('m.sel_close')}><Icon name="x" size={20} /><span lang={lang}>{L('m.sel_close')}</span></Button>
      </div>
      <h3 id="mp-sel-h" className="mp-panel-title">{placeNode(p, lang)}</h3>
      <p className="mp-panel-sub" lang={lang}>{placeKindText(p, lang)}</p>
      <DefList items={rows} className="mp-def" />
      <ul className="mp-facts" lang={lang}>
        {p.capacity !== undefined && <li>{L('m.beds', { n: p.capacity })}</li>}
        {p.agency && <li>{L('m.agency', { name: p.agency })}</li>}
        {p.lastReported && <li>{L('m.reported', { date: formatDate(lang, p.lastReported) })}</li>}
        {p.approxPeople !== undefined && !p.areaOnly && <li>{L('m.people', { n: p.approxPeople })}</li>}
        <li>{p.unmet > 0 ? L('m.missing', { n: p.unmet }) : L('m.no_need')}</li>
        <li>{p.simulated ? L('m.sim') : L('m.real')}</li>
      </ul>
      {p.needId && (
        <LinkButton variant="secondary" icon="alert" href={`#/needs/${encodeURIComponent(p.needId)}`}><span lang={lang}>{L('m.open_need')}</span></LinkButton>
      )}
      {nav ? (
        <div className="mp-nav" role="group" aria-label={L('m.nav_other')}>
          <LinkButton variant="primary" icon="route" href={nav.google} target="_blank" rel="noreferrer" aria-label={`${L('m.nav_to', { name: placeText(p, lang) })} (${L('m.nav_google')})`}>
            <span lang={lang}>{L('m.nav_google')}</span>
          </LinkButton>
          <LinkButton variant="secondary" href={nav.apple} target="_blank" rel="noreferrer" aria-label={`${L('m.nav_to', { name: placeText(p, lang) })} (${L('m.nav_apple')})`}>
            <span lang={lang}>{L('m.nav_apple')}</span>
          </LinkButton>
          <LinkButton variant="secondary" href={nav.geo} aria-label={`${L('m.nav_to', { name: placeText(p, lang) })} (${L('m.nav_geo')})`}>
            <span lang={lang}>{L('m.nav_geo')}</span>
          </LinkButton>
        </div>
      ) : (
        <p className="fine" lang={lang}>{p.areaOnly ? L('m.note_blur') : L('m.no_loc')}</p>
      )}
    </section>
  );
}
