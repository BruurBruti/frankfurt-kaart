import { describe, expect, it } from 'vitest';
import { PLACES } from './places';

function distanceMeters(a, b) {
  const radius = 6371000;
  const toRadians = (value) => value * Math.PI / 180;
  const dLat = toRadians(b[1] - a[1]);
  const dLng = toRadians(b[0] - a[0]);
  const lat1 = toRadians(a[1]);
  const lat2 = toRadians(b[1]);
  const value = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * radius * Math.asin(Math.sqrt(value));
}

describe('Frankfurt-plekken', () => {
  it('bevat alle 15 unieke plekken met de oorspronkelijke dagverdeling', () => {
    expect(PLACES).toHaveLength(15);
    expect(new Set(PLACES.map((place) => place.id)).size).toBe(15);
    expect(PLACES.filter((place) => place.day === 'alt')).toHaveLength(1);
    expect(PLACES.filter((place) => place.day === 'ma')).toHaveLength(5);
    expect(PLACES.filter((place) => place.day === 'di')).toHaveLength(5);
    expect(PLACES.filter((place) => place.day === 'wo')).toHaveLength(4);
  });

  it('heeft geldige coördinaten binnen Frankfurt voor elke plek', () => {
    for (const place of PLACES) {
      const [lng, lat] = place.coordinates;
      expect(Number.isFinite(lng), place.id).toBe(true);
      expect(Number.isFinite(lat), place.id).toBe(true);
      expect(lng, place.id).toBeGreaterThan(8.60);
      expect(lng, place.id).toBeLessThan(8.75);
      expect(lat, place.id).toBeGreaterThan(50.08);
      expect(lat, place.id).toBeLessThan(50.16);
      expect(place.maps, place.id).toBeTruthy();
      expect(place.short, place.id).toBeTruthy();
      expect(place.coordinateSource, place.id).toBeTruthy();
    }
  });

  it('bevat de zeven plekken die eerder buiten de afbeelding vielen', () => {
    const ids = new Set(PLACES.map((place) => place.id));
    for (const id of ['hp', 'bornheim', 'ostend', 'kuli', 'ifs', 'adorno', 'bocken']) {
      expect(ids.has(id), id).toBe(true);
    }
  });

  it('plaatst IfS en Adorno-Ampel dicht bij elkaar voor clustering', () => {
    const ifs = PLACES.find((place) => place.id === 'ifs');
    const adorno = PLACES.find((place) => place.id === 'adorno');
    expect(distanceMeters(ifs.coordinates, adorno.coordinates)).toBeLessThan(100);
  });

  it('gebruikt de actuele Brühmarkt-vestiging in Bockenheim', () => {
    const place = PLACES.find((item) => item.id === 'bocken');
    expect(place.name).toContain('Brühmarkt');
    expect(place.maps).toContain('Leipziger Straße 1');
    expect(place.note).toContain('vervangt');
  });
});
