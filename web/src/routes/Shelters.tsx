import { useI18n } from '../i18n';
import { SHELTERS } from '../data';
import { ShelterBrowser } from '../components/districts/ShelterBrowser';
import { ShelterDetail } from '../components/districts/ShelterDetail';
import { summarise } from '../components/districts/model';
import { SummaryBlock } from '../components/districts/Summary';
import { dt } from '../components/districts/text';
import '../components/districts/districts.css';

/** `#/shelters` (all shelters, searchable) and `#/shelters/:id` (one shelter). */
export default function Shelters({ rest = [] }: { rest?: string[] }) {
  const { lang } = useI18n();
  const id = decodeURIComponent(rest[0] ?? '');
  if (id) return <ShelterDetail id={id} />;
  return (
    <div className="sh-page dx-page" lang={lang}>
      <h1>{dt(lang, 's.title')}</h1>
      <p className="dx-lead">{dt(lang, 's.lead', { n: SHELTERS.length })}</p>
      <SummaryBlock sum={summarise(SHELTERS)} id="all" />
      <ShelterBrowser list={SHELTERS} id="all" />
      <p className="dx-links"><a className="sh-link" href="#/districts">{dt(lang, 's.to_districts')}</a></p>
    </div>
  );
}
