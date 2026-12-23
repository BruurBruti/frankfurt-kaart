const OVERPASS_ENDPOINT = 'https://overpass-api.de/api/interpreter';
const SEARCH_CONFIG = {
  food: { radii: [1500, 5000], limit: 5 },
  burger: { radii: [3000, 15000], limit: 1 },
};

function validCoordinates(coordinates) {
  return (
    Array.isArray(coordinates) &&
    coordinates.length === 2 &&
    Number.isFinite(coordinates[0]) &&
    Number.isFinite(coordinates[1]) &&
    Math.abs(coordinates[0]) <= 180 &&
    Math.abs(coordinates[1]) <= 90
  );
}

export function distanceMeters(origin, coordinates) {
  const [originLng, originLat] = origin;
  const [lng, lat] = coordinates;
  const toRadians = (value) => (value * Math.PI) / 180;
  const deltaLat = toRadians(lat - originLat);
  const deltaLng = toRadians(lng - originLng);
  const originLatRadians = toRadians(originLat);
  const latRadians = toRadians(lat);
  const haversine = (
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(originLatRadians) * Math.cos(latRadians) * Math.sin(deltaLng / 2) ** 2
  );
  return 6371008.8 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

export function formatDistance(meters) {
  if (!Number.isFinite(meters)) return '';
  if (meters < 1000) return `${Math.max(10, Math.round(meters / 10) * 10)} m`;
  return `${(meters / 1000).toFixed(1).replace('.', ',')} km`;
}

export function googleNearbyUrl(origin, query) {
  const [lng, lat] = origin;
  return `https://www.google.com/maps/search/${encodeURIComponent(query)}/@${lat},${lng},15z`;
}

function elementCoordinates(element) {
  if (validCoordinates([element.lon, element.lat])) return [element.lon, element.lat];
  if (validCoordinates([element.center?.lon, element.center?.lat])) {
    return [element.center.lon, element.center.lat];
  }
  return null;
}

function hasVegetarianOption(tags) {
  return (
    /^(yes|only)$/.test(tags['diet:vegetarian'] || '') ||
    /^(yes|only)$/.test(tags['diet:vegan'] || '') ||
    /^(yes|only)$/.test(tags.vegetarian || '') ||
    /^(yes|only)$/.test(tags.vegan || '') ||
    /(^|;)(vegetarian|vegan)(;|$)/.test(tags.cuisine || '')
  );
}

function isExplicitlyExpensive(tags) {
  const values = [
    tags.price_range,
    tags['price:range'],
    tags.price,
    tags['price:symbol'],
  ].filter(Boolean).map((value) => value.toLowerCase().replaceAll(' ', ''));
  return values.some((value) => (
    ['expensive', 'luxury', 'high', 'veryhigh', '$$$', '$$$$', '€€€', '€€€€'].includes(value)
  ));
}

export function priceDescription(tags) {
  const range = (tags.price_range || tags['price:range'] || tags.price || '').toLowerCase();
  const symbol = (tags['price:symbol'] || '').replaceAll(' ', '');
  if (['cheap', 'budget', 'inexpensive', 'low'].includes(range) || ['$', '€', '£'].includes(symbol)) {
    return 'Voordelig volgens OSM';
  }
  if (['moderate', 'medium', 'average'].includes(range) || ['$$', '€€', '££'].includes(symbol)) {
    return 'Redelijk betaalbaar volgens OSM';
  }
  return 'Prijs onbekend — check het menu';
}

function dietDescription(tags) {
  const veganOnly = tags['diet:vegan'] === 'only' || tags.vegan === 'only';
  const vegetarianOnly = tags['diet:vegetarian'] === 'only' || tags.vegetarian === 'only';
  const vegan = tags['diet:vegan'] === 'yes' || tags.vegan === 'yes' || /(^|;)vegan(;|$)/.test(tags.cuisine || '');
  if (veganOnly) return 'Veganistisch volgens OSM';
  if (vegetarianOnly) return 'Volledig vegetarisch volgens OSM';
  if (vegan) return 'Vegetarische en veganistische opties volgens OSM';
  return 'Vegetarische opties volgens OSM';
}

function addressDescription(tags) {
  if (tags['addr:full']) return tags['addr:full'];
  const street = [tags['addr:street'], tags['addr:housenumber']].filter(Boolean).join(' ');
  return [street, tags['addr:city']].filter(Boolean).join(', ');
}

function websiteUrl(tags) {
  const value = tags.website || tags['contact:website'];
  if (!value) return null;
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

export function normalizeNearbyElement(element, origin, kind) {
  const tags = element.tags || {};
  const coordinates = elementCoordinates(element);
  const name = tags.name || (kind === 'burger' ? tags.brand : null);
  if (!name || !coordinates || !validCoordinates(origin)) return null;
  if (kind === 'food' && (!hasVegetarianOption(tags) || isExplicitlyExpensive(tags))) return null;
  const address = addressDescription(tags);
  return {
    id: `${element.type}/${element.id}`,
    kind,
    name,
    coordinates,
    distance: distanceMeters(origin, coordinates),
    address,
    cuisine: (tags.cuisine || '').replaceAll(';', ', '),
    diet: hasVegetarianOption(tags) ? dietDescription(tags) : '',
    price: kind === 'food' ? priceDescription(tags) : '',
    url: websiteUrl(tags),
    maps: [name, address].filter(Boolean).join(', '),
    osmUrl: `https://www.openstreetmap.org/${element.type}/${element.id}`,
  };
}

function foodQuery(origin, radius) {
  const [lng, lat] = origin;
  const around = `(around:${radius},${lat},${lng})`;
  const amenity = '["amenity"~"^(restaurant|cafe|ice_cream|pub|biergarten)$"]';
  const selectors = [
    '["diet:vegetarian"~"^(yes|only)$"]',
    '["diet:vegan"~"^(yes|only)$"]',
    '["vegetarian"~"^(yes|only)$"]',
    '["vegan"~"^(yes|only)$"]',
    '["cuisine"~"(^|;)(vegetarian|vegan)(;|$)"]',
  ];
  const statements = selectors.map((selector) => `nwr${around}${amenity}${selector};`).join('');
  return `[out:json][timeout:25];(${statements});out tags center;`;
}

function burgerQuery(origin, radius) {
  const [lng, lat] = origin;
  const around = `(around:${radius},${lat},${lng})`;
  return `[out:json][timeout:25];(nwr${around}["amenity"="fast_food"]["name"~"Burger King",i];nwr${around}["amenity"="fast_food"]["brand"~"Burger King",i];);out tags center;`;
}

async function requestOverpass(query, fetchImpl) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetchImpl(OVERPASS_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      body: new URLSearchParams({ data: query }).toString(),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Overpass HTTP ${response.status}`);
    const payload = await response.json();
    if (!Array.isArray(payload.elements)) throw new Error('Overpass returned no elements');
    return payload.elements;
  } catch {
    throw new Error('De nabijheidszoekdienst is even niet bereikbaar. Probeer het zo opnieuw of gebruik Google Maps.');
  } finally {
    clearTimeout(timeout);
  }
}

export async function findNearbyPlaces(origin, kind, fetchImpl = globalThis.fetch) {
  const config = SEARCH_CONFIG[kind];
  if (!config) throw new Error('Onbekend type nabijheidszoekopdracht.');
  if (!validCoordinates(origin)) throw new Error('Een geldige locatie is nodig.');
  if (typeof fetchImpl !== 'function') throw new Error('Zoeken is niet beschikbaar in deze browser.');
  const queryFor = kind === 'food' ? foodQuery : burgerQuery;
  let best = [];
  for (const [index, radius] of config.radii.entries()) {
    let elements;
    try {
      elements = await requestOverpass(queryFor(origin, radius), fetchImpl);
    } catch (error) {
      if (best.length > 0) return best.slice(0, config.limit);
      throw error;
    }
    const places = elements
      .map((element) => normalizeNearbyElement(element, origin, kind))
      .filter(Boolean);
    const unique = new Map([...best, ...places].map((place) => [place.id, place]));
    best = [...unique.values()].sort((a, b) => a.distance - b.distance || a.name.localeCompare(b.name));
    if (best.length >= config.limit || index === config.radii.length - 1) {
      return best.slice(0, config.limit);
    }
  }
  return best.slice(0, config.limit);
}
