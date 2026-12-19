import { useEffect, useState } from 'react';
import { api, getMock, isDemo } from '../api';
import { POINTS, pointName } from '../data';
import { Bi, useI18n } from '../i18n';
import { ItemIcon } from '../icons';
import { ITEM_ORDER, type Counts } from '../types';
import { Cell, NetStrip, Stepper, Toast, TopBar, useTheme, useToast } from '../ui';

export default function Point() {
  const { t } = useI18n();
  const [theme, toggleTheme] = useTheme('point', 'day');
  const [pointId, setPointId] = useState(() => localStorage.getItem('br-my-point') ?? 'P1');
  const [counts, setCounts] = useState<Counts>({});
  const [toast, showToast, closeToast] = useToast();

  useEffect(() => {
    localStorage.setItem('br-my-point', pointId);
    // The stock route is write-only for points; in the demo we can show the current figures.
    if (isDemo()) setCounts({ ...(getMock().peek().stock.find((s) => s.pointId === pointId)?.available ?? {}) });
    else setCounts({});
  }, [pointId]);

  const total = ITEM_ORDER.reduce((s, k) => s + (counts[k] ?? 0), 0);

  async function save() {
    const res = await api.putStock(pointId, counts);
    showToast({ k: res.status === 'queued' ? 'need.sent_offline' : res.status === 'sent' ? 'net.synced' : 'err.generic', tone: res.status === 'rejected' ? 'stop' : 'ok' });
  }

  return (
    <div className="screen phone point">
      <TopBar titleKey="role.point" theme={theme} onTheme={toggleTheme} />
      <NetStrip />
      <label className="picker">
        <span className="picker-label"><Bi k="point.choose" /></span>
        <select value={pointId} onChange={(e) => setPointId(e.target.value)}>
          {POINTS.map((p) => <option key={p.id} value={p.id}>{pointName(p.id)} ({t('demo.tag')})</option>)}
        </select>
      </label>
      <form className="need-form" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <h2 className="form-title"><Bi k="point.title" /></h2>
        <div className="steppers">
          {ITEM_ORDER.map((item) => (
            <Stepper key={item} labelKey={`item.${item}`} icon={<ItemIcon item={item} size={44} />} value={counts[item] ?? 0} chips={[10, 50]} max={5000} onChange={(n) => setCounts((c) => ({ ...c, [item]: n }))} />
          ))}
        </div>
        <div className="actionbar actionbar-sticky">
          <button type="submit" className="btn btn-primary btn-block btn-xl"><Bi k="point.save" /><Cell size="sm">{total}</Cell></button>
        </div>
      </form>
      <Toast msg={toast} onClose={closeToast} />
    </div>
  );
}
