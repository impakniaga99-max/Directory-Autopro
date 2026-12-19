import React, { useMemo, useState } from 'react';
import {
  Download,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  Pencil,
  RotateCcw,
  Search,
} from 'lucide-react';
import type { Customer, CustomerStatus, MessageTemplate } from '../types/customer';
import {
  buildWhatsAppUrl,
  exportCustomersCsv,
  formatPhoneDisplay,
  formatWebsiteDisplay,
  normalizeWebsiteUrl,
} from '../utils/messaging';

interface CustomerTableViewProps {
  customers: Customer[];
  templates: MessageTemplate[];
  activeTemplateId: string;
  onChangeTemplate: (id: string) => void;
  onSelectEdit: (customer: Customer) => void;
  onViewOnMap: (customer: Customer) => void;
  onLogContact: (customerId: string, channel: 'WhatsApp' | 'Emel') => void;
  onOpenEmail: (customer: Customer) => void;
  onExportSuccess: (count: number) => void;
  isAdmin: boolean;
  loading?: boolean;
  onSeedDemoData?: () => void;
}

const STATUS_FILTERS: Array<{ value: 'all' | CustomerStatus; label: string }> = [
  { value: 'all', label: 'Semua' },
  { value: 'aktif', label: 'Aktif' },
  { value: 'susulan', label: 'Susulan' },
  { value: 'prospek', label: 'Prospek' },
];

