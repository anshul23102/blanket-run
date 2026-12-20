import { useState } from 'react';
import { POINTS } from '../data';
import { useI18n } from '../i18n';
import { isDemo } from '../api';
import { Icon } from '../icons';
import { PointView } from '../components/stock/PointView';
import { StockView } from '../components/stock/StockView';
import { St, sk } from '../components/stock/text';
import { useRole } from '../components/shell/RoleGate';
import { st } from '../components/shell/text';
import { pointOf } from '../data';
import '../stock.css';

const MY_POINT = 'br-my-point';

/**
 * #/stock and #/stock/:pointId. Coordinators: nights of cover and every collection point as a table.
 * A collection point lands on its own point (the stock page is its home) with the Log stock form.
 */
export default function Stock({ rest = [] }: { rest?: string[] }) {
  const { lang } = useI18n();
  const [role] = useRole();
  const isPoint = role === 'point';
  const canRead = !isPoint;
  const pointId = rest[0] ? decodeURIComponent(rest[0]) : null;
  const [mine, setMine] = useState(() => { try { const v = localStorage.getItem(MY_POINT); return v && pointOf(v) ? v : POINTS[0]!.id; } catch { return POINTS[0]!.id; } });
  const pick = (id: string) => { setMine(id); try { localStorage.setItem(MY_POINT, id); } catch { /* private mode */ } };
  const showPoint = pointId ?? (isPoint ? mine : null);
  return (
    <div className="sh-page sk-page">
      <h1>{st(lang, 'nav.stock')}</h1>
      <p className="sk-sub" lang={lang}>{sk(lang, 'sk.sub')}</p>
      {isDemo() && <p className="sk-demo"><Icon name="info" size={18} /><St k="sk.sim" /></p>}
      {showPoint ? <PointView pointId={showPoint} canRead={canRead} switcher={isPoint && !pointId} onPick={pick} /> : <StockView canRead={canRead} />}
    </div>
  );
}
