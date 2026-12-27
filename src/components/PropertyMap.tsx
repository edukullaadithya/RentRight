import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { useNavigate } from 'react-router-dom';
import type { Property } from '../types';
import { cityCenter, INDIA_CENTER, type Coords } from '../lib/geo';
import { compactRupees, typeLabel } from '../lib/format';
import { cn } from '../lib/format';

interface PropertyMapProps {
  properties: Property[];
  focusCity?: string;
  activeId?: string;
  userCenter?: Coords | null;
  radiusKm?: number | null;
  adminLinks?: boolean;
  heightClass?: string;
  className?: string;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function PropertyMap({
  properties,
  focusCity,
  activeId,
  userCenter,
  radiusKm,
  adminLinks = false,
  heightClass = 'h-[420px]',
  className,
}: PropertyMapProps) {
  const mapEl = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const navigate = useNavigate();
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;

  useEffect(() => {
    if (!mapEl.current || mapRef.current) return;
    const center = focusCity ? cityCenter(focusCity) : INDIA_CENTER;
    const map = L.map(mapEl.current, {
      center: [center.lat, center.lng],
      zoom: focusCity ? 12 : 5,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const bounds: [number, number][] = [];

    if (userCenter) {
      bounds.push([userCenter.lat, userCenter.lng]);
      L.circleMarker([userCenter.lat, userCenter.lng], {
        radius: 8,
        color: '#ffffff',
        weight: 2.5,
        fillColor: '#2b4a3c',
        fillOpacity: 1,
      })
        .bindTooltip('Your location')
        .addTo(group);

      if (radiusKm && radiusKm > 0) {
        L.circle([userCenter.lat, userCenter.lng], {
          radius: radiusKm * 1000,
          color: '#2b4a3c',
          weight: 1.5,
          fillColor: '#2b4a3c',
          fillOpacity: 0.08,
        }).addTo(group);
      }
    }

    const located = properties.filter(
      (p) => typeof p.latitude === 'number' && typeof p.longitude === 'number',
    );

    located.forEach((p) => {
      const lat = p.latitude!;
      const lng = p.longitude!;
      bounds.push([lat, lng]);

      const icon = L.divIcon({
        className: 'rr-price-pin',
        html: `<div class="rr-price-badge${p.id === activeId ? ' is-active' : ''}">${escapeHtml(compactRupees(p.rent))}</div>`,
        iconSize: [72, 28],
        iconAnchor: [36, 14],
      });

      const targetPath = adminLinks ? `/admin/listings/${p.id}` : `/property/${p.id}`;
      const img = p.images[0]
        ? `<img src="${escapeHtml(p.images[0])}" alt="" style="width:100%;height:110px;object-fit:cover;display:block;" />`
        : '';

      const popupHtml = `
        <div style="width:230px;font-family:var(--font-sans);color:#17201c;">
          ${img}
          <div style="padding:10px 12px;">
            <div style="font-size:11px;font-weight:600;color:#2b4a3c;">${escapeHtml(typeLabel(p.type))}</div>
            <div style="margin-top:2px;font-weight:600;font-size:13px;line-height:1.3;">${escapeHtml(p.title)}</div>
            <div style="margin-top:2px;font-size:12px;color:#5f6b64;">${escapeHtml(p.locality)}, ${escapeHtml(p.city)}</div>
            <div style="margin-top:8px;display:flex;align-items:center;justify-content:space-between;">
              <span style="font-weight:700;font-size:14px;">₹${p.rent.toLocaleString('en-IN')}<span style="font-weight:400;font-size:11px;color:#5f6b64;">/mo</span></span>
              <a href="${targetPath}" data-rr-link="${targetPath}" style="font-size:12px;font-weight:600;color:#2b4a3c;text-decoration:underline;">${adminLinks ? 'Edit' : 'View'}</a>
            </div>
          </div>
        </div>
      `;

      const marker = L.marker([lat, lng], { icon }).addTo(group);
      marker.bindPopup(popupHtml);
      marker.on('popupopen', (ev) => {
        const el = ev.popup.getElement();
        const link = el?.querySelector<HTMLAnchorElement>('[data-rr-link]');
        if (link) {
          link.onclick = (e) => {
            e.preventDefault();
            navigateRef.current(targetPath);
          };
        }
      });
    });

    if (bounds.length === 1) {
      map.setView(bounds[0], 15);
    } else if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [44, 44], maxZoom: 15 });
    } else {
      const c = focusCity ? cityCenter(focusCity) : INDIA_CENTER;
      map.setView([c.lat, c.lng], focusCity ? 12 : 5);
    }
  }, [properties, focusCity, activeId, userCenter, radiusKm, adminLinks]);

  return (
    <div className={cn('overflow-hidden rounded-2xl border border-mist bg-paper-2', className)}>
      <div ref={mapEl} className={cn('w-full', heightClass)} />
    </div>
  );
}
