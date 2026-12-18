/**
 * Coordinator map, lazy-loaded so Leaflet never touches the phone routes.
 * Shelters are coloured by unmet need and also sized and labelled, so the
 * reading never depends on colour alone. Shelters with no known location are
 * listed under the map instead of being placed.
 */
import 'leaflet/dist/leaflet.css';
import { CircleMarker, MapContainer, TileLayer, Tooltip } from 'react-leaflet';
import { CLUSTERS, POINTS, SHELTERS, pointName } from '../data';
import { Bi, useI18n } from '../i18n';
import { ITEM_ORDER, type BoardView } from '../types';

const NEED_HIGH = '#FF5A4E';
const NEED_LOW = '#FFB23F';
const NEED_NONE = '#7C8AA0';
const POINT = '#4FA3FF';

export default function BoardMap({ data }: { data: BoardView }) {
  const { t, lang } = useI18n();
  const unmetBySpot = new Map<string, number>();
  for (const n of data.needs) {
    if (n.status !== 'open') continue;
    const u = ITEM_ORDER.reduce((s, k) => s + Math.max(0, n.remaining[k] ?? 0), 0);
    unmetBySpot.set(n.shelterId, (unmetBySpot.get(n.shelterId) ?? 0) + u);
  }
  const unknown = SHELTERS.filter((s) => !s.locationKnown);
  const colour = (u: number) => (u >= 30 ? NEED_HIGH : u > 0 ? NEED_LOW : NEED_NONE);
  const radius = (u: number) => (u <= 0 ? 4 : Math.min(16, 7 + u / 8));

  return (
    <div className="map-wrap">
      <MapContainer center={[28.625, 77.215]} zoom={11} scrollWheelZoom={false} className="map" attributionControl>
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          maxZoom={18}
        />
        {SHELTERS.filter((s) => s.locationKnown && s.lat !== null && s.lon !== null).map((s) => {
          const u = unmetBySpot.get(s.id) ?? 0;
          return (
            <CircleMarker key={s.id} center={[s.lat!, s.lon!]} radius={radius(u)} pathOptions={{ color: '#0E1626', weight: 1, fillColor: colour(u), fillOpacity: u > 0 ? 0.95 : 0.55 }}>
              <Tooltip>{s.name}{u > 0 ? ` · ${u} ${t('board.unmet')}` : ''}</Tooltip>
            </CircleMarker>
          );
        })}
        {CLUSTERS.map((c) => {
          const u = unmetBySpot.get(c.id) ?? 0;
          return (
            <CircleMarker key={c.id} center={[c.lat, c.lon]} radius={radius(u) + 2} pathOptions={{ color: colour(u), weight: 3, dashArray: '4 3', fillColor: colour(u), fillOpacity: 0.35 }}>
              <Tooltip>{lang === 'hi' ? c.nameHi : c.name} ≈ {c.approxPeople} · {t('demo.cluster')}{u > 0 ? ` · ${u} ${t('board.unmet')}` : ''}</Tooltip>
            </CircleMarker>
          );
        })}
        {POINTS.map((p) => (
          <CircleMarker key={p.id} center={[p.lat, p.lon]} radius={7} pathOptions={{ color: '#fff', weight: 2, fillColor: POINT, fillOpacity: 1 }}>
            <Tooltip>{pointName(p.id)} (demo)</Tooltip>
          </CircleMarker>
        ))}
      </MapContainer>
      <ul className="legend">
        <li><i style={{ background: NEED_HIGH, width: 16, height: 16 }} /> <Bi k="board.legend_high" inline /> (30+)</li>
        <li><i style={{ background: NEED_LOW, width: 12, height: 12 }} /> <Bi k="board.legend_low" inline /></li>
        <li><i style={{ background: NEED_NONE, width: 8, height: 8 }} /> <Bi k="board.legend_none" inline /></li>
        <li><i className="legend-dash" /> <Bi k="demo.cluster" inline /></li>
        <li><i style={{ background: POINT, width: 12, height: 12, outline: '2px solid #fff' }} /> <Bi k="role.point" inline /></li>
      </ul>
      <details className="unknown">
        <summary>
          <span className="tag tag-stop">{t('board.location_unknown')}</span> <span>{unknown.length}</span>
        </summary>
        <ul>
          {unknown.map((s) => <li key={s.id}>{s.name} · {s.district}</li>)}
        </ul>
      </details>
    </div>
  );
}
