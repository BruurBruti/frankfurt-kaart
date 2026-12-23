import { forwardRef, useImperativeHandle } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { PLACES } from './data/places';
import { findNearbyPlaces } from './lib/nearby';
import { walkingDirectionsUrl } from './lib/session';

vi.mock('./lib/nearby', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, findNearbyPlaces: vi.fn() };
});

vi.mock('./components/TripMap', () => ({
  default: forwardRef(function MockTripMap(props, ref) {
    useImperativeHandle(ref, () => ({
      zoomIn: vi.fn(),
      zoomOut: vi.fn(),
      fitAll: vi.fn(),
      flyToPlace: vi.fn(),
      flyToLocation: vi.fn(),
      retry: vi.fn(),
    }));
    return (
      <div
        data-testid="trip-map"
        data-places={props.places.length}
        data-nearby-places={props.nearbyPlaces.length}
      />
    );
  }),
}));

const ORIGINAL_GEOLOCATION = navigator.geolocation;

function mockLocations(...coordinates) {
  const getCurrentPosition = vi.fn();
  coordinates.forEach(([longitude, latitude]) => {
    getCurrentPosition.mockImplementationOnce((resolve) => resolve({ coords: { longitude, latitude } }));
  });
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: { getCurrentPosition },
  });
  return getCurrentPosition;
}

function nearbyResult(kind) {
  const burger = kind === 'burger';
  return {
    id: `node/${burger ? 2 : 1}`,
    kind,
    name: burger ? 'Burger King Centraal' : 'Groene Happ',
    coordinates: [8.681, 50.121],
    distance: 123,
    address: 'Hoofdstraat 4',
    cuisine: burger ? 'burger' : 'vegetarian',
    diet: burger ? '' : 'Vegetarische opties volgens OSM',
    price: burger ? '' : 'Prijs onbekend — check het menu',
    url: null,
    maps: burger ? 'Burger King Centraal' : 'Groene Happ',
    osmUrl: `https://www.openstreetmap.org/node/${burger ? 2 : 1}`,
  };
}

afterEach(() => {
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: ORIGINAL_GEOLOCATION,
  });
  vi.mocked(findNearbyPlaces).mockReset();
});

describe('mobiele kaartinterface', () => {
  it('filtert de plekken per dag', () => {
    render(<App />);
    expect(screen.getByTestId('app-shell')).toHaveAttribute('data-place-count', '19');
    const monday = screen.getByRole('button', { name: 'Maandag 21', exact: true });
    fireEvent.click(monday);
    expect(monday).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('app-shell')).toHaveAttribute('data-place-count', '5');
    expect(screen.getByTestId('trip-map')).toHaveAttribute('data-places', '5');
  });

  it('toont de aparte wandeling met vijf stops en één gedeelde IfS-pin', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Frankfurter Schule Wandeling', exact: true }));
    expect(screen.getByTestId('app-shell')).toHaveAttribute('data-place-count', '5');
    expect(screen.getByTestId('trip-map')).toHaveAttribute('data-places', '5');
    fireEvent.click(screen.getByRole('button', { name: 'Alle plekken openen' }));
    expect(screen.getByRole('heading', { name: 'Frankfurter Schule Wandeling', exact: true })).toBeVisible();
    expect(screen.getByTestId('place-list').querySelectorAll('.place-list-button')).toHaveLength(5);
    const shared = screen.getAllByRole('button', { name: /Adorno-Ampel & IfS-gebouw/ });
    expect(shared).toHaveLength(1);
    fireEvent.click(shared[0]);
    const detail = screen.getByTestId('place-detail');
    expect(within(detail).getByText('Woensdag 23', { exact: true })).toBeVisible();
    expect(within(detail).getByText('Frankfurter Schule Wandeling', { exact: true })).toBeVisible();
    expect(within(detail).getByTestId('place-image')).toHaveAttribute('src', expect.stringContaining('images/adorno-ampel.jpg'));
    expect(within(detail).getByRole('link', { name: /IfS — geschiedenis en contact/ })).toBeVisible();
    expect(within(detail).getByRole('link', { name: 'Plek in Google Maps' })).toHaveAttribute('href', expect.stringContaining('google.com/maps/search'));
  });

  it('opent de lijst en toont een detailkaart met wandelroute', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Alle plekken openen' }));
    expect(screen.getByTestId('place-list')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: /Kerstmarkt Römerberg/ }));
    expect(screen.queryByTestId('place-list')).not.toBeInTheDocument();
    expect(screen.getByTestId('place-detail')).toBeVisible();
    const place = PLACES.find((item) => item.id === 'roemer');
    expect(screen.getByRole('link', { name: 'Route te voet' })).toHaveAttribute('href', walkingDirectionsUrl(place));
    expect(screen.getByRole('link', { name: 'Plek in Google Maps' })).toHaveAttribute('href', expect.stringContaining('google.com/maps/search'));
  });

  it('herstelt filter en selectie na een reload', () => {
    const first = render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Dinsdag 22', exact: true }));
    fireEvent.click(screen.getByRole('button', { name: 'Alle plekken openen' }));
    fireEvent.click(screen.getByRole('button', { name: /Goethe-Huis/ }));
    first.unmount();

    render(<App />);
    expect(screen.getByRole('button', { name: 'Dinsdag 22', exact: true })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('place-detail')).toHaveTextContent('Goethe-Huis');
    expect(screen.getByTestId('app-shell')).toHaveAttribute('data-place-count', '5');
  });

  it('reset de weergave naar alle dagen, wandelingen en plekken', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Woensdag 23', exact: true }));
    fireEvent.click(screen.getByRole('button', { name: 'Alle plekken openen' }));
    fireEvent.click(screen.getByRole('button', { name: 'Kaartweergave resetten' }));
    expect(screen.getByRole('button', { name: 'Alles', exact: true })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('app-shell')).toHaveAttribute('data-place-count', '19');
    expect(screen.queryByTestId('place-list')).not.toBeInTheDocument();
  });
});

