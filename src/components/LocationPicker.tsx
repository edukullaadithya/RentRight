import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { LocateFixed, MapPin, Search, X } from 'lucide-react';
import { cityCenter, geocodeAddress, reverseGeocode, type GeocodeResult } from '../lib/geo';
import { Button } from './ui/Button';
import { Input } from './ui/Field';

interface LocationPickerProps {
  city: string;
  address: string;
  latitude?: number;
  longitude?: number;
  onChange: (patch: { latitude?: number; longitude?: number; address?: string; city?: string; locality?: string }) => void;
}

export function LocationPicker({ city, address, latitude, longitude, onChange }: LocationPickerProps) {
  const mapEl = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const [query, setQuery] = useState(address || '');
  const [results, setResults] = useState<GeocodeResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');

  const hasCoords = typeof latitude === 'number' && typeof longitude === 'number';
  const fallback = cityCenter(city);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapEl.current || mapRef.current) return;
    const center: [number, number] = hasCoords ? [latitude!, longitude!] : [fallback.lat, fallback.lng];
    const map = L.map(mapEl.current, { center, zoom: hasCoords ? 15 : 12, scrollWheelZoom: true });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    map.on('click', async (e: L.LeafletMouseEvent) => {
      const lat = Number(e.latlng.lat.toFixed(6));
      const lng = Number(e.latlng.lng.toFixed(6));
      onChangeRef.current({ latitude: lat, longitude: lng });
      const rev = await reverseGeocode(lat, lng).catch(() => null);
      if (rev?.displayName) {
        setQuery(rev.displayName);
        onChangeRef.current({ latitude: lat, longitude: lng, address: rev.displayName });
      }
    });

    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync draggable marker with coordinates
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (typeof latitude === 'number' && typeof longitude === 'number') {
      const pos: [number, number] = [latitude, longitude];
      if (!markerRef.current) {
        const icon = L.divIcon({
          className: 'rr-price-pin',
          html: '<div class="rr-pin-dot"></div>',
          iconSize: [22, 22],
          iconAnchor: [11, 11],
        });
        const marker = L.marker(pos, { draggable: true, icon }).addTo(map);
        marker.on('dragend', async () => {
          const ll = marker.getLatLng();
          const lat = Number(ll.lat.toFixed(6));
          const lng = Number(ll.lng.toFixed(6));
          onChangeRef.current({ latitude: lat, longitude: lng });
          const rev = await reverseGeocode(lat, lng).catch(() => null);
          if (rev?.displayName) {
            setQuery(rev.displayName);
            onChangeRef.current({ latitude: lat, longitude: lng, address: rev.displayName });
          }
        });
        markerRef.current = marker;
      } else {
        markerRef.current.setLatLng(pos);
      }
      map.setView(pos, Math.max(map.getZoom(), 14), { animate: true });
    } else if (markerRef.current) {
      markerRef.current.remove();
      markerRef.current = null;
    }
  }, [latitude, longitude]);

  // Recenter on city change when no pin is placed yet
  useEffect(() => {
    const map = mapRef.current;
    if (!map || hasCoords) return;
    const c = cityCenter(city);
    map.setView([c.lat, c.lng], city ? 12 : 5);
  }, [city, hasCoords]);

  const handleSearch = async () => {
    if (!query.trim()) return;
    setSearching(true);
    setSearchError('');
    try {
      const list = await geocodeAddress(query);
      setResults(list);
      if (!list.length) setSearchError('No matching places found. Try adding the city name or click directly on the map.');
    } catch (err) {
      setSearchError((err as Error).message);
    } finally {
      setSearching(false);
    }
  };

  const selectResult = (r: GeocodeResult) => {
    const lat = Number(r.lat.toFixed(6));
    const lng = Number(r.lng.toFixed(6));
    setQuery(r.displayName);
    setResults([]);
    onChange({
      latitude: lat,
      longitude: lng,
      address: r.displayName,
      ...(r.locality ? { locality: r.locality } : {}),
    });
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setSearchError('Geolocation is not supported in your browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        onChange({ latitude: lat, longitude: lng });
        const rev = await reverseGeocode(lat, lng).catch(() => null);
        if (rev?.displayName) {
          setQuery(rev.displayName);
          onChange({ latitude: lat, longitude: lng, address: rev.displayName });
        }
      },
      () => setSearchError('Could not access your location. Allow location permission or click on the map.'),
    );
  };

  return (
    <div className="sm:col-span-2 flex flex-col gap-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-stone" />
          <Input
            className="pl-10"
            placeholder="Search street, landmark, or area on OpenStreetMap"
            aria-label="Search property address"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleSearch();
              }
            }}
          />
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => void handleSearch()} disabled={searching || !query.trim()}>
            {searching ? 'Searching…' : 'Find on map'}
          </Button>
          <Button variant="ghost" onClick={useMyLocation} title="Use my current location">
            <LocateFixed className="size-4" />
            <span className="hidden sm:inline">My location</span>
          </Button>
        </div>
      </div>

      {searchError && <p className="text-[13px] text-rust">{searchError}</p>}

      {results.length > 0 && (
        <ul className="divide-y divide-mist overflow-hidden rounded-xl border border-mist bg-white text-sm shadow-sm">
          {results.map((r, idx) => (
            <li key={`${r.lat}-${r.lng}-${idx}`}>
              <button
                type="button"
                onClick={() => selectResult(r)}
                className="flex w-full items-start gap-2.5 px-4 py-2.5 text-left hover:bg-forest-soft/60"
              >
                <MapPin className="mt-0.5 size-4 shrink-0 text-forest" />
                <span className="line-clamp-2 text-ink">{r.displayName}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="overflow-hidden rounded-2xl border border-mist bg-paper-2">
        <div ref={mapEl} className="h-[300px] w-full" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-stone">
        <span>
          {hasCoords
            ? `Pinned at ${latitude!.toFixed(5)}, ${longitude!.toFixed(5)} — drag the marker or click anywhere to adjust.`
            : 'Click anywhere on the map or search an address above to pin this property.'}
        </span>
        {hasCoords && (
          <button
            type="button"
            onClick={() => onChange({ latitude: undefined, longitude: undefined })}
            className="inline-flex items-center gap-1 font-medium text-rust hover:underline"
          >
            <X className="size-3.5" />Clear pin
          </button>
        )}
      </div>
    </div>
  );
}
