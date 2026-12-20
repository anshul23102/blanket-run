import { DistrictDetail } from '../components/districts/DistrictDetail';
import { DistrictList } from '../components/districts/DistrictList';
import '../components/districts/districts.css';

/** `#/districts` (DUSIB districts, 13-district view) and `#/districts/:id`. */
export default function Districts({ rest = [] }: { rest?: string[] }) {
  const id = decodeURIComponent(rest[0] ?? '');
  return id ? <DistrictDetail id={id} /> : <DistrictList />;
}
