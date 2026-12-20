import { useI18n } from '../../i18n';
import { Icon } from '../../icons';
import { Banner, DefList } from '../ds';
import { LEGACY } from '../districts/model';
import { dateText } from '../districts/text';
import { getEntry, hostOf } from './model';
import { CallActions, EntryTags } from './EntryRow';
import { rt, hasKey } from './text';

/** `#/directory/:id`: everything we know about one entry, with the source and the date it was checked. */
export function EntryDetail({ id }: { id: string }) {
  const { lang, other } = useI18n();
  const t = (k: string, v?: Record<string, string | number>) => rt(lang, k, v);
  const e = getEntry(id);
  if (!e) {
    return (
      <div className="sh-page dir-page" lang={lang}>
        <a className="sh-link" href="#/directory"><Icon name="arrow" size={22} style={{ transform: 'scaleX(-1)' }} />{t('back')}</a>
        <h1>{t('d.unknown_title')}</h1>
        <p>{t('d.unknown_body')}</p>
      </div>
    );
  }
  const name = lang === 'hi' ? e.nameHi : e.nameEn;
  const second = other === 'hi' ? e.nameHi : e.nameEn;
  const dual = e.category === 'emergency' || e.rank !== null;
  const where = e.districts.includes('all') ? t('d.all_delhi') : e.districts.map((s) => { const d = LEGACY.find((x) => x.id === s); return d ? (lang === 'hi' ? d.nameHi : d.label) : s; }).join(', ');
  return (
    <div className="sh-page dir-page" lang={lang}>
      <a className="sh-link dx-back" href="#/directory"><Icon name="arrow" size={22} style={{ transform: 'scaleX(-1)' }} />{t('back')}</a>
      <h1>{name}</h1>
      {dual && <p className="dir-name2" lang={other}>{second}</p>}
      <p className="dx-lead">{t(`sv.${e.id}`)}</p>
      <EntryTags e={e} />
      <CallActions e={e} big />
      {e.conflict && hasKey(`nt.${e.id}`) && <Banner tone="warn"><span lang={lang}>{t(`nt.${e.id}`)}</span></Banner>}
      {!e.conflict && hasKey(`nt.${e.id}`) && <Banner tone="info" word={false}><span lang={lang}>{t(`nt.${e.id}`)}</span></Banner>}
      {e.hidden && <Banner tone="warn"><span lang={lang}>{t(`hidden_why.${e.hidden}`)}</span></Banner>}
      <DefList items={[
        [t('d.category'), t(`cat.${e.category}`)],
        [t('d.hours'), t(e.hours)],
        [t('d.where'), where],
        [t('d.status'), t(`status_long.${e.status}`)],
        [t('d.checked'), dateText(lang, e.checkedOn)],
        [t('d.source'), <a key="s" className="sh-link dir-source" href={e.sourceUrl} target="_blank" rel="noreferrer" lang="en">{hostOf(e.sourceUrl)}<Icon name="arrow" size={18} /></a>],
      ]} />
      <p className="fine">{t('d.privacy')}</p>
    </div>
  );
}
