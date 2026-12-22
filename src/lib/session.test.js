import { describe, expect, it } from 'vitest';
import { PLACES } from '../data/places';
import {
  SESSION_KEY,
  boundsForPlaces,
  googlePlaceUrl,
  loadSession,
  normalizeSession,
  saveSession,
  toFeatureCollection,
  walkingDirectionsUrl,
} from './session';

function memoryStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

describe('sessieherstel', () => {
  it('valt terug op een veilige standaard bij ongeldige opslag', () => {
    const storage = memoryStorage();
    storage.setItem(SESSION_KEY, '{kapot');
    expect(loadSession(storage)).toEqual({ filter: 'Alle', selectedId: null, view: null });
  });

  it('herstelt filter, selectie en kaartweergave', () => {
    const storage = memoryStorage();
    storage.setItem(SESSION_KEY, JSON.stringify({
      filter: 'di',
      selectedId: 'roemer',
      view: { center: [8.68, 50.11], zoom: 14.2 },
    }));
    expect(loadSession(storage)).toEqual({
      filter: 'di',
      selectedId: 'roemer',
      view: { center: [8.68, 50.11], zoom: 14.2 },
    });
  });

  it('verwijdert een selectie die niet bij het filter past', () => {
    expect(normalizeSession({ filter: 'ma', selectedId: 'roemer', view: null })).toEqual({
      filter: 'ma',
      selectedId: null,
      view: null,
    });
  });

  it('behoudt een gedeelde IfS-selectie in zowel woensdag als de wandeling', () => {
    expect(normalizeSession({ filter: 'schule', selectedId: 'ifs', view: null }).selectedId).toBe('ifs');
    expect(normalizeSession({ filter: 'wo', selectedId: 'ifs', view: null }).selectedId).toBe('ifs');
    expect(normalizeSession({ filter: 'ma', selectedId: 'ifs', view: null }).selectedId).toBeNull();
  });

  it('weigert ongeldige coördinaten en zoomniveaus', () => {
    expect(normalizeSession({
      filter: 'Alle',
      selectedId: null,
      view: { center: [500, 100], zoom: 30 },
    }).view).toBeNull();
  });

  it('slaat een sessie op en leest die terug', () => {
    const storage = memoryStorage();
    const candidate = {
      filter: 'wo',
      selectedId: 'adorno',
      view: { center: [8.65, 50.118], zoom: 16 },
    };
    expect(saveSession(storage, candidate)).toBe(true);
    expect(loadSession(storage)).toEqual(candidate);
  });

  it('blokkeert een opslagfout niet', () => {
    const storage = {
      getItem: () => null,
      setItem: () => { throw new Error('vol'); },
    };
    expect(saveSession(storage, { filter: 'Alle' })).toBe(false);
    expect(loadSession(storage)).toEqual({ filter: 'Alle', selectedId: null, view: null });
  });
});

describe('kaartdata en links', () => {
  it('maakt één GeoJSON-punt per plek met dagkleur', () => {
    const collection = toFeatureCollection(PLACES);
    expect(collection.features).toHaveLength(19);
    expect(collection.features[0].geometry.type).toBe('Point');
    expect(collection.features[0].properties.color).toBe('#64748b');
  });

  it('omvat alle plekken in de bounds', () => {
    const bounds = boundsForPlaces(PLACES);
    for (const place of PLACES) {
      const [lng, lat] = place.coordinates;
      expect(lng).toBeGreaterThanOrEqual(bounds[0][0]);
      expect(lng).toBeLessThanOrEqual(bounds[1][0]);
      expect(lat).toBeGreaterThanOrEqual(bounds[0][1]);
      expect(lat).toBeLessThanOrEqual(bounds[1][1]);
    }
  });

  it('bouwt een Google Maps-pleklink en een wandelroute met lat,lng', () => {
    const place = PLACES.find((item) => item.id === 'roemer');
    expect(googlePlaceUrl(place)).toContain('https://www.google.com/maps/search/?api=1&query=');
    expect(walkingDirectionsUrl(place)).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=50.110420%2C8.682144&travelmode=walking',
    );
  });
});
