import { describe, expect, it } from 'vitest';
import { PLACES, groupsForPlace } from './places';

const ORIGINAL_IDS = [
  'hbf', 'hp', 'bornheim', 'ostend', 'hunky', 'jambo', 'roemer', 'judengasse',
  'goethe', 'holycross', 'kuli', 'ifs', 'adorno', 'bocken', 'sachsen',
];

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
  it('behoudt alle 15 oorspronkelijke plekken en voegt vier unieke pins toe', () => {
    expect(PLACES).toHaveLength(19);
    expect(new Set(PLACES.map((place) => place.id)).size).toBe(19);
    const ids = new Set(PLACES.map((place) => place.id));
    for (const id of ORIGINAL_IDS) expect(ids.has(id), id).toBe(true);
    expect(PLACES.filter((place) => place.day === 'alt')).toHaveLength(1);
    expect(PLACES.filter((place) => place.day === 'ma')).toHaveLength(5);
    expect(PLACES.filter((place) => place.day === 'di')).toHaveLength(5);
    expect(PLACES.filter((place) => place.day === 'wo')).toHaveLength(4);
    expect(PLACES.filter((place) => place.day === 'schule')).toHaveLength(4);
  });

  it('heeft exact vijf stops in de Frankfurter Schule Wandeling zonder dubbele IfS-pin', () => {
    const walk = PLACES.filter((place) => groupsForPlace(place).includes('schule'));
    expect(walk.map((place) => place.id)).toEqual([
      'ifs',
      'igfarben',
      'adorno_kettenhofweg',
      'karl_marx_buchhandlung',
      'buecherwarte',
    ]);
    expect(walk).toHaveLength(5);
    expect(walk.reduce((total, place) => total + place.timeMinutes, 0)).toBe(100);
    expect(PLACES.filter((place) => place.id === 'ifs')).toHaveLength(1);
    expect(groupsForPlace(PLACES.find((place) => place.id === 'ifs'))).toEqual(['wo', 'schule']);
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

  it('heeft uitleg, bezoekduur en minstens drie verdiepingslinks per wandelstop', () => {
    const walk = PLACES.filter((place) => groupsForPlace(place).includes('schule'));
    for (const place of walk) {
      expect(place.description.length, place.id).toBeGreaterThanOrEqual(2);
      expect(place.timeMinutes, place.id).toBeGreaterThan(0);
      expect(place.links.length, place.id).toBeGreaterThanOrEqual(3);
      for (const link of place.links) {
        expect(link.label, place.id).toBeTruthy();
        expect(link.url, place.id).toMatch(/^https:\/\//);
      }
    }
  });

  it('vermeldt auteur, bron en licentie bij elke foto', () => {
    const photos = PLACES.filter((place) => place.image);
    expect(photos).toHaveLength(3);
    for (const place of photos) {
      expect(place.image.src, place.id).toMatch(/^images\/.+\.jpg$/);
      expect(place.image.alt, place.id).toBeTruthy();
      expect(place.image.credit, place.id).toBeTruthy();
      expect(place.image.source, place.id).toMatch(/^https:\/\/commons\.wikimedia\.org\//);
      expect(place.image.license, place.id).toBeTruthy();
      expect(place.image.licenseUrl, place.id).toMatch(/^https:\/\/creativecommons\.org\//);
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

  it('corrigeert de IG Farben-datering en markeert de Bücherwarte als historisch', () => {
    const igfarben = PLACES.find((place) => place.id === 'igfarben');
    expect(igfarben.note).toContain('2001');
    expect(igfarben.note).toContain('1995');
    expect(igfarben.description.join(' ')).toContain('dwangarbeid');
    const buecherwarte = PLACES.find((place) => place.id === 'buecherwarte');
    expect(buecherwarte.noteTone).toBe('warning');
    expect(buecherwarte.hours).toContain('2006');
    expect(buecherwarte.short).toContain('geen betrouwbare winkelbackup');
  });

  it('gebruikt de actuele Brühmarkt-vestiging in Bockenheim', () => {
    const place = PLACES.find((item) => item.id === 'bocken');
    expect(place.name).toContain('Brühmarkt');
    expect(place.maps).toContain('Leipziger Straße 1');
    expect(place.note).toContain('vervangt');
  });
});
