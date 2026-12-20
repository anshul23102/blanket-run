import { useMemo } from 'react';
import { useI18n } from '../../i18n';
import { Icon } from '../../icons';
import { Banner, SectionHeader, StatusTag } from '../ds';
import { SHELTERS } from '../../data';
import { D13_PREFIX, districtStatus, getGround, getLegacy, groundFor, sheltersOfGround, sheltersOfLegacy, summarise } from './model';
import { GroundReality, PlacesNearby } from './Ground';
import { ShelterBrowser } from './ShelterBrowser';
import { SummaryBlock } from './Summary';
import { dt } from './text';

/** `#/districts/:id`. A DUSIB label (`north-east`) or a derived 13-district (`d13-old-delhi`). */
export function DistrictDetail({ id }: { id: string }) {
  const { lang } = useI18n();
  const t = (k: string, v?: Record<string, string | number>) => dt(lang, k, v);
  const isGround = id.startsWith(D13_PREFIX);
  const legacy = isGround ? undefined : getLegacy(id);
  const ground = isGround ? getGround(id.slice(D13_PREFIX.length)) : undefined;
  const list = useMemo(() => (legacy ? sheltersOfLegacy(legacy.id, SHELTERS) : ground ? sheltersOfGround(ground.id, SHELTERS) : []), [legacy, ground]);
  const sum = useMemo(() => summarise(list), [list]);
  if (!legacy && !ground) {
    return (
      <div className="sh-page dx-page" lang={lang}>
        <a className="sh-link" href="#/districts"><Icon name="arrow" size={22} />{t('back.districts')}</a>
        <h1>{t('d.unknown_title')}</h1>
        <p>{t('d.unknown_body')}</p>
      </div>
    );
  }
  const status = districtStatus(sum);
  const grounds = ground ? [ground] : groundFor(legacy!.id);
  const name = legacy ? (lang === 'hi' ? legacy.nameHi : legacy.label) : (lang === 'hi' ? ground!.nameHi : ground!.nameEn);
  return (
    <div className="sh-page dx-page" lang={lang}>
      <a className="sh-link dx-back" href="#/districts"><Icon name="arrow" size={22} style={{ transform: 'scaleX(-1)' }} />{t('back.districts')}</a>
      <h1>{name}</h1>
      <p className="dx-lead">
        <StatusTag tone={status.tone}>{t(`status.${status.key}`)}</StatusTag>{' '}
        {legacy ? t('dd.dusib_label') : t('dd.derived_label')}
      </p>
      {ground && <Banner tone="info"><span lang={lang}>{t('dd.derived_note', { n: sum.total })}</span></Banner>}
      {legacy && legacy.id === 'unknown' && <Banner tone="warn"><span lang={lang}>{t('dd.unknown_note')}</span></Banner>}
      {legacy && legacy.id === 'shahdara' && <Banner tone="info"><span lang={lang}>{t('dd.shahdara_note')}</span></Banner>}
      <SummaryBlock sum={sum} id={id} />

      <SectionHeader title={t('dd.ground_h')} />
      {legacy && grounds.length > 0 && <p className="fine">{t('dd.ground_via', { list: grounds.map((g) => (lang === 'hi' ? g.nameHi : g.nameEn)).join(', ') })}</p>}
      <GroundReality grounds={grounds} />

      <SectionHeader title={t('dd.near_h')} />
      <PlacesNearby grounds={grounds} legacyLabel={legacy?.label} />

      <SectionHeader title={t('dd.shelters_h')} count={list.length} />
      <ShelterBrowser list={list} withDistrict={false} id={`d-${id}`} />
    </div>
  );
}
