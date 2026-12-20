import { DirectoryList } from '../components/directory/DirectoryList';
import { EntryDetail } from '../components/directory/EntryDetail';
import '../components/directory/directory.css';
import '../components/districts/districts.css';

/** `#/directory` and `#/directory/:id`. */
export default function Directory({ rest = [] }: { rest?: string[] }) {
  const id = decodeURIComponent(rest[0] ?? '');
  return id ? <EntryDetail id={id} /> : <DirectoryList />;
}
