import { useEffect, useMemo, useRef, useState } from 'react';
import { Bi, useI18n } from '../i18n';
import { Icon } from '../icons';
import { useUid } from './ds';
import { AREAS } from './NearbyHelp';
import { DISTRICT_HI, searchShelters, type SearchOption } from './shelterLogic';
import { dt } from './districts/text';
import hi from '../i18n/shelter2.hi.json';
import en from '../i18n/shelter2.en.json';
import '../a11y-extra.css';
import './shelter2.css';

export interface ShelterOption extends SearchOption {
  id: string;
  name: string;
  district?: string;
  /** false = DUSIB has not published where it is. Still listed: all 383 shelters are choosable. */
  locationKnown?: boolean;
}

const DICT = { hi, en } as Record<'hi' | 'en', Record<string, string>>;
const fill = (s: string, v?: Record<string, string | number>) => (v ? s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? `{${k}}`)) : s);
/** Local lookup so the picker needs no wiring in ui.ts. */
export const s2 = (lang: 'hi' | 'en', key: string, v?: Record<string, string | number>): string => fill(DICT[lang][key] ?? DICT.en[key] ?? key, v);

/** Show at most this many rows; the rest are one more keystroke away. */
const MAX_ROWS = 40;

/**
 * Searchable list of rain baseras. Type a name or an area in Hindi or English ("कश्मीरी गेट", "kashmere", "shahdara").
 * The 250 official names are English, so they carry lang="en". The chosen one is shown in full (names wrap, never truncate).
 * `recent` shows the last shelters this phone used as one-tap buttons. With no value chosen yet the panel starts open.
 */
export function ShelterPicker({
  options, value, onChange, labelKey = 'need.your_shelter', recent = [], locked = false,
}: { options: ShelterOption[]; value: string; onChange: (id: string) => void; labelKey?: string; recent?: string[]; locked?: boolean }) {
  const { lang, t } = useI18n();
  const noValue = !value || !options.some((o) => o.id === value);
  const [open, setOpen] = useState(noValue);
  const [q, setQ] = useState('');
  const uid = useUid('sp');
  const trigger = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !open) trigger.current?.focus();
    wasOpen.current = open;
  }, [open]);
  const current = options.find((o) => o.id === value);
  const hits = useMemo(() => searchShelters(options, q, AREAS), [q, options]);
  const shown = hits.slice(0, MAX_ROWS);
  const recentOpts = recent.map((id) => options.find((o) => o.id === id)).filter((o): o is ShelterOption => !!o && o.id !== value);
  const pick = (id: string) => {
    onChange(id);
    setOpen(false);
    setQ('');
  };
  const district = (d?: string) => (d ? (lang === 'hi' && DISTRICT_HI[d] ? DISTRICT_HI[d] : d) : '');
  const areaName = (id?: string) => { const a = AREAS.find((x) => x.id === id); return a ? a[lang] : ''; };
  return (
    <div className="sp">
      <span className="sp-label" id={`${uid}-l`}><Bi k={labelKey} /></span>
      {!open && current ? (
        <button type="button" ref={trigger} className="sp-current" onClick={() => !locked && setOpen(true)} disabled={locked} aria-labelledby={`${uid}-l ${uid}-c`}>
          <Icon name="shelter" size={24} />
          <span className="sp-current-text" id={`${uid}-c`}>
            <span className="sp-name" lang="en">{current.name}</span>
            {current.district && <span className="sp-district" lang={lang}>{district(current.district)}{current.locationKnown === false && ` · ${dt(lang, 'pick.no_location')}`}</span>}
          </span>
          {!locked && <span className="sp-change">{s2(lang, 's2.change')}<Icon name="chevron_down" size={18} /></span>}
        </button>
      ) : (
        <div className="sp-panel">
          {noValue && (
            <p className="sp-first">
              <strong>{s2(lang, 's2.pick_first')}</strong>
              <span lang={lang} className="muted"> {s2(lang, 's2.pick_first_hint')}</span>
            </p>
          )}
          <label className="sp-search">
            <span className="sr-only">{s2(lang, 's2.search')}</span>
            <Icon name="search" size={20} />
            <input
              type="search" autoFocus={!noValue} value={q} onChange={(e) => setQ(e.target.value)} placeholder={s2(lang, 's2.search_ph')}
              autoComplete="off" autoCapitalize="none" spellCheck={false} enterKeyHint="search"
              onKeyDown={(e) => {
                if (e.key === 'Escape' && !noValue) setOpen(false);
                if (e.key === 'Enter' && shown[0] && q.trim()) { e.preventDefault(); pick(shown[0].option.id); }
              }}
            />
          </label>
          {recentOpts.length > 0 && !q && (
            <div className="sp-recent">
              <span className="muted">{s2(lang, 's2.recent')}</span>
              {recentOpts.map((o) => (
                <button key={o.id} type="button" className="sp-opt sp-recent-btn" onClick={() => pick(o.id)}>
                  <span className="sp-name" lang="en">{o.name}</span>
                </button>
              ))}
            </div>
          )}
          <p className="sp-count" aria-live="polite">{s2(lang, 's2.count', { n: hits.length })}</p>
          {hits.length === 0 ? (
            <p className="sp-none">{s2(lang, 's2.none')}</p>
          ) : (
            <ul className="sp-list" aria-labelledby={`${uid}-l`}>
              {shown.map(({ option: o, km, area }) => (
                <li key={o.id}>
                  <button type="button" aria-pressed={o.id === value} className="sp-opt" onClick={() => pick(o.id)}>
                    <span className="sp-current-text">
                      <span className="sp-name" lang="en">{o.name}</span>
                      <span className="sp-district" lang={lang}>
                        {district(o.district)}
                        {o.locationKnown === false && ` · ${dt(lang, 'pick.no_location')}`}
                        {km !== undefined && ` · ${s2(lang, 's2.near', { km: km.toFixed(1), area: areaName(area) })}`}
                      </span>
                    </span>
                    {o.id === value && <Icon name="check" size={22} strokeWidth={3} />}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {hits.length > MAX_ROWS && <p className="sp-count">{s2(lang, 's2.showing', { n: MAX_ROWS })}</p>}
          {!noValue && <button type="button" className="btn btn-ghost btn-block" onClick={() => setOpen(false)}>{t('gen.close')}</button>}
        </div>
      )}
    </div>
  );
}
