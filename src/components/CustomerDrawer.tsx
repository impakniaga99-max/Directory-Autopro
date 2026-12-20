import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Crosshair,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  Trash2,
  X,
} from 'lucide-react';
import type { Customer, CustomerStatus, MessageTemplate } from '../types/customer';
import { MALAYSIA_STATES } from '../data/seedData';
import {
  buildWhatsAppUrl,
  formatMalayDate,
  normalizeWebsiteUrl,
} from '../utils/messaging';

interface CustomerDrawerProps {
  open: boolean;
  sessionId: number;
  customer: Customer | null; // null = create new
  activeTemplate: MessageTemplate;
  pickedCoords: { lat: number; lng: number } | null;
  onClose: () => void;
  onSave: (customer: Customer) => void;
  onDelete: (id: string) => void;
  onRequestPickOnMap: () => void;
  onViewOnMap: (customer: Customer) => void;
  onLogContact: (customerId: string, channel: 'WhatsApp' | 'Emel') => void;
  onOpenEmail: (customer: Customer) => void;
}

const EMPTY_FORM: Omit<Customer, 'id'> = {
  name: '',
  company: '',
  phone: '',
  email: '',
  website: '',
  address: '',
  city: '',
  state: 'Selangor',
  lat: 3.139,
  lng: 101.6869,
  status: 'prospek',
  lastContactDate: new Date().toISOString().slice(0, 10),
  notes: '',
};