describe('locatie-gestuurde nabijheidszoekopdrachten', () => {
  it('houdt beide zoekknoppen uitgeschakeld tot locatie is gedeeld', () => {
    render(<App />);
    expect(screen.getByRole('button', { name: '5 vegetarische opties' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Dichtstbijzijnde Burger King' })).toBeDisabled();
    expect(screen.getByText(/Deel eerst je locatie via Mijn locatie/)).toBeVisible();
    expect(findNearbyPlaces).not.toHaveBeenCalled();
  });

  it('houdt de knoppen uitgeschakeld als locatietoestemming wordt geweigerd', async () => {
    const getCurrentPosition = vi.fn((resolve, reject) => reject(new Error('Geweigerd')));
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition },
    });
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Mijn locatie' }));
    expect(await screen.findByText(/Locatie niet gevonden/)).toBeVisible();
    expect(screen.getByRole('button', { name: '5 vegetarische opties' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Dichtstbijzijnde Burger King' })).toBeDisabled();
    expect(findNearbyPlaces).not.toHaveBeenCalled();
  });

  it('ververst de locatie voor de vegetarische zoekopdracht en toont resultaten op de kaart', async () => {
    const getCurrentPosition = mockLocations([8.6776, 50.1112], [8.68, 50.12]);
    vi.mocked(findNearbyPlaces).mockResolvedValue([nearbyResult('food')]);
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Mijn locatie' }));
    expect(await screen.findByText('Locatie gevonden.', { exact: true })).toBeVisible();
    const searchButton = screen.getByRole('button', { name: '5 vegetarische opties' });
    await waitFor(() => expect(searchButton).toBeEnabled());
    fireEvent.click(searchButton);
    expect(await screen.findByText('Groene Happ')).toBeVisible();
    expect(findNearbyPlaces).toHaveBeenCalledWith([8.68, 50.12], 'food');
    expect(getCurrentPosition).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId('trip-map')).toHaveAttribute('data-nearby-places', '1');
    fireEvent.click(screen.getByRole('button', { name: 'Op kaart' }));
    expect(screen.queryByTestId('nearby-results')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Zoekresultaten openen' })).toBeVisible();
  });

  it('zoekt met de aparte knop naar de dichtstbijzijnde Burger King', async () => {
    mockLocations([8.6776, 50.1112], [8.6776, 50.1112]);
    const burger = nearbyResult('burger');
    vi.mocked(findNearbyPlaces).mockResolvedValue([burger]);
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Mijn locatie' }));
    const searchButton = screen.getByRole('button', { name: 'Dichtstbijzijnde Burger King' });
    await waitFor(() => expect(searchButton).toBeEnabled());
    fireEvent.click(searchButton);
    expect(await screen.findByText('Burger King Centraal')).toBeVisible();
    expect(findNearbyPlaces).toHaveBeenCalledWith([8.6776, 50.1112], 'burger');
    expect(screen.getByRole('link', { name: 'Route te voet' })).toHaveAttribute('href', walkingDirectionsUrl(burger));
    expect(screen.getByTestId('trip-map')).toHaveAttribute('data-nearby-places', '1');
  });

  it('toont een locatiegebaseerde Google Maps-fallback als de zoekdienst faalt', async () => {
    mockLocations([8.6776, 50.1112], [8.68, 50.12]);
    vi.mocked(findNearbyPlaces).mockRejectedValue(new Error('De zoekdienst is onbereikbaar.'));
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Mijn locatie' }));
    const searchButton = screen.getByRole('button', { name: '5 vegetarische opties' });
    await waitFor(() => expect(searchButton).toBeEnabled());
    fireEvent.click(searchButton);
    expect(await screen.findByRole('alert')).toHaveTextContent('De zoekdienst is onbereikbaar.');
    expect(screen.getByRole('link', { name: /Zoek vegetarisch restaurant betaalbaar in Google Maps/ })).toHaveAttribute(
      'href',
      expect.stringContaining('@50.12,8.68,15z'),
    );
    expect(searchButton).toBeEnabled();
  });
});
