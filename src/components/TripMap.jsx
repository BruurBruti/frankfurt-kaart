import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { Map as MapLibreMap, Marker, ScaleControl } from 'maplibre-gl';
import { boundsForPlaces, toFeatureCollection } from '../lib/session';

const MAP_STYLE = 'https://tiles.openfreemap.org/styles/positron';
const DEFAULT_CENTER = [8.6772, 50.116];

function fitPlaces(map, places, duration = 450) {
  const bounds = boundsForPlaces(places);
  if (!bounds) return;
  const width = map.getContainer().clientWidth;
  const mobile = width < 640;
  map.fitBounds(bounds, {
    padding: {
      top: mobile ? 228 : 210,
      bottom: mobile ? 82 : 64,
      left: mobile ? 28 : 64,
      right: mobile ? 28 : 64,
    },
    maxZoom: 13.4,
    duration,
  });
}

function addPlaceLayers(map, selectedId) {
  if (!map.getSource('places')) {
    map.addSource('places', {
      type: 'geojson',
      data: toFeatureCollection([]),
      cluster: true,
      clusterMaxZoom: 15,
      clusterRadius: 44,
    });
  }

  if (!map.getLayer('clusters')) {
    map.addLayer({
      id: 'clusters',
      type: 'circle',
      source: 'places',
      filter: ['has', 'point_count'],
      paint: {
        'circle-color': '#1e293b',
        'circle-radius': ['step', ['get', 'point_count'], 18, 10, 22, 50, 26],
        'circle-stroke-color': '#ffffff',
        'circle-stroke-width': 3,
        'circle-opacity': 0.96,
      },
    });
  }

  if (!map.getLayer('cluster-count')) {
    map.addLayer({
      id: 'cluster-count',
      type: 'symbol',
      source: 'places',
      filter: ['has', 'point_count'],
      layout: {
        'text-field': ['get', 'point_count_abbreviated'],
        'text-font': ['Noto Sans Bold'],
        'text-size': 13,
        'text-allow-overlap': true,
      },
      paint: {
        'text-color': '#ffffff',
      },
    });
  }

  if (!map.getLayer('place-circles')) {
    map.addLayer({
      id: 'place-circles',
      type: 'circle',
      source: 'places',
      filter: ['!', ['has', 'point_count']],
      paint: {
        'circle-color': ['get', 'color'],
        'circle-radius': ['case', ['==', ['get', 'id'], selectedId || ''], 18, 14],
        'circle-stroke-color': '#ffffff',
        'circle-stroke-width': 3,
        'circle-opacity': 0.98,
      },
    });
  }

  if (!map.getLayer('place-labels')) {
    map.addLayer({
      id: 'place-labels',
      type: 'symbol',
      source: 'places',
      filter: ['all', ['!', ['has', 'point_count']], ['!=', ['get', 'id'], selectedId || '']],
      minzoom: 14,
      layout: {
        'text-field': ['get', 'name'],
        'text-font': ['Noto Sans Regular'],
        'text-size': 12,
        'text-offset': [0, 1.5],
        'text-anchor': 'top',
        'text-max-width': 14,
        'text-optional': true,
        'text-padding': 4,
      },
      paint: {
        'text-color': '#334155',
        'text-halo-color': '#ffffff',
        'text-halo-width': 1.6,
      },
    });
  }

  if (!map.getLayer('selected-label')) {
    map.addLayer({
      id: 'selected-label',
      type: 'symbol',
      source: 'places',
      filter: ['==', ['get', 'id'], selectedId || ''],
      layout: {
        'text-field': ['get', 'name'],
        'text-font': ['Noto Sans Bold'],
        'text-size': 13,
        'text-offset': [0, 1.6],
        'text-anchor': 'top',
        'text-max-width': 16,
        'text-optional': true,
        'text-padding': 4,
      },
      paint: {
        'text-color': '#0f172a',
        'text-halo-color': '#ffffff',
        'text-halo-width': 2,
      },
    });
  }
}

