import { useEffect, useState } from 'react';
import { useI18n } from '../../i18n';
import { Ledger, LedgerRow, StatusTag } from '../ds';
import { Icon } from '../../icons';
import { POINTS, districtOfPoint, pointName } from '../../data';
import { loadPlaces, rankHospitals, SOURCES, type Ground13, type Place, type PlaceLists } from './model';
import { dt } from './text';

/** Hotspots, vulnerabilities and sources of one or more (derived) 13-districts. Landmarks only; blurred ones carry no name. */
export function GroundReality({ grounds, heading }: { grounds: Ground13[]; heading?: boolean }) {
  const { lang } = useI18n();
  const t = (k: string, v?: Record<string, string | number>) => dt(lang, k, v);
  if (grounds.length === 0) return <p className="fine" lang={lang}>{t('ground.none')}</p>;
  const srcKeys = [...new Set(grounds.flatMap((g) => g.sources))];
  return (
    <div lang={lang} className="dx-ground">
      {grounds.map((g) => (
        <section key={g.id} aria-labelledby={`gr-${g.id}`} className="dx-ground-item">
          {heading !== false && (
            <h3 id={`gr-${g.id}`} className="dx-h3">
              {lang === 'hi' ? g.nameHi : g.nameEn}
              {g.new && <StatusTag tone="info">{t('ground.new')}</StatusTag>}
            </h3>
          )}
          <p className="fine">{t('ground.sdm', { list: g.sdm })}</p>
          <Ledger aria-label={t('ground.hotspots')}>
            {g.hotspots.map((h, i) => (
              <LedgerRow
                key={i} density="dense" tone={h.blur ? 'info' : 'idle'} titleAs="p"
                title={h.blur ? <span lang={lang}>{t('ground.blurred')}</span> : <span lang={lang}>{lang === 'hi' ? h.nameHi : h.nameEn}</span>}
                why={<span lang={lang}>{t(`hk.${h.kind}`)}</span>}
              />
            ))}
          </Ledger>
          <ul className="dx-vuln" aria-label={t('ground.vuln')}>
            {g.vulnerabilities.map((v) => <li key={v} lang={lang}><Icon name="alert" size={18} />{t(`vuln.${v}`)}</li>)}
          </ul>
        </section>
      ))}
      <p className="fine dx-sources">
        {t('ground.sources')}{' '}
        {srcKeys.map((k, i) => {
          const s = SOURCES[k];
          if (!s) return null;
          return (
            <span key={k}>
              {i > 0 && '; '}
              {s.url ? <a href={s.url} target="_blank" rel="noreferrer" lang="en">{s.label}</a> : <span lang="en">{s.label}</span>}
            </span>
          );
        })}
        {'. '}{t('ground.estimate')}
      </p>
    </div>
  );
}

/** Hospitals, free-food points and collection points that sit in the same districts. Hospitals load on first use. */
export function PlacesNearby({ grounds, legacyLabel }: { grounds: Ground13[]; legacyLabel?: string }) {
  const { lang } = useI18n();
  const t = (k: string, v?: Record<string, string | number>) => dt(lang, k, v);
  const [lists, setLists] = useState<PlaceLists | null>(null);
  useEffect(() => { let alive = true; void loadPlaces().then((l) => alive && setLists(l)); return () => { alive = false; }; }, []);
  const hospitalIds = new Set(grounds.flatMap((g) => g.hospitals));
  const foodIds = new Set(grounds.flatMap((g) => g.food));
  const pointIds = legacyLabel ? POINTS.filter((p) => districtOfPoint(p.id) === legacyLabel).map((p) => p.id) : grounds.flatMap((g) => g.points);
  const hospitals: Place[] = lists ? rankHospitals(lists.hospitals.filter((h) => hospitalIds.has(h.id))) : [];
  const food: Place[] = lists ? lists.food.filter((f) => foodIds.has(f.id)) : [];
  return (
    <div lang={lang} className="dx-places">
      <h3 className="dx-h3">{t('near.hospitals')}</h3>
      {!lists ? <p className="fine">{t('near.loading')}</p> : hospitals.length === 0 ? <p className="fine">{t('near.none')}</p> : (
        <Ledger aria-label={t('near.hospitals')}>
          {hospitals.slice(0, 6).map((h) => (
            <LedgerRow key={h.id} density="dense" titleAs="p" tone={h.emergency === true ? 'go' : 'idle'}
              title={<span lang="en">{h.name}</span>}
              tag={<StatusTag tone={h.emergency === true ? 'go' : 'idle'}>{t(h.emergency === true ? 'near.emerg_yes' : 'near.emerg_unknown')}</StatusTag>}
              action={h.phone ? <a className="dx-tel" href={`tel:${h.phone.replace(/[^\d+]/g, '')}`}><Icon name="phone" size={20} /><span lang={lang}>{t('lbl.call')}</span> <span className="num">{h.phone}</span></a> : undefined}
            />
          ))}
        </Ledger>
      )}
      {lists && hospitals.length > 0 && <p className="fine">{t('near.hosp_count', { shown: Math.min(6, hospitals.length), n: hospitals.length })}</p>}
      <h3 className="dx-h3">{t('near.food')}</h3>
      {!lists ? <p className="fine">{t('near.loading')}</p> : food.length === 0 ? <p className="fine">{t('near.none_food')}</p> : (
        <Ledger aria-label={t('near.food')}>
          {food.map((f) => <LedgerRow key={f.id} density="dense" titleAs="p" title={<span lang="en">{f.name}</span>} why={<span lang={lang}>{t('near.food_unverified')}</span>} />)}
        </Ledger>
      )}
      <h3 className="dx-h3">{t('near.points')}</h3>
      {pointIds.length === 0 ? <p className="fine">{t('near.none_points')}</p> : (
        <Ledger aria-label={t('near.points')}>
          {pointIds.map((id) => <LedgerRow key={id} density="dense" titleAs="p" title={<span lang="en">{pointName(id)}</span>} why={<span lang={lang}>{t(legacyLabel ? 'near.point_nearest' : 'near.point_demo')}</span>} />)}
        </Ledger>
      )}
    </div>
  );
}
