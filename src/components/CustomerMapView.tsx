import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Crosshair,
  ExternalLink,
  Layers,
  Loader2,
  LocateFixed,
  Mail,
  MapPin,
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
  buildGoogleMapsEmbedUrl,
  buildGoogleMapsSearchUrl,
  buildShareLocationText,
  buildShareLocationWhatsAppUrl,
  buildWhatsAppUrl,
  formatPhoneDisplay,
  formatWebsiteDisplay,
  normalizeWebsiteUrl,
  parseGoogleMapsCoords,
  type GoogleMapsEmbedType,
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

const STATUS_TEXT_CLASS: Record<CustomerStatus, string> = {
  aktif: 'text-emerald-700',
  susulan: 'text-amber-700',
  prospek: 'text-cyan-700',
};

const STATUS_DOT_CLASS: Record<CustomerStatus, string> = {
  aktif: 'bg-emerald-700',
  susulan: 'bg-amber-600',
  prospek: 'bg-cyan-700',
};

const DEFAULT_REGION = REGION_PRESETS[0] ?? {
  id: 'all',
  label: 'Semua Malaysia',
  center: { lat: 4.2105, lng: 108.9758 },
  zoom: 6,
};

const QUICK_CITY_PICKS = [
  { label: 'Kuala Lumpur', lat: 3.139, lng: 101.6869 },
  { label: 'Shah Alam', lat: 3.0733, lng: 101.5185 },
  { label: 'Johor Bahru', lat: 1.4927, lng: 103.7414 },
  { label: 'Pulau Pinang', lat: 5.4141, lng: 100.3288 },
  { label: 'Ipoh', lat: 4.5975, lng: 101.0901 },
  { label: 'Kuantan', lat: 3.8077, lng: 103.326 },
  { label: 'Kuching', lat: 1.5533, lng: 110.3592 },
  { label: 'Kota Kinabalu', lat: 5.9804, lng: 116.0735 },
];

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
  const [activeRegionId, setActiveRegionId] = useState(DEFAULT_REGION.id);
  const [mapCenter, setMapCenter] = useState<{ lat: number; lng: number; zoom: number }>({
    lat: DEFAULT_REGION.center.lat,
    lng: DEFAULT_REGION.center.lng,
    zoom: DEFAULT_REGION.zoom,
  });
  const [mapType, setMapType] = useState<GoogleMapsEmbedType>('m');
  const [iframeLoading, setIframeLoading] = useState(true);
  const [listPanelOpen, setListPanelOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [shareOpen, setShareOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  // Coordinate picker state (for free keyless Google Maps embed mode)
  const [coordInput, setCoordInput] = useState('');
  const [pickerCoords, setPickerCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [pickerError, setPickerError] = useState<string | null>(null);
  const [locatingGps, setLocatingGps] = useState(false);

  useEffect(() => {
    setShareOpen(false);
    setCopied(false);
  }, [selectedId]);

  useEffect(() => {
    if (pickingLocation) {
      setPickerError(null);
      setCoordInput('');
      setPickerCoords(null);
    }
  }, [pickingLocation]);

  useEffect(() => {
    if (focusedCustomerId) {
      setSelectedId(focusedCustomerId);
      const match = customers.find((c) => c.id === focusedCustomerId);
      if (match) {
        setMapCenter({ lat: match.lat, lng: match.lng, zoom: 16 });
      }
      onClearFocus();
    }
  }, [focusedCustomerId, customers, onClearFocus]);

  useEffect(() => {
    if (!initialRegionId) return;
    const preset = REGION_PRESETS.find((p) => p.id === initialRegionId);
    if (preset) {
      setActiveRegionId(preset.id);
      setSelectedId(null);
      setMapCenter({
        lat: preset.center.lat,
        lng: preset.center.lng,
        zoom: preset.zoom,
      });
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

  const embedUrl = useMemo(() => {
    if (pickingLocation && pickerCoords) {
      return buildGoogleMapsEmbedUrl({
        lat: pickerCoords.lat,
        lng: pickerCoords.lng,
        zoom: 16,
        mapType,
        pin: true,
      });
    }
    if (selectedCustomer) {
      return buildGoogleMapsEmbedUrl({
        lat: selectedCustomer.lat,
        lng: selectedCustomer.lng,
        zoom: 16,
        mapType,
        pin: true,
      });
    }
    return buildGoogleMapsEmbedUrl({
      lat: mapCenter.lat,
      lng: mapCenter.lng,
      zoom: mapCenter.zoom,
      mapType,
      pin: false,
    });
  }, [pickingLocation, pickerCoords, selectedCustomer, mapCenter, mapType]);

  useEffect(() => {
    setIframeLoading(true);
  }, [embedUrl]);

  const handleSelectRegion = (
    regionId: string,
    center: { lat: number; lng: number },
    zoom: number
  ) => {
    setActiveRegionId(regionId);
    setSelectedId(null);
    setMapCenter({ lat: center.lat, lng: center.lng, zoom });
  };

  const handleResetView = () => {
    setSelectedId(null);
    setActiveRegionId(DEFAULT_REGION.id);
    setMapCenter({
      lat: DEFAULT_REGION.center.lat,
      lng: DEFAULT_REGION.center.lng,
      zoom: DEFAULT_REGION.zoom,
    });
  };

  const handleSelectCustomer = (customer: Customer) => {
    setSelectedId(customer.id);
    setMapCenter({ lat: customer.lat, lng: customer.lng, zoom: 16 });
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setListPanelOpen(false);
    }
  };

  const handleParseCoordInput = (value: string) => {
    setCoordInput(value);
    setPickerError(null);
    const trimmed = value.trim();
    if (!trimmed) {
      setPickerCoords(null);
      return;
    }
    const parsed = parseGoogleMapsCoords(trimmed);
    if (parsed) {
      setPickerCoords(parsed);
    } else {
      setPickerCoords(null);
    }
  };

  const handleUseCurrentGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setPickerError('Pelayar ini tidak menyokong pengesanan GPS automatik.');
      return;
    }
    setLocatingGps(true);
    setPickerError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        };
        setPickerCoords(coords);
        setCoordInput(`${coords.lat}, ${coords.lng}`);
        setLocatingGps(false);
      },
      () => {
        setPickerError('Tidak dapat mengakses lokasi GPS. Sila benarkan kebenaran lokasi atau tampal koordinat.');
        setLocatingGps(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleConfirmPickedCoords = () => {
    if (!pickerCoords) {
      setPickerError('Sila masukkan koordinat sah (contoh: 3.1390, 101.6869), tampal pautan Google Maps, atau guna GPS.');
      return;
    }
    onPickLocation(pickerCoords);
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
                  {filteredCustomers.length} ahli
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
                onClick={handleResetView}
                title="Paparan seluruh Malaysia"
                aria-label="Paparan seluruh Malaysia"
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
                return (
                  <div
                    key={c.id}
                    className={`px-4 py-3 transition-colors ${
                      isSelected ? 'bg-cyan-50/75' : 'hover:bg-slate-50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectCustomer(c)}
                      className="w-full text-left cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-900 truncate min-w-0">
                          <span
                            className={`h-2 w-2 rounded-full shrink-0 ${STATUS_DOT_CLASS[c.status]}`}
                            aria-hidden="true"
                          />
                          <span className="truncate">{c.name}</span>
                        </span>
                        <span
                          className={`text-[11px] font-semibold whitespace-nowrap shrink-0 ${STATUS_TEXT_CLASS[c.status]}`}
                        >
                          {STATUS_LABELS[c.status]}
                        </span>
                      </div>
                      <p className="mt-0.5 pl-3.5 text-xs text-slate-500 truncate">
                        {c.company}
                        <span aria-hidden="true"> · </span>
                        {c.city}, {c.state}
                      </p>
                    </button>

                    <div className="mt-2 pl-3.5 flex items-center gap-3 text-xs">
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

      {/* Right Free Google Maps Canvas */}
      <div className="relative flex-1 min-h-[360px] bg-slate-100">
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
                    activeRegionId === preset.id && !selectedCustomer
                      ? 'bg-cyan-700 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Map type switcher (Peta Jalan / Satelit) */}
          <button
            type="button"
            onClick={() => setMapType((prev) => (prev === 'm' ? 'k' : 'm'))}
            title={mapType === 'm' ? 'Tukar ke paparan satelit' : 'Tukar ke paparan peta jalan'}
            aria-label={mapType === 'm' ? 'Tukar ke paparan satelit' : 'Tukar ke paparan peta jalan'}
            className="pointer-events-auto h-[36px] inline-flex items-center gap-1.5 px-3 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg shadow-sm text-xs font-medium text-slate-800 hover:bg-cyan-50/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Layers className="h-3.5 w-3.5 text-cyan-700" />
            <span className="hidden sm:inline">{mapType === 'm' ? 'Satelit' : 'Peta'}</span>
          </button>
        </div>

        {/* Loading indicator while iframe updates */}
        {iframeLoading && (
          <div className="pointer-events-none absolute top-14 right-3 z-20 inline-flex items-center gap-1.5 px-2.5 py-1 bg-white/95 border border-slate-200 rounded-md shadow-xs text-[11px] font-medium text-slate-600">
            <Loader2 className="h-3 w-3 animate-spin text-cyan-700" />
            <span>Memuatkan peta...</span>
          </div>
        )}

        {/* Helpful selection prompt when browsing overview */}
        {!selectedCustomer && !pickingLocation && filteredCustomers.length > 0 && (
          <div className="pointer-events-none absolute bottom-3 left-3 right-3 sm:right-auto z-20 inline-flex items-center gap-2 px-3 py-2 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg shadow-sm text-xs text-slate-700 max-w-md">
            <MapPin className="h-3.5 w-3.5 text-cyan-700 shrink-0" />
            <span>
              Pilih mana-mana ahli dalam <strong className="font-semibold text-slate-900">Senarai</strong> untuk fokus terus ke pin Google Maps.
            </span>
          </div>
        )}

        {/* Selected pin detail card */}
        {selectedCustomer && !pickingLocation && (
          <div className="absolute bottom-3 left-3 right-3 sm:right-auto sm:w-[330px] z-30 bg-white border border-slate-200 rounded-xl shadow-lg p-3.5 text-slate-900">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-slate-900 truncate">
                  {selectedCustomer.name}
                </p>
                <p className="text-xs text-slate-500 mt-0.5 truncate">
                  {selectedCustomer.company}
                  <span aria-hidden="true"> · </span>
                  <span className={`font-semibold ${STATUS_TEXT_CLASS[selectedCustomer.status]}`}>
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
                className="h-9 sm:h-8 inline-flex items-center justify-center gap-1.5 rounded-md text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 transition-colors"
              >
                <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                <span>WhatsApp</span>
              </a>

              <button
                type="button"
                onClick={() => onOpenEmail(selectedCustomer)}
                className="h-9 sm:h-8 inline-flex items-center justify-center gap-1.5 rounded-md text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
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

            {/* Share location drawer */}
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

            {/* Footer actions: Directions, Open Google Maps, Share, Edit */}
            <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-xs flex-wrap">
              <div className="flex items-center gap-3">
                <a
                  href={buildDirectionsUrl(selectedCustomer)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-cyan-700 hover:text-cyan-800 whitespace-nowrap"
                >
                  <Navigation className="h-3.5 w-3.5" />
                  <span>Arah</span>
                </a>
                <a
                  href={buildGoogleMapsSearchUrl(selectedCustomer)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
                >
                  <ExternalLink className="h-3 w-3" />
                  <span>Google Maps</span>
                </a>
              </div>

              <div className="flex items-center gap-3">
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
          </div>
        )}

        {/* Free-embed coordinate picker overlay */}
        {pickingLocation && (
          <div className="absolute bottom-3 left-3 right-3 sm:right-auto sm:w-[400px] z-30 bg-white border border-slate-200 rounded-xl shadow-xl p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Crosshair className="h-4 w-4 text-cyan-700 shrink-0" />
                <div>
                  <p className="font-display text-sm font-semibold text-slate-900">
                    Tetapkan Koordinat Lokasi
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Guna GPS, tampal pautan Google Maps, atau pilih bandar.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCancelPickLocation}
                aria-label="Batal pilih lokasi"
                className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2">
              <input
                type="text"
                value={coordInput}
                onChange={(e) => handleParseCoordInput(e.target.value)}
                placeholder="Contoh: 3.1390, 101.6869 atau pautan Google Maps"
                aria-label="Koordinat atau pautan Google Maps"
                className="w-full h-10 px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-cyan-700 focus:outline-none"
              />

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleUseCurrentGps}
                  disabled={locatingGps}
                  className="h-9 flex-1 inline-flex items-center justify-center gap-1.5 px-3 rounded-lg text-xs font-medium text-cyan-800 bg-cyan-50 hover:bg-cyan-100 border border-cyan-200/70 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {locatingGps ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <LocateFixed className="h-3.5 w-3.5" />
                  )}
                  <span>{locatingGps ? 'Mengesan GPS...' : 'Guna GPS Semasa'}</span>
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {QUICK_CITY_PICKS.map((city) => (
                  <button
                    key={city.label}
                    type="button"
                    onClick={() => {
                      setPickerCoords({ lat: city.lat, lng: city.lng });
                      setCoordInput(`${city.lat}, ${city.lng}`);
                      setPickerError(null);
                    }}
                    className="px-2 py-1 text-[11px] font-medium rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
                  >
                    {city.label}
                  </button>
                ))}
              </div>
            </div>

            {pickerCoords && (
              <p className="text-[11px] font-mono text-emerald-700 tabular-nums">
                Pratonton: {pickerCoords.lat.toFixed(6)}, {pickerCoords.lng.toFixed(6)}
              </p>
            )}

            {pickerError && (
              <p className="text-[11px] text-rose-700 leading-snug">{pickerError}</p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-100">
              <button
                type="button"
                onClick={onCancelPickLocation}
                className="h-9 px-3 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmPickedCoords}
                className="h-9 px-3.5 rounded-lg text-xs font-medium text-white bg-cyan-700 hover:bg-cyan-800 transition-colors cursor-pointer"
              >
                Gunakan Lokasi Ini
              </button>
            </div>
          </div>
        )}

        {/* Free official Google Maps Embed iframe (no API key or billing required) */}
        <iframe
          key={embedUrl}
          title={
            selectedCustomer
              ? `Peta Google Maps: ${selectedCustomer.name}`
              : 'Peta Google Maps Malaysia'
          }
          src={embedUrl}
          onLoad={() => setIframeLoading(false)}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          allowFullScreen
          className="w-full h-full border-0"
        />
      </div>
    </div>
  );
};
