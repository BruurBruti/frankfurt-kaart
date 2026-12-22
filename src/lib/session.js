import { DAYS, GROUP_ORDER, PLACES, groupsForPlace } from '../data/places';

export const SESSION_KEY = 'frankfurt-kaart-sessie-v2';
export const FILTERS = ['Alle', ...GROUP_ORDER.filter((group) => group !== 'alt')];

const EMPTY_SESSION = {
  filter: 'Alle',
  selectedId: null,
  view: null,
};

function isValidView(view) {
  if (!view || !Array.isArray(view.center) || view.center.length !== 2) return false;
  const [lng, lat] = view.center;
  return (
    Number.isFinite(lng) &&
    Number.isFinite(lat) &&
    lng >= -180 &&
    lng <= 180 &&
    lat >= -85 &&
    lat <= 85 &&
    Number.isFinite(view.zoom) &&
    view.zoom >= 10 &&
    view.zoom <= 18
  );
}

export function normalizeSession(candidate) {
  if (!candidate || typeof candidate !== 'object') return { ...EMPTY_SESSION };
  const filter = FILTERS.includes(candidate.filter) ? candidate.filter : 'Alle';
  const place = PLACES.find((item) => item.id === candidate.selectedId);
  const selectedId = place && (filter === 'Alle' || groupsForPlace(place).includes(filter)) ? place.id : null;
  const view = isValidView(candidate.view)
    ? {
        center: [candidate.view.center[0], candidate.view.center[1]],
        zoom: candidate.view.zoom,
      }
    : null;
  return { filter, selectedId, view };
}

export function loadSession(storage) {
  if (!storage) return { ...EMPTY_SESSION };
  try {
    const raw = storage.getItem(SESSION_KEY);
    return normalizeSession(raw ? JSON.parse(raw) : null);
  } catch {
    return { ...EMPTY_SESSION };
  }
}

export function saveSession(storage, candidate) {
  if (!storage) return false;
  try {
    storage.setItem(SESSION_KEY, JSON.stringify(normalizeSession(candidate)));
    return true;
  } catch {
    return false;
  }
}

export function toFeatureCollection(places) {
  return {
    type: 'FeatureCollection',
    features: places.map((place) => ({
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: place.coordinates,
      },
      properties: {
        id: place.id,
        day: place.day,
        name: place.name,
        color: DAYS[place.day].color,
      },
    })),
  };
}

export function boundsForPlaces(places) {
  if (!places.length) return null;
  const longitudes = places.map((place) => place.coordinates[0]);
  const latitudes = places.map((place) => place.coordinates[1]);
  return [
    [Math.min(...longitudes), Math.min(...latitudes)],
    [Math.max(...longitudes), Math.max(...latitudes)],
  ];
}

export function googlePlaceUrl(place) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.maps)}`;
}

export function walkingDirectionsUrl(place) {
  const [lng, lat] = place.coordinates;
  const destination = `${lat.toFixed(6)},${lng.toFixed(6)}`;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}&travelmode=walking`;
}
