import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Check,
  Copy,
  Crosshair,
  ExternalLink,
  Mail,
  Maximize2,
  MessageCircle,
  Navigation,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Search,
  Share2,
  X,
} from 'lucide-react';
import type { Customer, CustomerStatus, MessageTemplate } from '../types/customer';
import { REGION_PRESETS, STATUS_LABELS } from '../data/seedData';
import {
  buildDirectionsUrl,
  buildShareLocationText,
  buildShareLocationWhatsAppUrl,
  buildWhatsAppUrl,
  formatPhoneDisplay,
  formatWebsiteDisplay,
  normalizeWebsiteUrl,
} from '../utils/messaging';

interface CustomerMapViewProps {
  customers: Customer[];
  templates: MessageTemplate[];
  activeTemplateId: string;
  focusedCustomerId: string | null;
  onClearFocus: () => void;
  initialRegionId?: string | null;
  onClearInitialRegion?: () => void;
  onSelectEdit: (customer: Customer) => void;
  onLogContact: (customerId: string, channel: 'WhatsApp' | 'Emel') => void;
  onOpenEmail: (customer: Customer) => void;
  onNotify: (message: string) => void;
  isAdmin: boolean;
  pickingLocation: boolean;
  onPickLocation: (coords: { lat: number; lng: number }) => void;
  onCancelPickLocation: () => void;
}

const PIN_STYLES: Record<
  CustomerStatus,
  { background: string; borderColor: string; labelClass: string }
> = {
  aktif: {
    background: '#15803D',
    borderColor: '#14532D',
    labelClass: 'text-emerald-700',
  },
  susulan: {
    background: '#D97706',
    borderColor: '#92400E',
    labelClass: 'text-amber-700',
  },
  prospek: {
    background: '#0E7490',
    borderColor: '#155E75',
    labelClass: 'text-cyan-700',
  },
};

const DEFAULT_CENTER: [number, number] = [4.2105, 108.9758];
const DEFAULT_ZOOM = 6;

