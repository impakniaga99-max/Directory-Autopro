import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APILoadingStatus,
  InfoWindow,
  Map as GoogleMap,
  type MapMouseEvent,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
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
  { background: string; borderColor: string; glyphColor: string; labelClass: string }
> = {
  aktif: {
    background: '#15803D',
    borderColor: '#14532D',
    glyphColor: '#FFFFFF',
    labelClass: 'text-emerald-700',
  },
  susulan: {
    background: '#D97706',
    borderColor: '#92400E',
    glyphColor: '#FFFFFF',
    labelClass: 'text-amber-700',
  },
  prospek: {
    background: '#1D4ED8',
    borderColor: '#1E3A8A',
    glyphColor: '#FFFFFF',
    labelClass: 'text-blue-700',
  },
};

const DEFAULT_CENTER = { lat: 4.2105, lng: 108.9758 };
const DEFAULT_ZOOM = 6;

interface CustomerPinMarkerProps {
  customer: Customer;
  isSelected: boolean;
  activeTemplate: MessageTemplate;
  onSelect: (customerId: string) => void;
  onCloseInfo: () => void;
  onEdit: (customer: Customer) => void;
  onLogContact: (customerId: string, channel: 'WhatsApp' | 'Emel') => void;
  onOpenEmail: (customer: Customer) => void;
  onNotify: (message: string) => void;
  isAdmin: boolean;
}

