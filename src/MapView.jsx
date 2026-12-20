import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { money } from './shared';

export default function MapView({ rows, open, mode }) {
  const el = useRef(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    const map = L.map(el.current, { scrollWheelZoom: false });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    })
      .on('tileerror', () => setError(true))
      .addTo(map);
    const points = [];
    for (const d of rows) {
      const h = d.home;
      if (!Number.isFinite(h.lat) || !Number.isFinite(h.lng)) continue;
      const pos = [h.lat, h.lng];
      points.push(pos);
      const marker = L.marker(pos, {
        title: h.street,
        alt: h.street,
        icon: L.divIcon({ className: 'pin', html: money(h.price), iconSize: [84, 30] }),
      });
      const label = document.createElement('span');
      label.textContent = h.street;
      marker
        .bindTooltip(label)
        .on('click', () => open(d, mode))
        .addTo(map);
    }
    if (points.length) map.fitBounds(points, { padding: [60, 55], maxZoom: 15 });
    else {
      map.setView([39.29, -76.62], 10);
      setError(true);
    }
    return () => map.remove();
  }, [rows, mode, open]);
  return (
    <section className="map-wrap panel">
      {error && <p>Some map data is unavailable. Select a listing below.</p>}
      <div className="map" ref={el} aria-label="Property map" />
      {rows.map((d) => (
        <button className="map-row" key={d.home.id} onClick={() => open(d, mode)}>
          {d.home.street}
          <strong>{money(d.home.price)}</strong>
        </button>
      ))}
    </section>
  );
}