const TripMap = forwardRef(function TripMap(
  { places, selectedId, initialView, userLocation, nearbyPlaces = [], onNearbySelect, onSelect, onViewChange, onStatusChange },
  ref,
) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const userMarkerRef = useRef(null);
  const nearbyMarkersRef = useRef([]);
  const placesRef = useRef(places);
  const selectedRef = useRef(selectedId);
  const initialViewRef = useRef(initialView);
  const callbacksRef = useRef({ onNearbySelect, onSelect, onViewChange, onStatusChange });

  placesRef.current = places;
  selectedRef.current = selectedId;
  callbacksRef.current = { onNearbySelect, onSelect, onViewChange, onStatusChange };

  useEffect(() => {
    const map = new MapLibreMap({
      container: containerRef.current,
      style: MAP_STYLE,
      center: initialViewRef.current?.center || DEFAULT_CENTER,
      zoom: initialViewRef.current?.zoom || 12,
      minZoom: 10,
      maxZoom: 18,
      clickTolerance: 8,
      attributionControl: false,
      dragRotate: false,
      pitchWithRotate: false,
    });
    mapRef.current = map;
    map.touchZoomRotate.disableRotation();
    map.addControl(new ScaleControl({ maxWidth: 80, unit: 'metric' }), 'top-left');

    const attachData = () => {
      addPlaceLayers(map, selectedRef.current);
      const source = map.getSource('places');
      source?.setData(toFeatureCollection(placesRef.current));
      map.setPaintProperty('place-circles', 'circle-radius', [
        'case',
        ['==', ['get', 'id'], selectedRef.current || ''],
        18,
        14,
      ]);
      map.setFilter('place-labels', [
        'all',
        ['!', ['has', 'point_count']],
        ['!=', ['get', 'id'], selectedRef.current || ''],
      ]);
      map.setFilter('selected-label', ['==', ['get', 'id'], selectedRef.current || '']);
    };

    map.on('style.load', attachData);
    map.on('load', () => {
      attachData();
      if (!initialViewRef.current) fitPlaces(map, placesRef.current, 0);
    });
    map.on('idle', () => {
      if (map.loaded()) callbacksRef.current.onStatusChange('loaded');
    });
    map.on('error', () => callbacksRef.current.onStatusChange('error'));
    map.on('moveend', () => {
      const center = map.getCenter();
      callbacksRef.current.onViewChange({
        center: [center.lng, center.lat],
        zoom: map.getZoom(),
      });
    });

    map.on('click', 'clusters', async (event) => {
      const feature = event.features?.[0];
      const source = map.getSource('places');
      if (!feature || !source) return;
      try {
        const zoom = await source.getClusterExpansionZoom(feature.properties.cluster_id);
        map.easeTo({
          center: feature.geometry.coordinates,
          zoom: Math.min(zoom + 0.5, 18),
          duration: 350,
        });
      } catch {
        map.easeTo({
          center: feature.geometry.coordinates,
          zoom: Math.min(map.getZoom() + 2, 18),
          duration: 350,
        });
      }
    });

    map.on('click', 'place-circles', (event) => {
      const id = event.features?.[0]?.properties?.id;
      if (id) callbacksRef.current.onSelect(id);
    });

    for (const layer of ['clusters', 'place-circles']) {
      map.on('mouseenter', layer, () => {
        map.getCanvas().style.cursor = 'pointer';
      });
      map.on('mouseleave', layer, () => {
        map.getCanvas().style.cursor = '';
      });
    }

    const resizeObserver = new ResizeObserver(() => map.resize());
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
      nearbyMarkersRef.current.forEach((marker) => marker.remove());
      nearbyMarkersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const source = mapRef.current?.getSource('places');
    source?.setData(toFeatureCollection(places));
  }, [places]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map?.getLayer('place-circles')) return;
    map.setPaintProperty('place-circles', 'circle-radius', [
      'case',
      ['==', ['get', 'id'], selectedId || ''],
      18,
      14,
    ]);
    map.setFilter('place-labels', [
      'all',
      ['!', ['has', 'point_count']],
      ['!=', ['get', 'id'], selectedId || ''],
    ]);
    map.setFilter('selected-label', ['==', ['get', 'id'], selectedId || '']);
  }, [selectedId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!userLocation) {
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
      return;
    }
    if (!userMarkerRef.current) {
      const element = document.createElement('div');
      element.className = 'user-location-marker';
      element.setAttribute('role', 'img');
      element.setAttribute('aria-label', 'Jouw locatie');
      userMarkerRef.current = new Marker({ element, anchor: 'center' })
        .setLngLat(userLocation)
        .addTo(map);
    } else {
      userMarkerRef.current.setLngLat(userLocation);
    }
  }, [userLocation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return undefined;
    nearbyMarkersRef.current = nearbyPlaces.map((place, index) => {
      const element = document.createElement('button');
      element.type = 'button';
      element.className = `nearby-marker nearby-marker-${place.kind}`;
      element.textContent = place.kind === 'burger' ? 'BK' : String(index + 1);
      element.setAttribute('aria-label', `${place.name} op de kaart tonen`);
      element.addEventListener('click', (event) => {
        event.stopPropagation();
        callbacksRef.current.onNearbySelect?.(place);
      });
      return new Marker({ element, anchor: 'center' })
        .setLngLat(place.coordinates)
        .addTo(map);
    });
    return () => {
      nearbyMarkersRef.current.forEach((marker) => marker.remove());
      nearbyMarkersRef.current = [];
    };
  }, [nearbyPlaces]);

  useImperativeHandle(ref, () => ({
    zoomIn: () => mapRef.current?.zoomIn({ duration: 250 }),
    zoomOut: () => mapRef.current?.zoomOut({ duration: 250 }),
    fitAll: (places = placesRef.current) => {
      if (mapRef.current) fitPlaces(mapRef.current, places);
    },
    flyToPlace: (place) => {
      const map = mapRef.current;
      if (!map) return;
      map.flyTo({
        center: place.coordinates,
        zoom: Math.max(map.getZoom(), 15.4),
        duration: 550,
      });
    },
    flyToLocation: (coordinates) => {
      const map = mapRef.current;
      if (!map) return;
      map.flyTo({
        center: coordinates,
        zoom: Math.max(map.getZoom(), 15.2),
        duration: 550,
      });
    },
    retry: () => {
      const map = mapRef.current;
      if (!map) return;
      callbacksRef.current.onStatusChange('loading');
      map.setStyle(MAP_STYLE);
    },
  }), []);

  return <div ref={containerRef} className="trip-map" data-testid="trip-map" aria-label="Interactieve kaart van Frankfurt" />;
});

export default TripMap;
