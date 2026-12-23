import { describe, expect, it, vi } from 'vitest';
import {
  distanceMeters,
  findNearbyPlaces,
  formatDistance,
  normalizeNearbyElement,
} from './nearby';

const ORIGIN = [8.6776, 50.1112];

function element(id, name, lng, lat, tags = {}) {
  return {
    type: 'node',
    id,
    lon: lng,
    lat,
    tags: { name, ...tags },
  };
}

function response(elements) {
  return {
    ok: true,
    json: vi.fn().mockResolvedValue({ elements }),
  };
}

describe('nabije eetopties en Burger King', () => {
  it('berekent afstand in meters en formatteert die in het Nederlands', () => {
    expect(distanceMeters(ORIGIN, ORIGIN)).toBe(0);
    expect(distanceMeters(ORIGIN, [8.6776, 50.1122])).toBeCloseTo(111.195, 0);
    expect(formatDistance(934)).toBe('930 m');
    expect(formatDistance(1234)).toBe('1,2 km');
  });

  it('normaliseert een way via het centrum en neemt adres, dieet en prijs over', () => {
    const place = normalizeNearbyElement({
      type: 'way',
      id: 7,
      center: { lon: 8.68, lat: 50.112 },
      tags: {
        name: 'Groene Tafel',
        'diet:vegetarian': 'yes',
        price_range: 'moderate',
        'addr:street': 'Hoofdstraat',
        'addr:housenumber': '4',
        'addr:city': 'Frankfurt',
      },
    }, ORIGIN, 'food');
    expect(place).toMatchObject({
      id: 'way/7',
      name: 'Groene Tafel',
      coordinates: [8.68, 50.112],
      address: 'Hoofdstraat 4, Frankfurt',
      diet: 'Vegetarische opties volgens OSM',
      price: 'Redelijk betaalbaar volgens OSM',
    });
    expect(place.distance).toBeGreaterThan(0);
  });

  it('sluit expliciet dure en niet-vegetarische zaken uit', () => {
    expect(normalizeNearbyElement(element(1, 'Duur', 8.68, 50.112, {
      'diet:vegetarian': 'yes',
      'price:symbol': '$$$$',
    }), ORIGIN, 'food')).toBeNull();
    expect(normalizeNearbyElement(element(2, 'Zonder veggie-tag', 8.68, 50.112), ORIGIN, 'food')).toBeNull();
  });

  it('geeft de vijf dichtstbijzijnde niet-dure vegetarische resultaten', async () => {
    const elements = [
      element(1, 'Duurste', 8.678, 50.1112, { 'diet:vegetarian': 'yes', price_range: 'expensive' }),
      ...[6, 2, 5, 1, 4, 3].map((number) => element(number + 10, `Plek ${number}`, 8.6776 + number * 0.001, 50.1112, {
        'diet:vegetarian': 'yes',
      })),
    ];
    const fetchImpl = vi.fn().mockResolvedValue(response(elements));
    const results = await findNearbyPlaces(ORIGIN, 'food', fetchImpl);
    expect(results).toHaveLength(5);
    expect(results.map((place) => place.name)).toEqual(['Plek 1', 'Plek 2', 'Plek 3', 'Plek 4', 'Plek 5']);
    expect(results.some((place) => place.name === 'Duurste')).toBe(false);
    const query = new URLSearchParams(fetchImpl.mock.calls[0][1].body).get('data');
    expect(query).toContain('around:1500,50.1112,8.6776');
    expect(query).toContain('diet:vegetarian');
    expect(query).not.toContain('fast_food');
  });

  it('vergroot de zoekstraal als de eerste straal minder dan vijf resultaten heeft', async () => {
    const first = element(1, 'Eerste', 8.678, 50.1112, { 'diet:vegetarian': 'yes' });
    const second = [2, 3, 4, 5, 6].map((number) => element(number, `Plek ${number}`, 8.68 + number * 0.001, 50.112, {
      'diet:vegetarian': 'yes',
    }));
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(response([first]))
      .mockResolvedValueOnce(response([first, ...second]));
    const results = await findNearbyPlaces(ORIGIN, 'food', fetchImpl);
    expect(results).toHaveLength(5);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    const secondQuery = new URLSearchParams(fetchImpl.mock.calls[1][1].body).get('data');
    expect(secondQuery).toContain('around:5000,50.1112,8.6776');
  });

  it('kiest bij Burger King de dichtstbijzijnde vesting en accepteert een merk-tag', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(response([
      element(1, 'Burger King ver', 8.72, 50.13, { brand: 'Burger King' }),
      { type: 'node', id: 2, lon: 8.678, lat: 50.1115, tags: { brand: 'Burger King' } },
    ]));
    const results = await findNearbyPlaces(ORIGIN, 'burger', fetchImpl);
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ id: 'node/2', name: 'Burger King', kind: 'burger' });
    const query = new URLSearchParams(fetchImpl.mock.calls[0][1].body).get('data');
    expect(query).toContain('Burger King');
    expect(query).toContain('brand');
  });

  it('geeft een lege lijst als er niets past', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(response([]));
    await expect(findNearbyPlaces(ORIGIN, 'burger', fetchImpl)).resolves.toEqual([]);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('geeft een bruikbare fout als de zoekdienst niet bereikbaar is', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: false, status: 502 });
    await expect(findNearbyPlaces(ORIGIN, 'food', fetchImpl)).rejects.toThrow('even niet bereikbaar');
  });
});
