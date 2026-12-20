import { useEffect, useState, type ReactNode } from 'react';
import { approxKm, nearestEmergencyHospitals, nearestPolice } from '../../../../core/src/nearby';
import { useI18n } from '../../i18n';
import { Icon } from '../../icons';
import { Banner, CallRow, DefList, Meter, SectionHeader, StatusTag } from '../ds';
import { NavigateButton } from '../NavigateButton';
import { SHELTERS } from '../../data';
import { derivedDistrictOf, getGround, headCount, kindOf, legacyOf, loadPlaces, pctOf, pressureOf, PRESSURE_TONE, purposeOf, type PlaceLists } from './model';
import { dateText, dt, num } from './text';

const dist = (km: number): string => { const a = approxKm(km); return `${a.value} ${a.unit}`; };

/** `#/shelters/:id`: one shelter. Organisation names only, no caretaker, no phone of a person. */
export function ShelterDetail({ id }: { id: string }) {
  const { lang } = useI18n();
  const t = (k: string, v?: Record<string, string | number>) => dt(lang, k, v);
  const s = SHELTERS.find((x) => x.id === id);
  const [lists, setLists] = useState<PlaceLists | null>(null);
  const located = !!s && s.locationKnown && s.lat !== null && s.lon !== null;
  useEffect(() => {
    if (!located) return;
    let alive = true;
    void loadPlaces().then((l) => alive && setLists(l));
    return () => { alive = false; };
  }, [located]);
  if (!s) {
    return (
      <div className="sh-page dx-page" lang={lang}>
        <a className="sh-link" href="#/shelters"><Icon name="arrow" size={22} style={{ transform: 'scaleX(-1)' }} />{t('back.shelters')}</a>
        <h1>{t('s.unknown_title')}</h1>
        <p>{t('s.unknown_body')}</p>
      </div>
    );
  }
  const c = headCount(s.id);
  const pr = pressureOf(c?.n ?? null, s.capacity);
  const d = legacyOf(s);
  const g13 = derivedDistrictOf(s.id);
  const g13row = g13 ? getGround(g13) : undefined;
  const at = located ? { lat: s.lat as number, lon: s.lon as number } : null;
  const hosp = at && lists ? nearestEmergencyHospitals(at, lists.hospitals, 1)[0] : undefined;
  const police = at && lists ? nearestPolice(at, lists.police, 1)[0] : undefined;
  const pct = c ? pctOf(c.n, s.capacity) : null;
  const purpose = purposeOf(s);
  return (
    <div className="sh-page dx-page" lang={lang}>
      <a className="sh-link dx-back" href={`#/districts/${d.id}`}><Icon name="arrow" size={22} style={{ transform: 'scaleX(-1)' }} />{t('back.district', { name: lang === 'hi' ? d.nameHi : d.label })}</a>
      <h1 lang="en">{s.name}</h1>
      <p className="dx-lead"><StatusTag tone={PRESSURE_TONE[pr]}>{t(`press.${pr}`)}</StatusTag> {t(`kind.${kindOf(s)}`)}</p>

      <SectionHeader title={t('s.count_h')} />
      {c ? (
        <>
          <Meter label={t('s.meter')} value={Math.min(c.n, s.capacity)} max={s.capacity} valueText={t('s.meter_v', { count: num(c.n), cap: num(s.capacity), pct: pct ?? 0 })} tone={PRESSURE_TONE[pr]} />
          <p className="fine">{t('s.count_src', { night: dateText(lang, c.night), date: dateText(lang, s.lastReported) })}</p>
          {pr === 'over' && <p className="fine">{t('s.over_note')}</p>}
        </>
      ) : (
        <Banner tone="warn"><span lang={lang}>{t('s.not_reported')}</span></Banner>
      )}

      <SectionHeader title={t('s.facts_h')} />
      <DefList items={[
        [t('s.f_district'), <span key="d" lang={lang}>{lang === 'hi' ? d.nameHi : d.label} <span className="fine">({t('dd.dusib_label')})</span></span>],
        ...(g13row ? [[t('s.f_derived'), <span key="g" lang={lang}>{lang === 'hi' ? g13row.nameHi : g13row.nameEn} <span className="fine">({t('s.derived_tag')})</span></span>] as [string, ReactNode]] : []),
        [t('s.f_kind'), t(`kind.${kindOf(s)}`)],
        [t('s.f_type'), t(`purpose.${purpose}`)],
        [t('s.f_cap'), <span key="c" className="num">{num(s.capacity)}</span>],
        [t('s.f_last'), s.lastReported ? dateText(lang, s.lastReported) : t('press.none')],
        [t('s.f_division'), <span key="v" className="num">{s.division ?? '-'}</span>],
        [t('s.f_agency'), s.agency ? <span key="a" lang="en">{s.agency}</span> : '-'],
      ]} />

      <SectionHeader title={t('s.where_h')} />
      {at ? (
        <>
          <NavigateButton lat={at.lat} lon={at.lon} label={s.name} />
          <DefList items={[
            [t('s.f_hosp'), hosp ? <span key="h"><span lang="en">{hosp.place.name}</span>, {dist(hosp.place.km)} <span className="fine">({t(hosp.emergency === 'confirmed' ? 'near.emerg_yes' : 'near.emerg_unknown')})</span></span> : t(lists ? 'near.none' : 'near.loading')],
            [t('s.f_police'), police ? <span key="p"><span lang="en">{police.name}</span>, {dist(police.km)}</span> : t(lists ? 'near.none' : 'near.loading')],
          ]} />
          <p className="fine">{t('s.straight')}</p>
        </>
      ) : (
        <>
          <Banner tone="warn"><span lang={lang}>{t('s.no_location')}</span></Banner>
          <CallRow number="14461" tone="go" />
        </>
      )}
    </div>
  );
}
