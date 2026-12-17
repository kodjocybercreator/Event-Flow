/*
 * Turning a typed location ("East Legon, Accra") into map coordinates.
 * Common places in Ghana are known locally so most lookups need no
 * network. Anything else is asked of OpenStreetMap's free Nominatim
 * service once and cached in the browser. Owners can also drop an exact
 * pin, which always wins.
 */
import { useEffect, useState } from "react";

export const GHANA_CENTER = { lat: 7.95, lng: -1.03, zoom: 6 };

const PLACES = [
  ["east legon", 5.6359, -0.1617],
  ["airport residential", 5.6052, -0.1771],
  ["cantonments", 5.5786, -0.1739],
  ["osu", 5.5566, -0.1824],
  ["labone", 5.5667, -0.1733],
  ["labadi", 5.5609, -0.1466],
  ["la ", 5.5609, -0.1466],
  ["teshie", 5.5853, -0.1047],
  ["spintex", 5.6328, -0.1095],
  ["adenta", 5.7071, -0.1667],
  ["madina", 5.6837, -0.1667],
  ["legon", 5.6508, -0.1870],
  ["achimota", 5.6153, -0.2276],
  ["dzorwulu", 5.6056, -0.2033],
  ["roman ridge", 5.5933, -0.1931],
  ["ridge", 5.5627, -0.1996],
  ["dansoman", 5.5444, -0.2694],
  ["kaneshie", 5.5640, -0.2373],
  ["lapaz", 5.6060, -0.2502],
  ["haatso", 5.6743, -0.2061],
  ["dome", 5.6553, -0.2366],
  ["weija", 5.5596, -0.3375],
  ["kasoa", 5.5340, -0.4168],
  ["tema", 5.6698, -0.0166],
  ["ashaiman", 5.6950, -0.0373],
  ["prampram", 5.7110, 0.1096],
  ["ada", 5.7833, 0.6333],
  ["aburi", 5.8487, -0.1747],
  ["accra", 5.6037, -0.1870],
  ["kumasi", 6.6885, -1.6244],
  ["takoradi", 4.8845, -1.7554],
  ["sekondi", 4.9340, -1.7137],
  ["cape coast", 5.1053, -1.2466],
  ["elmina", 5.0847, -1.3509],
  ["winneba", 5.3511, -0.6231],
  ["koforidua", 6.0941, -0.2591],
  ["akosombo", 6.2856, 0.0490],
  ["ho", 6.6008, 0.4713],
  ["hohoe", 7.1519, 0.4736],
  ["keta", 5.9180, 0.9878],
  ["sunyani", 7.3349, -2.3123],
  ["techiman", 7.5833, -1.9333],
  ["tamale", 9.4008, -0.8393],
  ["bolgatanga", 10.7856, -0.8514],
  ["wa", 10.0601, -2.5099],
  ["obuasi", 6.2023, -1.6646],
  ["nkawkaw", 6.5500, -0.7667],
];

const CACHE_KEY = "eventflowGeocache";

function cleanText(text) {
  return ` ${String(text || "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim()} `;
}

export function validPoint(lat, lng) {
  const a = Number(lat);
  const b = Number(lng);
  // Roughly Ghana and its neighbours; keeps junk out of the map.
  return Number.isFinite(a) && Number.isFinite(b) && a > 3 && a < 12 && b > -4 && b < 2.5 ? { lat: a, lng: b } : null;
}

/* Instant lookup with no network: a saved pin, a known place or the cache. */
export function knownPoint(text, pin) {
  const fixed = validPoint(pin?.lat, pin?.lng);
  if (fixed) return { ...fixed, exact: true };
  const haystack = cleanText(text);
  if (haystack.trim()) {
    for (const [name, lat, lng] of PLACES) {
      if (haystack.includes(` ${name.trim()} `)) return { lat, lng, exact: false };
    }
  }
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || "{}")[haystack.trim()];
    const point = validPoint(cached?.lat, cached?.lng);
    return point ? { ...point, exact: false } : null;
  } catch {
    return null;
  }
}

function knownMiss(key) {
  try {
    return Boolean(JSON.parse(localStorage.getItem(CACHE_KEY) || "{}")[key]?.miss);
  } catch {
    return false;
  }
}

let queue = Promise.resolve();

/* Asks OpenStreetMap, one request at a time as its usage policy asks. */
export function lookupPlace(text) {
  const key = cleanText(text).trim();
  if (key.length < 3) return Promise.resolve(null);
  const job = queue.then(async () => {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=gh&q=${encodeURIComponent(key)}`;
    const response = await fetch(url, { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`Map lookup failed (${response.status})`);
    const [first] = await response.json();
    const point = validPoint(first?.lat, first?.lon);
    try {
      const cache = JSON.parse(localStorage.getItem(CACHE_KEY) || "{}");
      cache[key] = point || { miss: true };
      localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
    } catch (error) {
      console.warn("Could not cache map lookup:", error);
    }
    await new Promise((resolve) => setTimeout(resolve, 1100));
    return point ? { ...point, exact: false } : null;
  });
  queue = job.catch(() => null);
  return job;
}

/* Coordinates for a location, known ones straight away. */
export function usePlace(text, pin) {
  const instant = knownPoint(text, pin);
  const [looked, setLooked] = useState({ key: "", point: null });
  const key = cleanText(text).trim();

  useEffect(() => {
    if (instant || key.length < 3 || knownMiss(key)) return undefined;
    let cancelled = false;
    lookupPlace(key)
      .then((point) => {
        if (!cancelled) setLooked({ key, point });
      })
      .catch((error) => console.warn("Map lookup failed:", error));
    return () => {
      cancelled = true;
    };
  }, [key, instant]);

  return instant || (looked.key === key ? looked.point : null);
}
