import { LedgerRow, LinkButton, StatusTag } from '../ds';
import { Icon } from '../../icons';
import { useI18n } from '../../i18n';
import { needBand, type Place } from '../../lib/map-view';
import { placeKindText, placeNode, placeText, primaryNav } from './placeText';
import { districtName, nt } from '../needs/text';

/** One place in the list under the map: its name is a button (focus opens the tooltip on the map), Navigate is a link. */
export function PlaceRow({ p, current, onPick, onActive }: { p: Place; current: boolean; onPick: (id: string) => void; onActive: (id: string | null) => void }) {
  const { lang } = useI18n();
  const nav = primaryNav(p);
  const band = needBand(p.unmet);
  const name = placeText(p, lang);
  return (
    <LedgerRow
      tone={band === 'high' ? 'stop' : band === 'some' ? 'warn' : undefined}
      current={current}
      title={
        p.located ? <button
          type="button"
          className="mp-pick"
          aria-label={`${nt(lang, 'm.pick')}: ${name}`}
          aria-pressed={current}
          onClick={() => onPick(p.id)}
          onFocus={() => onActive(p.id)}
          onBlur={() => onActive(null)}
          onMouseEnter={() => onActive(p.id)}
          onMouseLeave={() => onActive(null)}
        >
          {placeNode(p, lang)}
        </button> : placeNode(p, lang)
      }
      tag={
        p.unmet > 0 ? (
          <StatusTag tone={band === 'high' ? 'stop' : 'warn'} icon={band === 'high' ? 'alert' : 'clock'}>
            <span lang={lang}>{nt(lang, 'm.missing', { n: p.unmet })}</span>
          </StatusTag>
        ) : undefined
      }
      why={<span lang={lang}>{placeKindText(p, lang)}</span>}
      meta={
        <>
          <span lang={lang}><Icon name="pin" size={18} />{districtName(lang, p.district)}</span>
          {p.capacity !== undefined && <span lang={lang}>{nt(lang, 'm.beds', { n: p.capacity })}</span>}
          {p.approxPeople !== undefined && !p.areaOnly && <span lang={lang}>{nt(lang, 'm.people', { n: p.approxPeople })}</span>}
          {p.simulated && <span lang={lang}>{nt(lang, 'm.sim')}</span>}
        </>
      }
      action={
        nav ? (
          <LinkButton variant="secondary" icon="route" href={nav} target="_blank" rel="noreferrer" aria-label={nt(lang, 'm.nav_to', { name })}>
            <span lang={lang}>{nt(lang, 'm.nav')}</span>
          </LinkButton>
        ) : (
          <span className="fine mp-noloc" lang={lang}>{p.areaOnly ? nt(lang, 'm.area_only') : nt(lang, 'm.no_loc')}</span>
        )
      }
    />
  );
}
