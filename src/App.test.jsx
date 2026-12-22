import { forwardRef, useImperativeHandle } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import App from './App';
import { PLACES } from './data/places';
import { walkingDirectionsUrl } from './lib/session';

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
    return <div data-testid="trip-map" data-places={props.places.length} />;
  }),
}));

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