export const CustomerDrawer: React.FC<CustomerDrawerProps> = ({
  open,
  sessionId,
  customer,
  activeTemplate,
  pickedCoords,
  onClose,
  onSave,
  onDelete,
  onRequestPickOnMap,
  onViewOnMap,
  onLogContact,
  onOpenEmail,
}) => {
  const [form, setForm] = useState<Omit<Customer, 'id'>>(EMPTY_FORM);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    setConfirmDelete(false);
    setValidationError(null);
    if (customer) {
      const { id: _id, ...rest } = customer;
      setForm(rest);
    } else {
      setForm({
        ...EMPTY_FORM,
        lastContactDate: new Date().toISOString().slice(0, 10),
      });
    }
  }, [sessionId, customer]);

  useEffect(() => {
    if (pickedCoords && open) {
      setForm((prev) => ({ ...prev, lat: pickedCoords.lat, lng: pickedCoords.lng }));
    }
  }, [pickedCoords, open]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.phone.trim()) {
      setValidationError('Sila lengkapkan Nama dan No. Telefon (WhatsApp).');
      return;
    }
    const latNum = Number(form.lat);
    const lngNum = Number(form.lng);
    if (Number.isNaN(latNum) || Number.isNaN(lngNum)) {
      setValidationError('Sila masukkan nilai koordinat latitud dan longitud yang sah.');
      return;
    }

    onSave({
      id: customer?.id || `cust-${Date.now()}`,
      ...form,
      name: form.name.trim(),
      company: form.company.trim() || 'Persendirian',
      phone: form.phone.trim(),
      email: form.email.trim(),
      website: form.website.trim() ? normalizeWebsiteUrl(form.website) : '',
      address: form.address.trim() || form.city.trim() || form.state,
      city: form.city.trim() || 'Malaysia',
      lat: latNum,
      lng: lngNum,
      notes: form.notes.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        aria-label="Tutup panel pelanggan"
        onClick={onClose}
        className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px]"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={customer ? 'Butiran Ahli' : 'Maklumat Ahli Baru'}
        className="relative z-10 w-full max-w-lg bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col"
      >
        <div className="h-[3px] w-full shrink-0 autopro-accent-rule" aria-hidden="true" />
        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-200">
          <div className="min-w-0 pr-2">
            <h2 className="font-display text-base font-bold text-slate-900 truncate">
              {customer ? customer.name : 'Maklumat Ahli Baru'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {customer
                ? `Hubungan terakhir: ${formatMalayDate(customer.lastContactDate)}`
                : 'Rekod baharu akan terus dipaparkan dalam direktori dan peta lokasi.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 1-click actions when editing */}
        {customer && (
          <div className="px-6 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-2">
            <a
              href={buildWhatsAppUrl(customer, activeTemplate)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => onLogContact(customer.id, 'WhatsApp')}
              className="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-lg text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 transition-colors"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>WhatsApp 1-Klik</span>
            </a>

            <button
              type="button"
              onClick={() => onOpenEmail(customer)}
              className="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-lg text-xs font-medium text-slate-800 bg-white border border-slate-200 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <Mail className="h-3.5 w-3.5 text-slate-500" />
              <span>Emel 1-Klik</span>
            </button>

            {customer.website && (
              <a
                href={normalizeWebsiteUrl(customer.website)}
                target="_blank"
                rel="noopener noreferrer"
                className="h-9 inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 transition-colors"
              >
                <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
                <span>Laman Web</span>
              </a>
            )}

            <button
              type="button"
              onClick={() => onViewOnMap(customer)}
              className="h-9 inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-medium text-cyan-800 bg-cyan-50 hover:bg-cyan-100 transition-colors ml-auto cursor-pointer"
            >
              <MapPin className="h-3.5 w-3.5" />
              <span>Lihat di Peta</span>
            </button>
          </div>
        )}

        {/* Form body matching exact requested order */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {validationError && (
            <div className="px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-800">
              {validationError}
            </div>
          )}

          <div className="space-y-4">
            <label className="block">
              <span className="text-xs font-medium text-slate-700">Nama *</span>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Contoh: Ahmad Farid bin Latif"
                className="mt-1 w-full h-11 sm:h-10 px-3 text-sm border border-slate-200 rounded-lg focus:border-cyan-700 focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-700">Nama Syarikat</span>
              <input
                type="text"
                value={form.company}
                onChange={(e) => setForm({ ...form, company: e.target.value })}
                placeholder="Contoh: Maju Jaya Sdn Bhd"
                className="mt-1 w-full h-11 sm:h-10 px-3 text-sm border border-slate-200 rounded-lg focus:border-cyan-700 focus:outline-none"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block">
                <span className="text-xs font-medium text-slate-700">
                  No Telefon (WhatsApp) *
                </span>
                <input
                  type="tel"
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="0123456789"
                  className="mt-1 w-full h-11 sm:h-10 px-3 text-sm font-mono border border-slate-200 rounded-lg focus:border-cyan-700 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-700">Alamat Emel</span>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="nama@syarikat.my"
                  className="mt-1 w-full h-11 sm:h-10 px-3 text-sm border border-slate-200 rounded-lg focus:border-cyan-700 focus:outline-none"
                />
              </label>
            </div>

            <label className="block">
              <span className="text-xs font-medium text-slate-700">Laman Web</span>
              <input
                type="text"
                value={form.website}
                onChange={(e) => setForm({ ...form, website: e.target.value })}
                placeholder="https://www.syarikat.my"
                className="mt-1 w-full h-11 sm:h-10 px-3 text-sm border border-slate-200 rounded-lg focus:border-cyan-700 focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-700">Catatan</span>
              <textarea
                rows={3}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Kepakaran bengkel, kawasan liputan atau nota penting..."
                className="mt-1 w-full p-3 text-sm border border-slate-200 rounded-lg focus:border-cyan-700 focus:outline-none"
              />
            </label>
          </div>

          {/* Location & status section for map management */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800">
                Status &amp; Lokasi Peta
              </span>
              <button
                type="button"
                onClick={onRequestPickOnMap}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-700 hover:text-cyan-800 cursor-pointer"
              >
                <Crosshair className="h-3.5 w-3.5" />
                <span>Pilih Titik di Peta</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <label className="block">
                <span className="text-xs font-medium text-slate-700">Status</span>
                <select
                  value={form.status}
                  onChange={(e) =>
                    setForm({ ...form, status: e.target.value as CustomerStatus })
                  }
                  className="mt-1 w-full h-11 sm:h-10 px-3 text-sm border border-slate-200 rounded-lg bg-white focus:border-cyan-700 focus:outline-none"
                >
                  <option value="aktif">Aktif</option>
                  <option value="susulan">Susulan</option>
                  <option value="prospek">Prospek</option>
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-700">Negeri</span>
                <select
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value })}
                  className="mt-1 w-full h-11 sm:h-10 px-3 text-sm border border-slate-200 rounded-lg bg-white focus:border-cyan-700 focus:outline-none"
                >
                  {MALAYSIA_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block col-span-2">
                <span className="text-xs font-medium text-slate-700">Alamat / Bandar</span>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="Contoh: Jalan Utama, Petaling Jaya"
                  className="mt-1 w-full h-11 sm:h-10 px-3 text-sm border border-slate-200 rounded-lg focus:border-cyan-700 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-700">Bandar</span>
                <input
                  type="text"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  placeholder="Petaling Jaya"
                  className="mt-1 w-full h-11 sm:h-10 px-3 text-sm border border-slate-200 rounded-lg focus:border-cyan-700 focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Latitud</span>
                  <input
                    type="number"
                    step="any"
                    value={form.lat}
                    onChange={(e) =>
                      setForm({ ...form, lat: parseFloat(e.target.value) || 0 })
                    }
                    className="mt-1 w-full h-11 sm:h-10 px-2.5 text-xs font-mono tabular-nums border border-slate-200 rounded-lg focus:border-cyan-700 focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Longitud</span>
                  <input
                    type="number"
                    step="any"
                    value={form.lng}
                    onChange={(e) =>
                      setForm({ ...form, lng: parseFloat(e.target.value) || 0 })
                    }
                    className="mt-1 w-full h-11 sm:h-10 px-2.5 text-xs font-mono tabular-nums border border-slate-200 rounded-lg focus:border-cyan-700 focus:outline-none"
                  />
                </label>
              </div>
            </div>
          </div>

          {customer && (
            <div className="pt-4 border-t border-slate-200">
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 hover:text-rose-800 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Padam rekod ahli ini</span>
                </button>
              ) : (
                <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-rose-50 border border-rose-200">
                  <span className="text-xs font-medium text-rose-900">
                    Pasti mahu memadam rekod ini?
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(customer.id)}
                      className="px-2.5 py-1.5 text-xs font-medium text-white bg-rose-700 hover:bg-rose-800 rounded cursor-pointer"
                    >
                      Ya, Padam
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Submit footer */}
          <div className="pt-4 pb-safe flex items-center justify-end gap-2.5 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="h-11 sm:h-10 px-4 rounded-lg text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="h-11 sm:h-10 inline-flex items-center gap-1.5 px-5 rounded-lg text-sm font-medium text-white bg-cyan-700 hover:bg-cyan-800 transition-colors cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{customer ? 'Simpan Perubahan' : 'Simpan Ahli'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
