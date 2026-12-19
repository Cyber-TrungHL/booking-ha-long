import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { MapContainer, Marker, TileLayer, Tooltip } from 'react-leaflet';
import type { GeoPoint } from '@/types/models';

const pin = L.divIcon({
  className: '',
  html: '<span style="display:grid;place-items:center;width:38px;height:38px;border-radius:999px 999px 999px 4px;transform:rotate(-45deg);background:#075E60;box-shadow:0 4px 14px rgba(17,45,56,.3);border:3px solid #fff"><span style="width:10px;height:10px;border-radius:99px;background:#C5A46D;transform:rotate(45deg)"></span></span>',
  iconSize: [38, 38],
  iconAnchor: [6, 36],
});

/** Bản đồ OpenStreetMap (tải lười). */
export default function MapView({ location, label }: { location: GeoPoint; label: string }) {
  return (
    <MapContainer center={[location.lat, location.lng]} zoom={location.approximate ? 13 : 15} scrollWheelZoom={false} className="size-full" attributionControl>
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <Marker position={[location.lat, location.lng]} icon={pin} keyboard={false}>
        <Tooltip direction="top" offset={[10, -34]} permanent>
          {label}
        </Tooltip>
      </Marker>
    </MapContainer>
  );
}

/** Bản đồ nhiều điểm, tự căn khung chứa toàn bộ điểm. */
export function MultiMapView({ points }: { points: { lat: number; lng: number; label: string }[] }) {
  const bounds = L.latLngBounds(points.map((p) => [p.lat, p.lng] as [number, number]));
  const single = points.length === 1;
  return (
    <MapContainer {...(single ? { center: [points[0].lat, points[0].lng] as [number, number], zoom: 14 } : { bounds, boundsOptions: { padding: [36, 36] as [number, number] } })} scrollWheelZoom={false} className="size-full" attributionControl>
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      {points.map((p) => (
        <Marker key={`${p.lat},${p.lng},${p.label}`} position={[p.lat, p.lng]} icon={pin} keyboard={false} title={p.label}>
          <Tooltip direction="top" offset={[10, -34]} permanent={single}>
            {p.label}
          </Tooltip>
        </Marker>
      ))}
    </MapContainer>
  );
}
