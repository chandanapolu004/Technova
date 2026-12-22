import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Compass,
  ExternalLink,
  Hotel,
  MapPin,
  Navigation,
  Search,
  Sparkles,
} from 'lucide-react';
import { DESTINATIONS, FEATURED_HOTELS } from '../data/destinations.ts';
import { formatINR } from '../lib/api.ts';
import type { DestinationItem } from '../types.ts';

interface MapPageProps {
  initialDestination?: string;
}

function createPinIcon(isSelected: boolean): L.DivIcon {
  const size = isSelected ? 34 : 24;
  const fill = isSelected ? '#0284c7' : '#0d9488';
  const ring = isSelected ? 'box-shadow: 0 0 0 6px rgba(14,165,233,0.28), 0 4px 12px rgba(15,23,42,0.28);' : 'box-shadow: 0 2px 8px rgba(15,23,42,0.22);';

  return L.divIcon({
    className: 'tripmate-map-pin',
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${fill};border:3px solid #ffffff;display:flex;align-items:center;justify-content:center;${ring}transition:transform 0.15s ease;">
      <span style="width:${isSelected ? 10 : 6}px;height:${isSelected ? 10 : 6}px;border-radius:9999px;background:#ffffff;display:block;"></span>
    </div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  });
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function MapPage({ initialDestination }: MapPageProps) {
  const matchedInitial = useMemo(() => {
    if (!initialDestination) return DESTINATIONS[0];
    const q = initialDestination.toLowerCase();
    return (
      DESTINATIONS.find(
        (d) =>
          q.includes(d.id) ||
          q.includes(d.name.toLowerCase()) ||
          q.includes(d.region.toLowerCase()) ||
          d.name.toLowerCase().includes(q.split(',')[0].trim())
      ) || DESTINATIONS[0]
    );
  }, [initialDestination]);

  const [selected, setSelected] = useState<DestinationItem>(matchedInitial);
  const [filterText, setFilterText] = useState('');
  const [panelTab, setPanelTab] = useState<'attraction' | 'hotel'>('attraction');

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Map<string, L.Marker>>(new Map());

  useEffect(() => {
    setSelected(matchedInitial);
  }, [matchedInitial]);

  const filteredDestinations = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return DESTINATIONS;
    return DESTINATIONS.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.region.toLowerCase().includes(q) ||
        d.country.toLowerCase().includes(q)
    );
  }, [filterText]);

  const matchingHotels = useMemo(() => {
    const needle = selected.region.toLowerCase();
    const idNeedle = selected.id.toLowerCase();
    const cityNeedle = selected.name.toLowerCase().split('&')[0].trim();
    return FEATURED_HOTELS.filter((h) => {
      const target = h.destination.toLowerCase();
      return (
        target.includes(needle) ||
        target.includes(idNeedle) ||
        target.includes(cityNeedle)
      );
    });
  }, [selected]);

  const getDirectionsUrl = (lat: number, lng: number) =>
    `https://www.openstreetmap.org/directions?to=${encodeURIComponent(`${lat},${lng}`)}`;

  const getOsmViewUrl = (lat: number, lng: number) =>
    `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=11/${lat}/${lng}`;

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [matchedInitial.lat, matchedInitial.lng],
      zoom: 6,
      zoomControl: true,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
      maxZoom: 18,
    }).addTo(map);

    mapRef.current = map;

    const markers = markersRef.current;
    markers.clear();

    for (const dest of DESTINATIONS) {
      const marker = L.marker([dest.lat, dest.lng], {
        icon: createPinIcon(dest.id === matchedInitial.id),
        title: dest.name,
      }).addTo(map);

      const popupHtml = `
        <div style="font-family: 'DM Sans', system-ui, sans-serif; min-width: 190px; max-width: 230px; line-height: 1.4;">
          <div style="font-weight: 700; font-size: 14px; color: #0f172a;">${escapeHtml(dest.name)}</div>
          <div style="font-size: 12px; color: #475569; margin-top: 2px;">${escapeHtml(dest.region)}, ${escapeHtml(dest.country)}</div>
          <div style="font-size: 12px; color: #0f766e; font-weight: 600; margin-top: 6px;">Best: ${escapeHtml(dest.bestTime)} · ${escapeHtml(formatINR(dest.estimatedCostInr))}</div>
          <a href="${escapeHtml(getDirectionsUrl(dest.lat, dest.lng))}" target="_blank" rel="noopener noreferrer" style="display: inline-block; margin-top: 8px; font-size: 12px; font-weight: 600; color: #0284c7; text-decoration: none;">
            Open Directions &rarr;
          </a>
        </div>
      `;
      marker.bindPopup(popupHtml);
      marker.on('click', () => {
        setSelected(dest);
      });
      markers.set(dest.id, marker);
    }

    // Ensure proper layout calculation after container mounts
    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 100);

    return () => {
      window.clearTimeout(resizeTimer);
      markers.clear();
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update active pin styles and pan smoothly when selected destination changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    for (const dest of DESTINATIONS) {
      const marker = markersRef.current.get(dest.id);
      if (!marker) continue;
      const isSelected = dest.id === selected.id;
      marker.setIcon(createPinIcon(isSelected));
      marker.setZIndexOffset(isSelected ? 1000 : 0);
    }

    map.flyTo([selected.lat, selected.lng], 9, { duration: 0.7 });
    const activeMarker = markersRef.current.get(selected.id);
    if (activeMarker) {
      activeMarker.openPopup();
    }
  }, [selected]);

  const handleResetView = () => {
    const map = mapRef.current;
    if (!map) return;
    const bounds = L.latLngBounds(DESTINATIONS.map((d) => [d.lat, d.lng] as [number, number]));
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 5 });
  };

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-10 space-y-6 animate-fade-up">
      <div className="pb-5 border-b border-slate-200 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-teal-700">Interactive Travel Map</p>
          <h1 className="mt-1 font-display font-bold text-2xl sm:text-3xl text-slate-900 tracking-tight">
            Explore destinations, highlights & stays
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleResetView}
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Compass className="w-3.5 h-3.5 text-sky-600" />
            View All Pins
          </button>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-fit">
            <button
              type="button"
              onClick={() => setPanelTab('attraction')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                panelTab === 'attraction' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Top Attractions
            </button>
            <button
              type="button"
              onClick={() => setPanelTab('hotel')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                panelTab === 'hotel' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Sample Stays
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Destination & Highlights Rail */}
        <aside className="lg:col-span-4 space-y-4 flex flex-col">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Filter destinations…"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/30"
            />
          </div>

          <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
            {filteredDestinations.map((dest) => {
              const isSelected = selected.id === dest.id;
              return (
                <button
                  key={dest.id}
                  type="button"
                  onClick={() => setSelected(dest)}
                  className={`w-full text-left px-4 py-3 rounded-xl border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-sky-50 border-sky-300 text-slate-900'
                      : 'bg-white border-slate-200 hover:border-sky-200 text-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm">{dest.name}</span>
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                      {dest.country}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {dest.region} · {dest.bestTime}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Curated Attractions / Stays Panel */}
          <div className="flex-1 bg-slate-50 rounded-2xl border border-slate-200 p-4 space-y-3 flex flex-col">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display font-semibold text-sm text-slate-900 inline-flex items-center gap-1.5">
                {panelTab === 'attraction' ? (
                  <>
                    <Sparkles className="w-4 h-4 text-teal-600" />
                    Highlights · {selected.name}
                  </>
                ) : (
                  <>
                    <Hotel className="w-4 h-4 text-sky-600" />
                    Stays · {selected.name}
                  </>
                )}
              </h2>
              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                {selected.coordinatesLabel}
              </span>
            </div>

            {panelTab === 'attraction' ? (
              <div className="space-y-2 flex-1">
                <p className="text-xs text-slate-600 leading-relaxed">{selected.description}</p>
                <div className="space-y-1.5 pt-1">
                  {selected.attractions.map((place) => (
                    <div
                      key={place}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-slate-200 text-sm"
                    >
                      <span className="inline-flex items-center gap-2 font-medium text-slate-800">
                        <MapPin className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                        {place}
                      </span>
                      <a
                        href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(`${place}, ${selected.name}`)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] font-medium text-sky-700 hover:underline shrink-0 inline-flex items-center gap-0.5"
                      >
                        Locate <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-2 flex-1">
                {matchingHotels.length > 0 ? (
                  matchingHotels.map((h) => (
                    <div
                      key={h.id}
                      className="p-3 rounded-xl bg-white border border-slate-200 space-y-1"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-semibold text-sm text-slate-900 leading-snug">{h.name}</p>
                        <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums shrink-0">
                          {formatINR(h.pricePerNightInr)}/nt
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">
                        {h.neighborhood} · {h.rating.toFixed(1)} ★ ({h.reviewCount})
                      </p>
                      <p className="text-[11px] text-teal-700 font-medium">
                        {h.facilities.slice(0, 3).join(' · ')}
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-600 bg-white border border-slate-200 rounded-xl p-3">
                    No featured sample stay is pinned for {selected.name} yet. Estimated trip cost starts around{' '}
                    <span className="font-mono font-semibold text-slate-900">
                      {formatINR(selected.estimatedCostInr)}
                    </span>{' '}
                    for {selected.recommendedDays} days.
                  </p>
                )}
              </div>
            )}

            <div className="pt-2 space-y-2">
              <a
                href={getDirectionsUrl(selected.lat, selected.lng)}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Navigation className="w-3.5 h-3.5" />
                Open Directions to {selected.name}
              </a>
              <a
                href={getOsmViewUrl(selected.lat, selected.lng)}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                View Area on OpenStreetMap
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </aside>

        {/* Right Interactive OpenStreetMap Viewport */}
        <div className="lg:col-span-8 rounded-3xl overflow-hidden border border-slate-200 bg-sky-50 min-h-[540px] h-[580px] relative z-0">
          <div ref={mapContainerRef} className="w-full h-full" />
        </div>
      </div>
    </div>
  );
}
