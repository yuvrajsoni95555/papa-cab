import React, { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import { CITY_COORDS } from '../data/indiaData';

const OSM_STYLE = {
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution: '© OpenStreetMap contributors',
    },
  },
  layers: [
    {
      id: 'osm-tiles',
      type: 'raster',
      source: 'osm',
      minzoom: 0,
      maxzoom: 19,
    },
  ],
};

function offsetDuplicates(drivers) {
  const cityCounts = {};
  return drivers
    .map((d, idx) => {
      const base = CITY_COORDS[d.city];
      if (!base) return null;
      const count = cityCounts[d.city] || 0;
      cityCounts[d.city] = count + 1;
      // Small spiral offset if multiple drivers share the same city
      const angle = count * 1.4;
      const radius = count === 0 ? 0 : 0.08 * Math.ceil(count / 2);
      return {
        driver: d,
        index: idx,
        lat: base.lat + Math.sin(angle) * radius,
        lng: base.lng + Math.cos(angle) * radius,
      };
    })
    .filter(Boolean);
}

export default function LiveIndiaMap({
  drivers,
  selectedDriverIndex,
  onSelectDriverIndex,
  routeFrom,
  routeTo,
  showRoute,
  trackingProgress,
  trackingActive,
  userCoords,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const routeMarkersRef = useRef([]);
  const liveCarMarkerRef = useRef(null);
  const userMarkerRef = useRef(null);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let map;
    try {
      map = new maplibregl.Map({
        container: el,
        style: OSM_STYLE,
        center: [78.9629, 22.5937], // Center of India
        zoom: 4.1,
        attributionControl: false,
      });
      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
      map.on('load', () => {
        if (!map.getSource('india-route')) {
          map.addSource('india-route', {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          });
          map.addLayer({
            id: 'india-route-line-bg',
            type: 'line',
            source: 'india-route',
            paint: {
              'line-color': '#111111',
              'line-width': 7,
              'line-opacity': 0.85,
            },
          });
          map.addLayer({
            id: 'india-route-line',
            type: 'line',
            source: 'india-route',
            paint: {
              'line-color': '#FFD400',
              'line-width': 4,
            },
          });
        }
        setMapReady(true);
      });
      map.on('error', () => {
        // Tile network errors shouldn't break interactions if map container initialized
      });
      mapRef.current = map;
    } catch {
      setMapError(true);
    }

    return () => {
      markersRef.current.forEach((m) => m.remove());
      routeMarkersRef.current.forEach((m) => m.remove());
      liveCarMarkerRef.current?.remove();
      userMarkerRef.current?.remove();
      map?.remove();
      mapRef.current = null;
      setMapReady(false);
    };
  }, []);

  // Show user's live GPS location marker when available
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    userMarkerRef.current?.remove();
    userMarkerRef.current = null;
    if (!userCoords) return;
    const el = document.createElement('div');
    el.className = 'city-pin';
    el.style.background = '#2563EB';
    el.style.color = '#FFFFFF';
    el.style.borderColor = '#FFFFFF';
    el.textContent = 'YOU';
    userMarkerRef.current = new maplibregl.Marker({ element: el, anchor: 'center' })
      .setLngLat([userCoords.lng, userCoords.lat])
      .addTo(map);
    map.flyTo({ center: [userCoords.lng, userCoords.lat], zoom: 9, duration: 750 });
  }, [userCoords, mapReady]);

  // Render driver pins whenever drivers or selection change
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    const points = offsetDuplicates(drivers);
    points.forEach((pt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `pin${selectedDriverIndex === pt.index ? ' pin--on' : ''}`;
      btn.textContent = String(pt.index + 1);
      btn.title = `${pt.driver.name} (${pt.driver.city})`;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        onSelectDriverIndex(pt.index);
      });

      const marker = new maplibregl.Marker({ element: btn, anchor: 'center' })
        .setLngLat([pt.lng, pt.lat])
        .addTo(map);
      markersRef.current.push(marker);
    });
  }, [drivers, selectedDriverIndex, onSelectDriverIndex, mapReady]);

  // Fly to selected driver when changed
  useEffect(() => {
    const map = mapRef.current;
    if (!map || selectedDriverIndex === null || selectedDriverIndex === undefined) return;
    const drv = drivers[selectedDriverIndex];
    if (!drv) return;
    const coord = CITY_COORDS[drv.city];
    if (!coord) return;
    map.flyTo({ center: [coord.lng, coord.lat], zoom: 7.5, duration: 750 });
  }, [selectedDriverIndex, drivers]);

  // Draw route line & From/To pins + animated taxi when showRoute is active
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    routeMarkersRef.current.forEach((m) => m.remove());
    routeMarkersRef.current = [];
    liveCarMarkerRef.current?.remove();
    liveCarMarkerRef.current = null;

    const src = map.getSource('india-route');
    const a = CITY_COORDS[routeFrom];
    const b = CITY_COORDS[routeTo];

    if (!showRoute || !a || !b || routeFrom === routeTo) {
      if (src) {
        src.setData({ type: 'FeatureCollection', features: [] });
      }
      return;
    }

    if (src) {
      src.setData({
        type: 'Feature',
        geometry: {
          type: 'LineString',
          coordinates: [
            [a.lng, a.lat],
            [b.lng, b.lat],
          ],
        },
      });
    }

    const fromEl = document.createElement('div');
    fromEl.className = 'city-pin';
    fromEl.textContent = `A: ${routeFrom}`;
    const toEl = document.createElement('div');
    toEl.className = 'city-pin city-pin--to';
    toEl.textContent = `B: ${routeTo}`;

    routeMarkersRef.current.push(
      new maplibregl.Marker({ element: fromEl, anchor: 'bottom' }).setLngLat([a.lng, a.lat]).addTo(map),
      new maplibregl.Marker({ element: toEl, anchor: 'bottom' }).setLngLat([b.lng, b.lat]).addTo(map)
    );

    if (trackingActive) {
      const t = Math.max(0, Math.min(1, trackingProgress / 100));
      const carLng = a.lng + (b.lng - a.lng) * t;
      const carLat = a.lat + (b.lat - a.lat) * t;
      const carEl = document.createElement('div');
      carEl.className = 'taxi-live-pin';
      carEl.textContent = '🚕';
      liveCarMarkerRef.current = new maplibregl.Marker({ element: carEl, anchor: 'center' })
        .setLngLat([carLng, carLat])
        .addTo(map);
    }

    const bounds = new maplibregl.LngLatBounds([a.lng, a.lat], [b.lng, b.lat]);
    map.fitBounds(bounds, { padding: 55, maxZoom: 9, duration: 700 });
  }, [showRoute, routeFrom, routeTo, mapReady, trackingActive]);

  // Update moving taxi marker smoothly without re-fitting bounds
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !showRoute || !trackingActive) return;
    const a = CITY_COORDS[routeFrom];
    const b = CITY_COORDS[routeTo];
    if (!a || !b || routeFrom === routeTo) return;
    const t = Math.max(0, Math.min(1, trackingProgress / 100));
    const carLng = a.lng + (b.lng - a.lng) * t;
    const carLat = a.lat + (b.lat - a.lat) * t;
    if (liveCarMarkerRef.current) {
      liveCarMarkerRef.current.setLngLat([carLng, carLat]);
    }
  }, [trackingProgress, showRoute, trackingActive, routeFrom, routeTo, mapReady]);

  if (mapError) {
    return (
      <div className="rounded-[22px] border-2 border-black bg-[var(--soft)] p-4 text-[13px] font-bold">
        Interactive WebGL map preview unavailable on this device — neeche sabhi All-India drivers aur routes live list me hain.
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="h-[420px] w-full rounded-[22px] border-2 border-black overflow-hidden bg-[var(--soft)]"
      aria-label="Live All-India Driver Map"
    />
  );
}
