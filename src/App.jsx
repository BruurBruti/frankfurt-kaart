import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import TripMap from './components/TripMap';
import PlaceDetail from './components/PlaceDetail';
import PlaceList from './components/PlaceList';
import { DAYS, PLACES, groupsForPlace } from './data/places';
import { FILTERS, loadSession, saveSession } from './lib/session';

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
  const mapRef = useRef(null);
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

  const resetMap = useCallback(() => {
    viewRef.current = null;
    setFilter('Alle');
    setSelectedId(null);
    setListOpen(false);
    setUserLocation(null);
    setLocationMessage('');
    mapRef.current?.fitAll(PLACES);
  }, []);

  const locateUser = useCallback(() => {
    if (!navigator.geolocation) {
      setLocationMessage('Locatie is niet beschikbaar op dit apparaat. De lijst en routes werken nog wel.');
      return;
    }
    setLocating(true);
    setLocationMessage('');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coordinates = [position.coords.longitude, position.coords.latitude];
        setUserLocation(coordinates);
        setLocationMessage('Locatie gevonden.');
        setLocating(false);
        mapRef.current?.flyToLocation(coordinates);
      },
      () => {
        setLocating(false);
        setLocationMessage('Locatie niet gevonden. Controleer locatietoestemming en internet en probeer opnieuw.');
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 15000,
      },
    );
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

      {!listOpen && !selected && (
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

      {!listOpen && selected && (
        <PlaceDetail
          place={selected}
          onClose={() => setSelectedId(null)}
          onOpenList={() => setListOpen(true)}
        />
      )}

      {listOpen && (
        <PlaceList
          places={shown}
          activeGroup={filter}
          selectedId={selectedId}
          onSelect={goToPlace}
          onClose={() => setListOpen(false)}
          onReset={resetMap}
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