function createPinIcon(status: CustomerStatus, isSelected: boolean): L.DivIcon {
  const style = PIN_STYLES[status];
  const width = isSelected ? 34 : 26;
  const height = isSelected ? 44 : 34;
  const stroke = isSelected ? '#0F172A' : style.borderColor;
  const strokeWidth = isSelected ? 2.2 : 1.5;

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 28 36" fill="none" style="filter: drop-shadow(0 3px 6px rgba(15,23,42,0.32)); display:block;">
      <path d="M14 1.5C7.1 1.5 1.5 7.1 1.5 14C1.5 23.4 14 34.5 14 34.5C14 34.5 26.5 23.4 26.5 14C26.5 7.1 20.9 1.5 14 1.5Z" fill="${style.background}" stroke="${stroke}" stroke-width="${strokeWidth}"/>
      <circle cx="14" cy="14" r="5" fill="#FFFFFF"/>
    </svg>
  `;

  return L.divIcon({
    className: 'autopro-map-pin',
    html: svg,
    iconSize: [width, height],
    iconAnchor: [width / 2, height - 1],
  });
}

function escapeTooltipText(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export const CustomerMapView: React.FC<CustomerMapViewProps> = ({
  customers,
  templates,
  activeTemplateId,
  focusedCustomerId,
  onClearFocus,
  initialRegionId,
  onClearInitialRegion,
  onSelectEdit,
  onLogContact,
  onOpenEmail,
  onNotify,
  isAdmin,
  pickingLocation,
  onPickLocation,
  onCancelPickLocation,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | CustomerStatus>('all');
  const [selectedId, setSelectedId] = useState<string | null>(focusedCustomerId);
  const [activeRegionId, setActiveRegionId] = useState('all');
  const [listPanelOpen, setListPanelOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [shareOpen, setShareOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const pickingLocationRef = useRef(pickingLocation);
  const onPickLocationRef = useRef(onPickLocation);

  pickingLocationRef.current = pickingLocation;
  onPickLocationRef.current = onPickLocation;

  useEffect(() => {
    setShareOpen(false);
    setCopied(false);
  }, [selectedId]);

  useEffect(() => {
    if (focusedCustomerId) {
      setSelectedId(focusedCustomerId);
      onClearFocus();
    }
  }, [focusedCustomerId, onClearFocus]);

  const activeTemplate = useMemo(
    () => templates.find((t) => t.id === activeTemplateId) || templates[0],
    [templates, activeTemplateId]
  );

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return customers.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.company.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.website.toLowerCase().includes(q) ||
        c.notes.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q) ||
        c.state.toLowerCase().includes(q)
      );
    });
  }, [customers, searchQuery, statusFilter]);

  const selectedCustomer = useMemo(
    () => filteredCustomers.find((c) => c.id === selectedId) || null,
    [filteredCustomers, selectedId]
  );

  // Initialize Leaflet map once with free OpenStreetMap tiles (zero API key required)
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapRef.current) return;

    const map = L.map(container, {
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      zoomControl: false,
      scrollWheelZoom: true,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>',
    }).addTo(map);

    const markersLayer = L.layerGroup().addTo(map);

    map.on('click', (ev: L.LeafletMouseEvent) => {
      if (pickingLocationRef.current) {
        onPickLocationRef.current({
          lat: Number(ev.latlng.lat.toFixed(6)),
          lng: Number(ev.latlng.lng.toFixed(6)),
        });
      } else {
        setSelectedId(null);
      }
    });

    mapRef.current = map;
    markersLayerRef.current = markersLayer;

    // Ensure accurate size after initial layout paint
    const timer = window.setTimeout(() => map.invalidateSize(), 120);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  // Re-measure map canvas whenever the side directory panel opens/closes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const timer = window.setTimeout(() => map.invalidateSize(), 150);
    return () => window.clearTimeout(timer);
  }, [listPanelOpen]);

  // Apply initial region preset when routed from Halaman Utama
  useEffect(() => {
    if (!initialRegionId) return;
    const preset = REGION_PRESETS.find((p) => p.id === initialRegionId);
    const map = mapRef.current;
    if (preset && map) {
      setActiveRegionId(preset.id);
      setSelectedId(null);
      map.flyTo([preset.center.lat, preset.center.lng], preset.zoom, { duration: 0.6 });
    }
    onClearInitialRegion?.();
  }, [initialRegionId, onClearInitialRegion]);

  // Sync status-colored markers whenever filtered customers or selection changes
  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    filteredCustomers.forEach((customer) => {
      if (typeof customer.lat !== 'number' || typeof customer.lng !== 'number') return;
      if (Number.isNaN(customer.lat) || Number.isNaN(customer.lng)) return;

      const isSelected = customer.id === selectedId;
      const marker = L.marker([customer.lat, customer.lng], {
        icon: createPinIcon(customer.status, isSelected),
        zIndexOffset: isSelected ? 1000 : 0,
        title: `${customer.name} — ${customer.company}`,
      });

      marker.bindTooltip(escapeTooltipText(customer.name), {
        direction: 'top',
        offset: [0, isSelected ? -42 : -32],
        opacity: 0.94,
      });

      marker.on('click', (ev) => {
        L.DomEvent.stopPropagation(ev);
        if (pickingLocationRef.current) {
          onPickLocationRef.current({
            lat: Number(customer.lat.toFixed(6)),
            lng: Number(customer.lng.toFixed(6)),
          });
          return;
        }
        setSelectedId(customer.id);
      });

      marker.addTo(layer);
    });
  }, [filteredCustomers, selectedId]);

  // Smoothly focus selected member pin
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedCustomer) return;
    const currentZoom = map.getZoom();
    map.flyTo([selectedCustomer.lat, selectedCustomer.lng], Math.max(currentZoom, 13), {
      duration: 0.55,
    });
  }, [selectedCustomer]);

  const handleSelectRegion = (
    regionId: string,
    center: { lat: number; lng: number },
    zoom: number
  ) => {
    setActiveRegionId(regionId);
    setSelectedId(null);
    mapRef.current?.flyTo([center.lat, center.lng], zoom, { duration: 0.55 });
  };

  const handleFitAll = () => {
    setSelectedId(null);
    setActiveRegionId('all');
    const map = mapRef.current;
    if (!map || filteredCustomers.length === 0) return;

    if (filteredCustomers.length === 1) {
      map.flyTo([filteredCustomers[0].lat, filteredCustomers[0].lng], 13, { duration: 0.55 });
      return;
    }

    const bounds = L.latLngBounds(
      filteredCustomers.map((c) => [c.lat, c.lng] as [number, number])
    );
    map.fitBounds(bounds, { padding: [56, 56], maxZoom: 14 });
  };

  const copyTextFallback = (text: string) => {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    document.body.removeChild(textarea);
  };

  const handleCopyLocation = async (customer: Customer) => {
    const text = buildShareLocationText(customer);
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        copyTextFallback(text);
      }
      setCopied(true);
      onNotify(`Maklumat & pautan lokasi ${customer.name} telah disalin.`);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      copyTextFallback(text);
      setCopied(true);
      onNotify(`Maklumat & pautan lokasi ${customer.name} telah disalin.`);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleNativeShare = async (customer: Customer) => {
    const text = buildShareLocationText(customer);
    const directionsUrl = buildDirectionsUrl(customer);
    try {
      await navigator.share({
        title: `Lokasi: ${customer.name}`,
        text,
        url: directionsUrl,
      });
    } catch {
      // User dismissed share sheet
    }
  };

  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  return (
    <div className="flex flex-col lg:flex-row bg-white border border-slate-200 rounded-xl overflow-hidden h-full min-h-[480px] lg:min-h-[560px]">
      {/* Left directory panel */}
      {listPanelOpen && (
        <div className="w-full lg:w-[340px] shrink-0 flex flex-col border-b lg:border-b-0 lg:border-r border-slate-200 max-h-[46%] lg:max-h-full">
          <div className="p-4 border-b border-slate-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="font-display text-sm font-semibold text-slate-900 truncate">
                  Lokasi Ahli
                </h2>
                <span className="text-xs text-slate-500 tabular-nums whitespace-nowrap shrink-0">
                  {filteredCustomers.length} pin
                </span>
              </div>
              <button
                type="button"
                onClick={() => setListPanelOpen(false)}
                title="Sembunyikan senarai lokasi"
                aria-label="Sembunyikan senarai lokasi"
                className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors shrink-0 cursor-pointer"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            </div>

            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari bandar, negeri, nama..."
                aria-label="Cari lokasi ahli"
                className="w-full h-10 sm:h-9 pl-9 pr-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-cyan-700 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-lg">
                {(
                  [
                    { value: 'all', label: 'Semua' },
                    { value: 'aktif', label: 'Aktif' },
                    { value: 'susulan', label: 'Susulan' },
                    { value: 'prospek', label: 'Prospek' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.value}
                    type="button"
                    onClick={() => setStatusFilter(tab.value)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      statusFilter === tab.value
                        ? 'bg-white text-cyan-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleFitAll}
                title="Paparkan semua pin ahli"
                aria-label="Paparkan semua pin ahli"
                className="h-9 w-9 sm:h-8 sm:w-8 inline-flex items-center justify-center rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 transition-colors shrink-0 cursor-pointer"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Scrollable member list */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-200/80">
            {filteredCustomers.length > 0 ? (
              filteredCustomers.map((c) => {
                const isSelected = c.id === selectedId;
                const style = PIN_STYLES[c.status];
                return (
                  <div
                    key={c.id}
                    className={`px-4 py-3 transition-colors ${
                      isSelected ? 'bg-cyan-50/75' : 'hover:bg-slate-50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(c.id);
                        if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                          setListPanelOpen(false);
                        }
                      }}
                      className="w-full text-left cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-medium text-slate-900 truncate">
                          {c.name}
                        </span>
                        <span
                          className={`text-[11px] font-semibold whitespace-nowrap shrink-0 ${style.labelClass}`}
                        >
                          {STATUS_LABELS[c.status]}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 truncate">
                        {c.company}
                        <span aria-hidden="true"> · </span>
                        {c.city}, {c.state}
                      </p>
                    </button>

                    <div className="mt-2 flex items-center gap-3 text-xs">
                      <a
                        href={buildWhatsAppUrl(c, activeTemplate)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => onLogContact(c.id, 'WhatsApp')}
                        className="inline-flex items-center gap-1 font-medium text-emerald-700 hover:text-emerald-800"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span>WhatsApp</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => onOpenEmail(c)}
                        className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                      >
                        <Mail className="h-3.5 w-3.5" />
                        <span>Emel</span>
                      </button>
                      <a
                        href={buildDirectionsUrl(c)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-cyan-700 hover:text-cyan-800 ml-auto"
                      >
                        <Navigation className="h-3 w-3" />
                        <span>Laluan</span>
                      </a>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="p-6 text-center text-sm text-slate-500">
                Tiada ahli sepadan untuk dipaparkan di peta.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Right OpenStreetMap Canvas (Leaflet — 100% Free, Zero API Key) */}
      <div className="relative flex-1 min-h-[340px] bg-slate-100 isolate">
        <div
          ref={mapContainerRef}
          className={`w-full h-full z-0 ${pickingLocation ? 'cursor-crosshair' : ''}`}
          aria-label="Peta interaktif lokasi ahli Autopro"
        />

        {/* Floating region jump toolbar */}
        <div className="absolute top-3 left-3 right-3 z-20 flex items-center justify-between gap-2 pointer-events-none">
          <div className="pointer-events-auto flex items-center gap-2 min-w-0 max-w-full overflow-x-auto no-scrollbar">
            {!listPanelOpen && (
              <button
                type="button"
                onClick={() => setListPanelOpen(true)}
                className="h-[36px] inline-flex items-center gap-1.5 px-3 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg shadow-sm text-xs font-medium text-slate-800 hover:bg-cyan-50/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <PanelLeftOpen className="h-3.5 w-3.5 text-cyan-700" />
                <span>Senarai</span>
                <span className="font-mono text-slate-500 tabular-nums">
                  ({filteredCustomers.length})
                </span>
              </button>
            )}

            <div className="inline-flex flex-nowrap items-center gap-1 p-1 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg shadow-sm shrink-0">
              {REGION_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectRegion(preset.id, preset.center, preset.zoom)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeRegionId === preset.id
                      ? 'bg-cyan-700 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Map pin color legend */}
          <div className="pointer-events-auto hidden xl:flex items-center gap-3 px-3 py-1.5 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg shadow-sm text-xs text-slate-600 shrink-0">
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-700" aria-hidden="true" />
              Aktif
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-600" aria-hidden="true" />
              Susulan
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="h-2.5 w-2.5 rounded-full bg-cyan-700" aria-hidden="true" />
              Prospek
            </span>
          </div>
        </div>

        {/* Selected pin detail card (native React UI for reliable WhatsApp/Email/Share actions) */}
        {selectedCustomer && !pickingLocation && (
          <div className="absolute bottom-3 left-3 right-3 sm:right-auto sm:w-[320px] z-30 bg-white border border-slate-200 rounded-xl shadow-lg p-3.5 text-slate-900">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-slate-900 truncate">
                  {selectedCustomer.name}
                </p>
                <p className="text-xs text-slate-500 mt-0.5 truncate">
                  {selectedCustomer.company}
                  <span aria-hidden="true"> · </span>
                  <span
                    className={`font-semibold ${PIN_STYLES[selectedCustomer.status].labelClass}`}
                  >
                    {STATUS_LABELS[selectedCustomer.status]}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label="Tutup maklumat"
                className="p-1 -mr-1 -mt-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-2.5 pt-2.5 border-t border-slate-200 space-y-1 text-xs text-slate-600">
              <p className="font-mono text-slate-800 tabular-nums">
                {formatPhoneDisplay(selectedCustomer.phone)}
              </p>
              {selectedCustomer.email && (
                <p className="truncate text-slate-600">{selectedCustomer.email}</p>
              )}
              <p className="leading-snug text-slate-500">
                {selectedCustomer.address}, {selectedCustomer.city}, {selectedCustomer.state}
              </p>
              {selectedCustomer.notes && (
                <p className="pt-1 text-slate-600 leading-snug line-clamp-2">
                  {selectedCustomer.notes}
                </p>
              )}
            </div>

            {/* Primary 1-click actions: WhatsApp, Email, Website */}
            <div className="mt-3 grid grid-cols-2 gap-1.5">
              <a
                href={buildWhatsAppUrl(selectedCustomer, activeTemplate)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => onLogContact(selectedCustomer.id, 'WhatsApp')}
                className="h-8 inline-flex items-center justify-center gap-1.5 rounded-md text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 transition-colors"
              >
                <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                <span>WhatsApp</span>
              </a>

              <button
                type="button"
                onClick={() => onOpenEmail(selectedCustomer)}
                className="h-8 inline-flex items-center justify-center gap-1.5 rounded-md text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
              >
                <Mail className="h-3.5 w-3.5 shrink-0" />
                <span>Emel</span>
              </button>
            </div>

            {normalizeWebsiteUrl(selectedCustomer.website) && (
              <a
                href={normalizeWebsiteUrl(selectedCustomer.website)}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1.5 h-9 sm:h-8 w-full inline-flex items-center justify-center gap-1.5 rounded-md text-xs font-medium text-cyan-800 bg-cyan-50 hover:bg-cyan-100 border border-cyan-200/70 transition-colors px-2"
              >
                <span className="truncate">{formatWebsiteDisplay(selectedCustomer.website)}</span>
                <ExternalLink className="h-3 w-3 shrink-0" />
              </a>
            )}

            {/* Share location drawer for sending Google Maps directions */}
            {shareOpen && (
              <div className="mt-2.5 p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-700">
                    Kongsi Lokasi &amp; Arah Laluan
                  </span>
                  <button
                    type="button"
                    onClick={() => setShareOpen(false)}
                    aria-label="Tutup pilihan kongsi"
                    className="text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-1.5">
                  <a
                    href={buildShareLocationWhatsAppUrl(selectedCustomer)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-8 inline-flex items-center justify-center gap-1.5 rounded-md text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-colors"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>Kongsi melalui WhatsApp</span>
                  </a>

                  <div className={`grid gap-1.5 ${canNativeShare ? 'grid-cols-2' : 'grid-cols-1'}`}>
                    <button
                      type="button"
                      onClick={() => handleCopyLocation(selectedCustomer)}
                      className="h-8 inline-flex items-center justify-center gap-1.5 rounded-md text-xs font-medium text-slate-800 bg-white hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer"
                    >
                      {copied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-700" />
                          <span className="text-emerald-700">Disalin!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5 text-slate-500" />
                          <span>Salin Maklumat</span>
                        </>
                      )}
                    </button>

                    {canNativeShare && (
                      <button
                        type="button"
                        onClick={() => handleNativeShare(selectedCustomer)}
                        className="h-8 inline-flex items-center justify-center gap-1.5 rounded-md text-xs font-medium text-slate-800 bg-white hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer"
                      >
                        <Share2 className="h-3.5 w-3.5 text-slate-500" />
                        <span>Kongsi Lain</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Footer actions: Google Maps Directions (free, no API), Share, Edit */}
            <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
              <a
                href={buildDirectionsUrl(selectedCustomer)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-cyan-700 hover:text-cyan-800 whitespace-nowrap"
              >
                <Navigation className="h-3.5 w-3.5" />
                <span>Arah Google Maps</span>
              </a>

              <button
                type="button"
                onClick={() => setShareOpen((prev) => !prev)}
                className={`inline-flex items-center gap-1 font-medium whitespace-nowrap cursor-pointer ${
                  shareOpen ? 'text-slate-900' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>Kongsi</span>
              </button>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => onSelectEdit(selectedCustomer)}
                  className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap cursor-pointer"
                >
                  <Pencil className="h-3 w-3" />
                  <span>Sunting</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Location picker helper banner */}
        {pickingLocation && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-3 px-4 py-2.5 bg-slate-900 text-white rounded-lg shadow-lg text-xs sm:text-sm max-w-[92%]">
            <Crosshair className="h-4 w-4 text-cyan-300 shrink-0" />
            <span className="truncate">
              Klik mana-mana titik pada peta untuk menetapkan lokasi ahli.
            </span>
            <button
              type="button"
              onClick={onCancelPickLocation}
              className="px-2.5 py-1 rounded bg-white/15 hover:bg-white/25 text-xs font-medium whitespace-nowrap cursor-pointer shrink-0"
            >
              Batal
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