const CustomerPinMarker: React.FC<CustomerPinMarkerProps> = ({
  customer,
  isSelected,
  activeTemplate,
  onSelect,
  onCloseInfo,
  onEdit,
  onLogContact,
  onOpenEmail,
  onNotify,
  isAdmin,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [shareOpen, setShareOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const pinStyle = PIN_STYLES[customer.status];

  useEffect(() => {
    if (!isSelected) {
      setShareOpen(false);
      setCopied(false);
    }
  }, [isSelected]);

  const handleClick = useCallback(() => {
    onSelect(customer.id);
  }, [customer.id, onSelect]);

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

  const handleCopyLocation = async () => {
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

  const handleNativeShare = async () => {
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
  const websiteUrl = normalizeWebsiteUrl(customer.website);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: customer.lat, lng: customer.lng }}
        title={`${customer.name} — ${customer.company}`}
        onClick={handleClick}
        zIndex={isSelected ? 20 : 1}
      >
        <Pin
          background={pinStyle.background}
          borderColor={isSelected ? '#0F172A' : pinStyle.borderColor}
          glyphColor={pinStyle.glyphColor}
          scale={isSelected ? 1.28 : 1.0}
        />
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow
          anchor={marker}
          onCloseClick={onCloseInfo}
          maxWidth={310}
          headerDisabled
        >
          <div className="p-1 text-slate-900 font-sans min-w-[260px]">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-slate-900 truncate">
                  {customer.name}
                </p>
                <p className="text-xs text-slate-500 mt-0.5 truncate">
                  {customer.company}
                  <span aria-hidden="true"> · </span>
                  <span className={`font-semibold ${pinStyle.labelClass}`}>
                    {STATUS_LABELS[customer.status]}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseInfo}
                aria-label="Tutup maklumat"
                className="p-1 -mr-1 -mt-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-2.5 pt-2.5 border-t border-slate-200 space-y-1 text-xs text-slate-600">
              <p className="font-mono text-slate-800 tabular-nums">
                {formatPhoneDisplay(customer.phone)}
              </p>
              {customer.email && (
                <p className="truncate text-slate-600">{customer.email}</p>
              )}
              <p className="leading-snug text-slate-500">
                {customer.address}, {customer.city}, {customer.state}
              </p>
              {customer.notes && (
                <p className="pt-1 text-slate-600 leading-snug line-clamp-2">
                  {customer.notes}
                </p>
              )}
            </div>

            {/* Primary 1-click actions: WhatsApp, Email, Website */}
            <div className="mt-3 grid grid-cols-2 gap-1.5">
              <a
                href={buildWhatsAppUrl(customer, activeTemplate)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => onLogContact(customer.id, 'WhatsApp')}
                className="h-8 inline-flex items-center justify-center gap-1.5 rounded-md text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 transition-colors"
              >
                <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                <span>WhatsApp</span>
              </a>

              <button
                type="button"
                onClick={() => onOpenEmail(customer)}
                className="h-8 inline-flex items-center justify-center gap-1.5 rounded-md text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
              >
                <Mail className="h-3.5 w-3.5 shrink-0" />
                <span>Emel</span>
              </button>
            </div>

            {websiteUrl && (
              <a
                href={websiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1.5 h-8 w-full inline-flex items-center justify-center gap-1.5 rounded-md text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200/70 transition-colors px-2"
              >
                <span className="truncate">{formatWebsiteDisplay(customer.website)}</span>
                <ExternalLink className="h-3 w-3 shrink-0" />
              </a>
            )}

            {/* Share location drawer for sending directions to others */}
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
                    href={buildShareLocationWhatsAppUrl(customer)}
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
                      onClick={handleCopyLocation}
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
                        onClick={handleNativeShare}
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

            {/* Footer actions: Directions, Share Location, Edit */}
            <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
              <a
                href={buildDirectionsUrl(customer)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
              >
                <Navigation className="h-3.5 w-3.5" />
                <span>Arah Laluan</span>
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
                  onClick={() => onEdit(customer)}
                  className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap cursor-pointer"
                >
                  <Pencil className="h-3 w-3" />
                  <span>Sunting</span>
                </button>
              )}
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

interface MapViewportControllerProps {
  selectedCustomer: Customer | null;
  regionTarget: { lat: number; lng: number; zoom: number; nonce: number } | null;
  fitBoundsNonce: number;
  filteredCustomers: Customer[];
}

const MapViewportController: React.FC<MapViewportControllerProps> = ({
  selectedCustomer,
  regionTarget,
  fitBoundsNonce,
  filteredCustomers,
}) => {
  const map = useMap();
  const coreLib = useMapsLibrary('core');
  const prevFitNonceRef = useRef(0);
  const prevRegionNonceRef = useRef(0);

  useEffect(() => {
    if (!map || !selectedCustomer) return;
    map.panTo({ lat: selectedCustomer.lat, lng: selectedCustomer.lng });
    const currentZoom = map.getZoom() ?? DEFAULT_ZOOM;
    if (currentZoom < 12) {
      map.setZoom(13);
    }
  }, [map, selectedCustomer]);

  useEffect(() => {
    if (!map || !regionTarget || regionTarget.nonce === prevRegionNonceRef.current) return;
    prevRegionNonceRef.current = regionTarget.nonce;
    map.panTo({ lat: regionTarget.lat, lng: regionTarget.lng });
    map.setZoom(regionTarget.zoom);
  }, [map, regionTarget]);

  useEffect(() => {
    if (
      !map ||
      !coreLib ||
      fitBoundsNonce === 0 ||
      fitBoundsNonce === prevFitNonceRef.current
    ) {
      return;
    }
    prevFitNonceRef.current = fitBoundsNonce;
    if (filteredCustomers.length === 0) return;

    if (filteredCustomers.length === 1) {
      map.panTo({ lat: filteredCustomers[0].lat, lng: filteredCustomers[0].lng });
      map.setZoom(13);
      return;
    }

    const bounds = new coreLib.LatLngBounds();
    filteredCustomers.forEach((c) => {
      bounds.extend({ lat: c.lat, lng: c.lng });
    });
    map.fitBounds(bounds, 64);
  }, [map, coreLib, fitBoundsNonce, filteredCustomers]);

  return null;
};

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
  const apiStatus = useApiLoadingStatus();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | CustomerStatus>('all');
  const [selectedId, setSelectedId] = useState<string | null>(focusedCustomerId);
  const [fitBoundsNonce, setFitBoundsNonce] = useState(0);
  const [regionTarget, setRegionTarget] = useState<{
    lat: number;
    lng: number;
    zoom: number;
    nonce: number;
  } | null>(null);
  const [activeRegionId, setActiveRegionId] = useState('all');
  const [listPanelOpen, setListPanelOpen] = useState(true);

  useEffect(() => {
    if (focusedCustomerId) {
      setSelectedId(focusedCustomerId);
      onClearFocus();
    }
  }, [focusedCustomerId, onClearFocus]);

  useEffect(() => {
    if (!initialRegionId) return;
    const preset = REGION_PRESETS.find((p) => p.id === initialRegionId);
    if (preset) {
      setActiveRegionId(preset.id);
      setSelectedId(null);
      setRegionTarget((prev) => ({
        lat: preset.center.lat,
        lng: preset.center.lng,
        zoom: preset.zoom,
        nonce: (prev?.nonce ?? 0) + 1,
      }));
    }
    onClearInitialRegion?.();
  }, [initialRegionId, onClearInitialRegion]);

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

  const handleSelectRegion = (regionId: string, center: { lat: number; lng: number }, zoom: number) => {
    setActiveRegionId(regionId);
    setSelectedId(null);
    setRegionTarget((prev) => ({
      lat: center.lat,
      lng: center.lng,
      zoom,
      nonce: (prev?.nonce ?? 0) + 1,
    }));
  };

  const handleFitAll = () => {
    setSelectedId(null);
    setActiveRegionId('all');
    setFitBoundsNonce((n) => n + 1);
  };

  const handleMapClick = useCallback(
    (ev: MapMouseEvent) => {
      if (pickingLocation && ev.detail.latLng) {
        onPickLocation({
          lat: Number(ev.detail.latLng.lat.toFixed(6)),
          lng: Number(ev.detail.latLng.lng.toFixed(6)),
        });
      }
    },
    [pickingLocation, onPickLocation]
  );

  const mapLoadError =
    apiStatus === APILoadingStatus.FAILED || apiStatus === APILoadingStatus.AUTH_FAILURE;

  return (
    <div className="flex flex-col lg:flex-row bg-white border border-slate-200 rounded-xl overflow-hidden h-[calc(100vh-140px)] min-h-[560px]">
      {/* Left directory panel */}
      {listPanelOpen && (
      <div className="w-full lg:w-[340px] shrink-0 flex flex-col border-b lg:border-b-0 lg:border-r border-slate-200 max-h-[42%] lg:max-h-full">
        <div className="p-4 border-b border-slate-200 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="font-display text-sm font-semibold text-slate-900 truncate">
                Lokasi Pelanggan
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
              aria-label="Cari lokasi pelanggan"
              className="w-full h-9 pl-9 pr-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-blue-600 focus:outline-none"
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
                      ? 'bg-white text-slate-900 shadow-xs'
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
              title="Paparkan semua pin pelanggan"
              aria-label="Paparkan semua pin pelanggan"
              className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 transition-colors shrink-0 cursor-pointer"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Scrollable customer list */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-200/80">
          {filteredCustomers.length > 0 ? (
            filteredCustomers.map((c) => {
              const isSelected = c.id === selectedId;
              const style = PIN_STYLES[c.status];
              return (
                <div
                  key={c.id}
                  className={`px-4 py-3 transition-colors ${
                    isSelected ? 'bg-blue-50/75' : 'hover:bg-slate-50'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedId(c.id)}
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
                      className="inline-flex items-center gap-1 font-medium text-blue-700 hover:text-blue-800 ml-auto"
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
              Tiada pelanggan sepadan untuk dipaparkan di peta.
            </div>
          )}
        </div>
      </div>
      )}

      {/* Right Google Maps Canvas */}
      <div className="relative flex-1 min-h-[340px] bg-slate-100">
        {/* Floating region jump toolbar */}
        <div className="absolute top-3 left-3 right-3 z-10 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
          <div className="pointer-events-auto flex flex-wrap items-center gap-2">
            {!listPanelOpen && (
              <button
                type="button"
                onClick={() => setListPanelOpen(true)}
                className="h-[34px] inline-flex items-center gap-1.5 px-3 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg shadow-sm text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <PanelLeftOpen className="h-3.5 w-3.5 text-slate-600" />
                <span>Senarai Lokasi</span>
                <span className="font-mono text-slate-500 tabular-nums">
                  ({filteredCustomers.length})
                </span>
              </button>
            )}

            <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg shadow-sm">
            {REGION_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectRegion(preset.id, preset.center, preset.zoom)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeRegionId === preset.id
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {preset.label}
              </button>
            ))}
            </div>
          </div>

          {/* Map pin color legend */}
          <div className="pointer-events-auto hidden xl:flex items-center gap-3 px-3 py-1.5 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg shadow-sm text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-700" aria-hidden="true" />
              Aktif
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-600" aria-hidden="true" />
              Susulan
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="h-2.5 w-2.5 rounded-full bg-blue-700" aria-hidden="true" />
              Prospek
            </span>
          </div>
        </div>

        {/* Location picker helper banner */}
        {pickingLocation && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-3 px-4 py-2.5 bg-slate-900 text-white rounded-lg shadow-lg text-xs sm:text-sm">
            <Crosshair className="h-4 w-4 text-blue-300 shrink-0" />
            <span className="whitespace-nowrap">Klik mana-mana titik pada peta untuk menetapkan lokasi pelanggan.</span>
            <button
              type="button"
              onClick={onCancelPickLocation}
              className="px-2.5 py-1 rounded bg-white/15 hover:bg-white/25 text-xs font-medium whitespace-nowrap cursor-pointer"
            >
              Batal
            </button>
          </div>
        )}

        {mapLoadError ? (
          <div className="flex h-full w-full items-center justify-center p-8 text-center">
            <div className="max-w-sm">
              <p className="font-display text-base font-semibold text-slate-900">
                Peta tidak dapat dimuatkan buat masa ini
              </p>
              <p className="mt-1.5 text-sm text-slate-500">
                Sila semak sambungan rangkaian atau tetapan kunci Google Maps anda. Senarai pelanggan di sebelah kiri masih boleh digunakan untuk WhatsApp dan emel satu klik.
              </p>
            </div>
          </div>
        ) : (
          <GoogleMap
            mapId="DEMO_MAP_ID"
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            defaultCenter={DEFAULT_CENTER}
            defaultZoom={DEFAULT_ZOOM}
            gestureHandling="greedy"
            disableDefaultUI={false}
            mapTypeControl={false}
            streetViewControl={false}
            fullscreenControl={false}
            onClick={handleMapClick}
            className="w-full h-full"
            style={{ width: '100%', height: '100%' }}
          >
            <MapViewportController
              selectedCustomer={selectedCustomer}
              regionTarget={regionTarget}
              fitBoundsNonce={fitBoundsNonce}
              filteredCustomers={filteredCustomers}
            />

            {filteredCustomers.map((customer) => (
              <CustomerPinMarker
                key={customer.id}
                customer={customer}
                isSelected={customer.id === selectedId}
                activeTemplate={activeTemplate}
                onSelect={setSelectedId}
                onCloseInfo={() => setSelectedId(null)}
                onEdit={onSelectEdit}
                onLogContact={onLogContact}
                onOpenEmail={onOpenEmail}
                onNotify={onNotify}
                isAdmin={isAdmin}
              />
            ))}
          </GoogleMap>
        )}
      </div>
    </div>
  );
};