export const CustomerTableView: React.FC<CustomerTableViewProps> = ({
  customers,
  templates,
  activeTemplateId,
  onChangeTemplate,
  onSelectEdit,
  onViewOnMap,
  onLogContact,
  onOpenEmail,
  onExportSuccess,
  isAdmin,
  loading = false,
  onSeedDemoData,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | CustomerStatus>('all');
  const [stateFilter, setStateFilter] = useState<string>('all');

  const activeTemplate = useMemo(
    () => templates.find((t) => t.id === activeTemplateId) || templates[0],
    [templates, activeTemplateId]
  );

  const availableStates = useMemo(() => {
    const unique = Array.from(new Set(customers.map((c) => c.state)));
    return unique.sort((a, b) => a.localeCompare(b, 'ms'));
  }, [customers]);

  const metrics = useMemo(() => {
    const active = customers.filter((c) => c.status === 'aktif').length;
    const followUp = customers.filter((c) => c.status === 'susulan').length;
    const withWebsite = customers.filter((c) => c.website.trim().length > 0).length;
    return {
      total: customers.length,
      active,
      followUp,
      withWebsite,
    };
  }, [customers]);

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return customers.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (stateFilter !== 'all' && c.state !== stateFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.company.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.website.toLowerCase().includes(q) ||
        c.notes.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q) ||
        c.state.toLowerCase().includes(q)
      );
    });
  }, [customers, searchQuery, statusFilter, stateFilter]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 || statusFilter !== 'all' || stateFilter !== 'all';

  const handleResetFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setStateFilter('all');
  };

  const handleExport = () => {
    exportCustomersCsv(filteredCustomers);
    onExportSuccess(filteredCustomers.length);
  };

  return (
    <div className="space-y-6">
      {/* Compact hairline summary strip */}
      <section
        aria-label="Ringkasan pelanggan"
        className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200 overflow-hidden"
      >
        <div className="px-5 py-4">
          <p className="text-xs font-medium text-slate-500">Jumlah Pelanggan</p>
          <p className="mt-1.5 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {metrics.total}
          </p>
        </div>
        <div className="px-5 py-4 border-l border-slate-200 lg:border-l-0">
          <p className="text-xs font-medium text-slate-500">Pelanggan Aktif</p>
          <p className="mt-1.5 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {metrics.active}
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-xs font-medium text-slate-500">Perlu Susulan</p>
          <p className="mt-1.5 font-display text-2xl font-bold text-amber-700 tabular-nums">
            {metrics.followUp}
          </p>
        </div>
        <div className="px-5 py-4 border-l border-slate-200 lg:border-l-0">
          <p className="text-xs font-medium text-slate-500">Ada Laman Web</p>
          <p className="mt-1.5 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {metrics.withWebsite}
          </p>
        </div>
      </section>

      {/* Main data container */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {/* Filter & 1-click template toolbar */}
        <div className="p-4 border-b border-slate-200 flex flex-col gap-3">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            {/* Search */}
            <div className="relative flex-1 max-w-md">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama, syarikat, telefon, emel, laman web..."
                aria-label="Cari pelanggan"
                className="w-full h-10 pl-9 pr-3 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-blue-600 focus:outline-none transition-colors"
              />
            </div>

            {/* Active 1-click message template + CSV export */}
            <div className="flex flex-wrap items-center gap-2.5">
              <label className="flex items-center gap-2 text-xs text-slate-500">
                <span className="whitespace-nowrap shrink-0">Templat 1-Klik</span>
                <select
                  value={activeTemplateId}
                  onChange={(e) => onChangeTemplate(e.target.value)}
                  className="h-10 px-3 text-sm font-medium text-slate-800 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-blue-600 focus:outline-none cursor-pointer"
                >
                  {templates.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.title}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                onClick={handleExport}
                disabled={filteredCustomers.length === 0}
                className="h-10 inline-flex items-center gap-2 px-3.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="h-4 w-4 text-slate-500" />
                <span>Eksport CSV</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            {/* Segmented status filter tabs */}
            <div
              role="group"
              aria-label="Tapis mengikut status"
              className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start"
            >
              {STATUS_FILTERS.map((opt) => {
                const isActive = statusFilter === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setStatusFilter(opt.value)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-3">
              <select
                value={stateFilter}
                onChange={(e) => setStateFilter(e.target.value)}
                aria-label="Tapis mengikut negeri"
                className="h-9 px-3 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:border-blue-600 focus:outline-none cursor-pointer"
              >
                <option value="all">Semua Negeri</option>
                {availableStates.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>

              <span className="text-xs text-slate-500 tabular-nums whitespace-nowrap shrink-0">
                {filteredCustomers.length} daripada {customers.length} rekod
              </span>
            </div>
          </div>
        </div>

        {/* High-density customer table with exact requested columns */}
        {filteredCustomers.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1140px] text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 pl-5 pr-3">Nama</th>
                  <th className="py-3 px-3">Nama Syarikat</th>
                  <th className="py-3 px-3">No Telefon (WhatsApp)</th>
                  <th className="py-3 px-3">Alamat Emel</th>
                  <th className="py-3 px-3">Laman Web</th>
                  <th className="py-3 px-3">Catatan</th>
                  <th className="py-3 pl-3 pr-5 text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 text-sm">
                {filteredCustomers.map((customer) => {
                  const waHref = buildWhatsAppUrl(customer, activeTemplate);
                  const websiteUrl = normalizeWebsiteUrl(customer.website);
                  return (
                    <tr
                      key={customer.id}
                      className="hover:bg-slate-50/90 transition-colors"
                    >
                      <td className="py-3.5 pl-5 pr-3 align-middle whitespace-nowrap">
                        {isAdmin ? (
                          <button
                            type="button"
                            onClick={() => onSelectEdit(customer)}
                            className="font-medium text-slate-900 hover:text-blue-700 transition-colors text-left cursor-pointer"
                          >
                            {customer.name}
                          </button>
                        ) : (
                          <span className="font-medium text-slate-900">{customer.name}</span>
                        )}
                      </td>

                      <td className="py-3.5 px-3 align-middle whitespace-nowrap">
                        <span className="text-slate-800">{customer.company}</span>
                        <div className="text-xs text-slate-400 mt-0.5">
                          {customer.city}, {customer.state}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 align-middle whitespace-nowrap">
                        <span className="font-mono text-xs text-slate-700 tabular-nums">
                          {formatPhoneDisplay(customer.phone)}
                        </span>
                      </td>

                      <td className="py-3.5 px-3 align-middle whitespace-nowrap">
                        {customer.email ? (
                          <span className="text-xs text-slate-700">{customer.email}</span>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>

                      <td className="py-3.5 px-3 align-middle whitespace-nowrap">
                        {websiteUrl ? (
                          <a
                            href={websiteUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 hover:underline max-w-[165px] truncate"
                          >
                            <span className="truncate">{formatWebsiteDisplay(customer.website)}</span>
                            <ExternalLink className="h-3 w-3 shrink-0" />
                          </a>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>

                      <td className="py-3.5 px-3 align-middle">
                        <p
                          title={customer.notes}
                          className="text-xs text-slate-600 max-w-[210px] line-clamp-2 leading-snug"
                        >
                          {customer.notes || '—'}
                        </p>
                      </td>

                      <td className="py-3.5 pl-3 pr-5 align-middle">
                        <div className="flex items-center justify-end gap-1.5">
                          <a
                            href={waHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => onLogContact(customer.id, 'WhatsApp')}
                            title={`WhatsApp ${customer.name} menggunakan templat "${activeTemplate.title}"`}
                            className="h-9 inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 transition-colors whitespace-nowrap shrink-0"
                          >
                            <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                            <span>WhatsApp</span>
                          </a>

                          <button
                            type="button"
                            onClick={() => onOpenEmail(customer)}
                            title={`Hantar emel kepada ${customer.email || customer.name}`}
                            className="h-9 inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Mail className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                            <span>Emel</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onViewOnMap(customer)}
                            title={`Lihat lokasi ${customer.name} pada peta`}
                            aria-label={`Lihat lokasi ${customer.name} pada peta`}
                            className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-slate-600 hover:text-blue-700 hover:bg-blue-50 border border-transparent hover:border-blue-200/70 transition-colors shrink-0 cursor-pointer"
                          >
                            <MapPin className="h-4 w-4" />
                          </button>

                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => onSelectEdit(customer)}
                              title={`Sunting ${customer.name}`}
                              aria-label={`Sunting ${customer.name}`}
                              className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0 cursor-pointer"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : loading ? (
          <div className="py-16 px-6 text-center text-sm text-slate-500">
            Memuatkan rekod ahli daripada Firebase...
          </div>
        ) : (
          <div className="py-16 px-6 text-center">
            <p className="font-display text-base font-semibold text-slate-900">
              {customers.length === 0
                ? 'Belum ada rekod ahli dalam pangkalan data'
                : 'Tiada rekod ahli ditemui'}
            </p>
            <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
              {customers.length === 0
                ? isAdmin
                  ? 'Klik "Tambah Ahli" untuk mula mendaftar, atau muatkan 12 rekod contoh ke Firestore untuk ujian.'
                  : 'Log masuk sebagai Admin untuk menambah rekod ahli baharu.'
                : 'Tiada ahli sepadan dengan carian atau penapis yang dipilih buat masa ini.'}
            </p>
            {customers.length === 0 && isAdmin && onSeedDemoData && (
              <button
                type="button"
                onClick={onSeedDemoData}
                className="mt-5 h-10 inline-flex items-center gap-2 px-4 rounded-lg text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <span>Muat 12 Rekod Contoh ke Firestore</span>
              </button>
            )}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-5 h-10 inline-flex items-center gap-2 px-4 rounded-lg text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Set Semula Penapis</span>
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
