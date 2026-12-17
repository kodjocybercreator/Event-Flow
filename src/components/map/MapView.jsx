import { Suspense, lazy, useMemo } from "react";
import { knownPoint, usePlace } from "../../lib/geo";

/* Turns a point into a string so memoised pins only change when it moves. */
const keyOf = (point) => (point ? `${point.lat},${point.lng},${point.exact ? 1 : 0}` : "");
function fromKey(key) {
  if (!key) return null;
  const [lat, lng, exact] = key.split(",");
  return { lat: Number(lat), lng: Number(lng), exact: exact === "1" };
}

const LeafletMap = lazy(() => import("./LeafletMap"));

function Frame({ className, children }) {
  return (
    <div className={`relative isolate z-0 overflow-hidden rounded-2xl border border-line bg-surface ${className}`}>
      <Suspense fallback={<p className="p-4 text-sm text-mist">Loading map…</p>}>{children}</Suspense>
    </div>
  );
}

function directionsUrl(point, text) {
  const target = point ? `${point.lat},${point.lng}` : `${text}, Ghana`;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(target)}`;
}

/* One place: a venue, vendor or event location. */
export function PlaceMap({ location, pin, title, className = "h-56 sm:h-72" }) {
  const point = usePlace(location, pin);
  const key = keyOf(point);
  const points = useMemo(() => (key ? [{ ...fromKey(key), label: title }] : []), [key, title]);

  if (!location && !point) return null;

  return (
    <div>
      <Frame className={className}>
        {point ? (
          <LeafletMap points={points} zoom={point.exact ? 16 : 13} label={`Map showing ${title || location}`} />
        ) : (
          <p className="p-4 text-sm text-mist">Finding {location} on the map…</p>
        )}
      </Frame>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-fog">
        <span>{point?.exact ? "Exact pin set by the owner" : "Approximate area"}</span>
        <a href={directionsUrl(point, location)} target="_blank" rel="noreferrer" className="font-semibold text-gold-dim underline underline-offset-2">
          Get directions
        </a>
      </div>
    </div>
  );
}

/*
 * Many listings at once. Uses known places only, so a long list never
 * fires dozens of lookups; each listing's own page can look further.
 */
export function ListingsMap({ items, className = "h-72 sm:h-96" }) {
  const points = useMemo(
    () =>
      items
        .map((item) => {
          const point = knownPoint(item.location, item.pin);
          return point ? { ...point, label: item.name, href: item.href } : null;
        })
        .filter(Boolean),
    [items]
  );

  return (
    <div>
      <Frame className={className}>
        <LeafletMap points={points} label="Map of listings" />
      </Frame>
      <p className="mt-2 text-xs text-fog">
        {points.length} of {items.length} shown on the map. Tap a pin for the name.
      </p>
    </div>
  );
}

/* Owners tap the map to drop an exact pin. */
export function PinPicker({ location, pin, onChange }) {
  const guess = usePlace(location, pin);
  const key = keyOf(guess);
  const points = useMemo(() => {
    const point = fromKey(key);
    return point ? [{ ...point, label: point.exact ? "Your pin" : "Approximate area" }] : [];
  }, [key]);

  return (
    <div>
      <Frame className="h-56 sm:h-64">
        <LeafletMap points={points} zoom={guess?.exact ? 16 : 13} onPick={(lat, lng) => onChange({ lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) })} label="Tap to set your exact location" />
      </Frame>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-fog">
        <span>{pin ? "Pin saved. Tap again to move it." : "Optional: tap the map to drop an exact pin."}</span>
        {pin && (
          <button type="button" onClick={() => onChange(null)} className="font-semibold text-rose hover:underline">
            Remove pin
          </button>
        )}
      </div>
    </div>
  );
}
