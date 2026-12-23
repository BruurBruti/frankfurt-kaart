import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import TripMap from './components/TripMap';
import PlaceDetail from './components/PlaceDetail';
import PlaceList from './components/PlaceList';
import NearbyResults from './components/NearbyResults';
import { DAYS, PLACES, groupsForPlace } from './data/places';
import { findNearbyPlaces } from './lib/nearby';
import { FILTERS, loadSession, saveSession } from './lib/session';

const INITIAL_NEARBY = {
  kind: null,
  status: 'idle',
  results: [],
  message: '',
  origin: null,
};

function locationError(message) {
  const error = new Error(message);
  error.code = 'LOCATION_UNAVAILABLE';
  return error;
}

function browserPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(locationError('Locatie is niet beschikbaar op dit apparaat. De lijst en routes werken nog wel.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      resolve,
      () => reject(locationError('Locatie niet gevonden. Controleer locatietoestemming en internet en probeer opnieuw.')),
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      },
    );
  });
}

function positionCoordinates(position) {
  const coordinates = [position.coords.longitude, position.coords.latitude];
  if (!coordinates.every(Number.isFinite)) {
    throw locationError('Locatie niet gevonden. Controleer locatietoestemming en internet en probeer opnieuw.');
  }
  return coordinates;
}

function browserStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export default function App() {
  const [initialSession] = useState(() => loadSession(browserStorage()));
  const [filter, setFilter] = useState(initialSession.filter);
  const [selectedId, setSelectedId] = useState(initialSession.selectedId);
  const [listOpen, setListOpen] = useState(false);
  const [mapStatus, setMapStatus] = useState('loading');
  const [userLocation, setUserLocation] = useState(null);
  const [locationMessage, setLocationMessage] = useState('');
  const [locating, setLocating] = useState(false);
  const [nearby, setNearby] = useState(() => ({ ...INITIAL_NEARBY }));
  const [nearbyOpen, setNearbyOpen] = useState(false);
  const mapRef = useRef(null);
  const nearbyRequestRef = useRef(0);
  const viewRef = useRef(initialSession.view);
  const filterRef = useRef(filter);
  const selectedRef = useRef(selectedId);

  filterRef.current = filter;
  selectedRef.current = selectedId;

  const shown = useMemo(
    () => PLACES.filter((place) => filter === 'Alle' || groupsForPlace(place).includes(filter)),
    [filter],
  );
  const selected = shown.find((place) => place.id === selectedId) || null;

  useEffect(() => {
    if (selectedId && !shown.some((place) => place.id === selectedId)) setSelectedId(null);
  }, [selectedId, shown]);

  useEffect(() => {
    saveSession(browserStorage(), {
      filter,
      selectedId,
      view: viewRef.current,
    });
  }, [filter, selectedId]);

  useEffect(() => {
    if (!locationMessage) return undefined;
    const timeout = window.setTimeout(() => setLocationMessage(''), 6000);
    return () => window.clearTimeout(timeout);
  }, [locationMessage]);

  const handleViewChange = useCallback((view) => {
    viewRef.current = view;
    saveSession(browserStorage(), {
      filter: filterRef.current,
      selectedId: selectedRef.current,
      view,
    });
  }, []);

  const handleSelect = useCallback((id) => {
    setSelectedId(id);
    setListOpen(false);
  }, []);

  const goToPlace = useCallback((place) => {
    setSelectedId(place.id);
    setListOpen(false);
    mapRef.current?.flyToPlace(place);
  }, []);

  const clearNearby = useCallback(() => {
    nearbyRequestRef.current += 1;
    setNearby({ ...INITIAL_NEARBY });
    setNearbyOpen(false);
  }, []);

  const resetMap = useCallback(() => {
    viewRef.current = null;
    setFilter('Alle');
    setSelectedId(null);
    setListOpen(false);
    setUserLocation(null);
    setLocationMessage('');
    clearNearby();
    mapRef.current?.fitAll(PLACES);
  }, [clearNearby]);

  const locateUser = useCallback(async () => {
    if (locating) return;
    setLocating(true);
    setUserLocation(null);
    setLocationMessage('');
    clearNearby();
    try {
      const position = await browserPosition();
      const coordinates = positionCoordinates(position);
      setUserLocation(coordinates);
      setLocationMessage('Locatie gevonden.');
      mapRef.current?.flyToLocation(coordinates);
    } catch (error) {
      setUserLocation(null);
      setLocationMessage(error.message);
    } finally {
      setLocating(false);
    }
  }, [clearNearby, locating]);

  const runNearbySearch = useCallback(async (kind) => {
    if (!userLocation || locating || nearby.status === 'loading') return;
    const requestId = ++nearbyRequestRef.current;
    let activeOrigin = userLocation;
    setSelectedId(null);
    setListOpen(false);
    setLocationMessage('');
    setNearby({ kind, status: 'loading', results: [], message: '', origin: userLocation });
    setNearbyOpen(true);
    try {
      const position = await browserPosition();
      const coordinates = positionCoordinates(position);
      if (requestId !== nearbyRequestRef.current) return;
      activeOrigin = coordinates;
      setUserLocation(coordinates);
      mapRef.current?.flyToLocation(coordinates);
      const results = await findNearbyPlaces(coordinates, kind);
      if (requestId !== nearbyRequestRef.current) return;
      const message = results.length > 0 ? '' : kind === 'food'
        ? 'Geen vegetarisch getagde eetopties gevonden binnen 5 km. Google Maps kan meer suggesties geven.'
        : 'Geen Burger King gevonden binnen 15 km in OpenStreetMap. Gebruik Google Maps als alternatief.';
      setNearby({ kind, status: 'success', results, message, origin: coordinates });
      if (results[0]) mapRef.current?.flyToPlace(results[0]);
    } catch (error) {
      if (requestId !== nearbyRequestRef.current) return;
      const locationFailed = error.code === 'LOCATION_UNAVAILABLE';
      if (locationFailed) setUserLocation(null);
      setNearby({
        kind,
        status: 'error',
        results: [],
        message: error.message,
        origin: locationFailed ? null : activeOrigin,
      });
      if (locationFailed) setLocationMessage(error.message);
    }
  }, [locating, nearby.status, userLocation]);

  const showNearbyPlace = useCallback((place) => {
    setNearbyOpen(false);
    mapRef.current?.flyToPlace(place);
  }, []);

  return (
    <main
      className="app-shell"
      data-testid="app-shell"
      data-map-status={mapStatus}
      data-place-count={shown.length}
    >
      <TripMap
        ref={mapRef}
        places={shown}
        selectedId={selectedId}
        initialView={initialSession.view}
        userLocation={userLocation}
        nearbyPlaces={nearby.results}
        onNearbySelect={showNearbyPlace}
        onSelect={handleSelect}
        onViewChange={handleViewChange}
        onStatusChange={setMapStatus}
      />

      <header className="top-bar">
        <div className="title-row">
          <div className="title-card">
            <h1>Frankfurt <span>21–23 december</span></h1>
            <p>2026 · sleep, knijp en tik op een pin</p>
          </div>
          <button
            type="button"
            className="locate-button"
            onClick={locateUser}
            disabled={locating}
            aria-label="Mijn locatie"
          >
            <span aria-hidden="true">{locating ? '···' : '◎'}</span>
            <span>{locating ? 'Zoeken…' : 'Mijn locatie'}</span>
          </button>
        </div>
        <div className="filters" role="group" aria-label="Filter op dag of wandeling">
          {FILTERS.map((value) => (
            <button
              type="button"
              key={value}
              className={filter === value ? 'filter-chip is-active' : 'filter-chip'}
              onClick={() => setFilter(value)}
              aria-pressed={filter === value}
            >
              {value === 'Alle' ? 'Alles' : DAYS[value].label}
            </button>
          ))}
        </div>
        <div className="nearby-controls">
          <div className="nearby-actions" role="group" aria-label="Eten in de buurt">
            <button
              type="button"
              className="nearby-button nearby-food-button"
              onClick={() => runNearbySearch('food')}
              disabled={!userLocation || locating || nearby.status === 'loading'}
              aria-describedby="nearby-location-hint"
            >
              <span aria-hidden="true">🥗</span>
              <span>5 vegetarische opties</span>
            </button>
            <button
              type="button"
              className="nearby-button nearby-burger-button"
              onClick={() => runNearbySearch('burger')}
              disabled={!userLocation || locating || nearby.status === 'loading'}
              aria-describedby="nearby-location-hint"
            >
              <span aria-hidden="true">🍔</span>
              <span>Dichtstbijzijnde Burger King</span>
            </button>
          </div>
          <p className="nearby-location-hint" id="nearby-location-hint">
            {userLocation
              ? 'Locatie gedeeld · zoeken gebruikt je verse positie via OpenStreetMap.'
              : 'Deel eerst je locatie via Mijn locatie; daarna worden deze knoppen actief.'}
          </p>
        </div>
      </header>

      <div className="zoom-actions" role="group" aria-label="Kaartweergave">
        <button type="button" onClick={() => mapRef.current?.zoomIn()} aria-label="Inzoomen">+</button>
        <button type="button" onClick={() => mapRef.current?.zoomOut()} aria-label="Uitzoomen">−</button>
        <button type="button" onClick={() => mapRef.current?.fitAll()} aria-label="Alle plekken in beeld">⤢</button>
      </div>

      {mapStatus === 'loading' && <div className="loading-pill" role="status">Kaart laden…</div>}
      {mapStatus === 'error' && (
        <div className="map-error" role="alert">
          <span>Kaarttegels konden niet laden. Je lijst en routes werken nog.</span>
          <button type="button" onClick={() => mapRef.current?.retry()}>Opnieuw</button>
        </div>
      )}
      {locationMessage && <div className="location-toast" role="status">{locationMessage}</div>}

      {!listOpen && !selected && !nearbyOpen && (
        <button
          type="button"
          className="list-fab"
          onClick={() => setListOpen(true)}
          aria-label="Alle plekken openen"
        >
          <span>Alle plekken</span>
          <strong>{shown.length}</strong>
        </button>
      )}

      {nearby.status === 'success' && nearby.results.length > 0 && !nearbyOpen && !listOpen && !selected && (
        <button
          type="button"
          className="nearby-results-fab"
          onClick={() => setNearbyOpen(true)}
          aria-label="Zoekresultaten openen"
        >
          <span>{nearby.kind === 'food' ? 'Eetopties' : 'Burger King'}</span>
          <strong>{nearby.results.length}</strong>
        </button>
      )}

      {!listOpen && selected && !nearbyOpen && (
        <PlaceDetail
          place={selected}
          onClose={() => setSelectedId(null)}
          onOpenList={() => setListOpen(true)}
        />
      )}

      {listOpen && !nearbyOpen && (
        <PlaceList
          places={shown}
          activeGroup={filter}
          selectedId={selectedId}
          onSelect={goToPlace}
          onClose={() => setListOpen(false)}
          onReset={resetMap}
        />
      )}

      {nearby.kind && nearbyOpen && (
        <NearbyResults
          search={nearby}
          onClose={() => setNearbyOpen(false)}
          onShowPlace={showNearbyPlace}
        />
      )}

      <div className="map-attribution" aria-label="Kaartgegevens">
        <a href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a>
        <span>·</span>
        <a href="https://openmaptiles.org" target="_blank" rel="noreferrer">OpenMapTiles</a>
        <span>·</span>
        <span>Data </span>
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>
      </div>
    </main>
  );
}
