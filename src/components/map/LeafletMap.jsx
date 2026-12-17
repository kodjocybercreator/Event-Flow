import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { GHANA_CENTER } from "../../lib/geo";

/*
 * OpenStreetMap tiles drawn with Leaflet: free, no key. Loaded lazily
 * through MapView so pages without a map never download it.
 *
 * points: [{ lat, lng, label, href }]; onPick(lat, lng) makes it a picker.
 */

const pinIcon = L.divIcon({
  className: "",
  html: '<span style="display:block;width:22px;height:22px;border-radius:50% 50% 50% 0;background:#ff7a30;border:3px solid #fff;box-shadow:0 2px 6px rgba(20,43,74,.45);transform:rotate(-45deg)"></span>',
  iconSize: [22, 22],
  iconAnchor: [11, 22],
  popupAnchor: [0, -20],
});

function escapeHtml(text) {
  return String(text ?? "").replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

export default function LeafletMap({ points = [], onPick, zoom = 14, label = "Map" }) {
  const boxRef = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);
  const pickRef = useRef(onPick);

  useEffect(() => {
    pickRef.current = onPick;
  }, [onPick]);

  useEffect(() => {
    const map = L.map(boxRef.current, {
      center: [GHANA_CENTER.lat, GHANA_CENTER.lng],
      zoom: GHANA_CENTER.zoom,
      scrollWheelZoom: false,
    });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    map.on("click", (event) => pickRef.current?.(event.latlng.lat, event.latlng.lng));
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    const valid = points.filter((point) => Number.isFinite(point?.lat) && Number.isFinite(point?.lng));
    valid.forEach((point) => {
      const marker = L.marker([point.lat, point.lng], { icon: pinIcon, keyboard: false }).addTo(layer);
      if (point.label) {
        const text = escapeHtml(point.label);
        marker.bindPopup(point.href ? `<a href="${escapeHtml(point.href)}" style="font-weight:600;color:#142b4a">${text}</a>` : text);
      }
    });
    if (valid.length === 1) map.setView([valid[0].lat, valid[0].lng], zoom);
    else if (valid.length > 1) map.fitBounds(L.latLngBounds(valid.map((p) => [p.lat, p.lng])), { padding: [30, 30], maxZoom: 13 });
  }, [points, zoom]);

  return <div ref={boxRef} role="region" aria-label={label} className="h-full w-full" />;
}
