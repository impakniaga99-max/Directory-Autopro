import React, { useEffect, useMemo, useState } from 'react';
import { Check, Lock, Mail, MessageCircle, Plus, Save, Trash2 } from 'lucide-react';
import type { Customer, MessageTemplate } from '../types/customer';
import { interpolateTemplate } from '../utils/messaging';

interface TemplatesViewProps {
  templates: MessageTemplate[];
  activeTemplateId: string;
  sampleCustomers: Customer[];
  isAdmin: boolean;
  onSetActiveTemplate: (id: string) => void;
  onSaveTemplate: (template: MessageTemplate) => void;
  onAddTemplate: (template: MessageTemplate) => void;
  onDeleteTemplate: (id: string) => void;
}

const VARIABLES = ['{nama}', '{syarikat}', '{laman_web}', '{kawasan}'];

export const TemplatesView: React.FC<TemplatesViewProps> = ({
  templates,
  activeTemplateId,
  sampleCustomers,
  isAdmin,
  onSetActiveTemplate,
  onSaveTemplate,
  onAddTemplate,
  onDeleteTemplate,
}) => {
  const [selectedId, setSelectedId] = useState<string>(activeTemplateId || templates[0]?.id || '');
  const [previewCustomerId, setPreviewCustomerId] = useState<string>(
    sampleCustomers[0]?.id || ''
  );

  const selectedTemplate = useMemo(
    () => templates.find((t) => t.id === selectedId) || templates[0],
    [templates, selectedId]
  );

  // Keep draft edits strictly in local React state so Firestore is never written on keystrokes
  const [draft, setDraft] = useState<MessageTemplate | null>(selectedTemplate || null);
  const [isDirty, setIsDirty] = useState(false);

  useEffect(() => {
    setDraft(selectedTemplate || null);
    setIsDirty(false);
  }, [selectedTemplate]);

  useEffect(() => {
    if (!previewCustomerId && sampleCustomers[0]) {
      setPreviewCustomerId(sampleCustomers[0].id);
    }
  }, [previewCustomerId, sampleCustomers]);

  const previewCustomer = useMemo(
    () => sampleCustomers.find((c) => c.id === previewCustomerId) || sampleCustomers[0],
    [sampleCustomers, previewCustomerId]
  );

  const handleCreate = () => {
    const newTpl: MessageTemplate = {
      id: `tpl-${Date.now()}`,
      title: 'Templat Baharu',
      category: 'Umum',
      whatsappBody:
        'Salam sejahtera {nama} daripada {syarikat}, saya daripada Jejak Autopro ingin menghubungi anda mengenai kerjasama di {kawasan}.',
      emailSubject: 'Makluman Jejak Autopro — {syarikat}',
      emailBody:
        'Salam sejahtera {nama},\n\nKami menghubungi pihak {syarikat} di {kawasan}.\n\nTerima kasih,\nPasukan Jejak Autopro',
    };
    onAddTemplate(newTpl);
    setSelectedId(newTpl.id);
  };

  const updateDraft = (patch: Partial<MessageTemplate>) => {
    setDraft((prev) => (prev ? { ...prev, ...patch } : prev));
    setIsDirty(true);
  };

  const appendVariable = (field: 'whatsappBody' | 'emailBody', variable: string) => {
    if (!draft) return;
    updateDraft({ [field]: `${draft[field]} ${variable}` });
  };

  const handleSave = () => {
    if (!draft) return;
    onSaveTemplate(draft);
    setIsDirty(false);
  };

  if (!draft) {
    return null;
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left list */}
      <div className="xl:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Senarai Templat
          </h2>
          {isAdmin && (
            <button
              type="button"
              onClick={handleCreate}
              className="h-8 inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Templat Baharu</span>
            </button>
          )}
        </div>

        <div className="divide-y divide-slate-200/80">
          {templates.map((tpl) => {
            const isSelected = tpl.id === draft.id;
            const isActive = tpl.id === activeTemplateId;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => setSelectedId(tpl.id)}
                className={`w-full text-left px-5 py-4 transition-colors cursor-pointer ${
                  isSelected ? 'bg-cyan-50/75' : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-sm font-medium truncate ${
                      isSelected ? 'text-cyan-900' : 'text-slate-900'
                    }`}
                  >
                    {tpl.title}
                  </span>
                  {isActive && (
                    <span className="text-xs font-semibold text-emerald-700 whitespace-nowrap shrink-0">
                      Digunakan
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {tpl.category}
                  <span aria-hidden="true"> · </span>
                  WhatsApp &amp; Emel
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right editor & live preview */}
      <div className="xl:col-span-8 space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-200">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                {isAdmin ? 'Sunting Templat 1-Klik' : 'Lihat Templat 1-Klik'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {isAdmin
                  ? 'Klik Simpan Templat selepas selesai menyunting untuk mengemas kini Firebase.'
                  : 'Hanya Admin boleh mengubah templat. Anda masih boleh memilih templat aktif.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {draft.id !== activeTemplateId ? (
                <button
                  type="button"
                  onClick={() => onSetActiveTemplate(draft.id)}
                  className="h-10 sm:h-9 inline-flex items-center gap-1.5 px-3.5 rounded-lg text-xs font-medium text-white bg-cyan-700 hover:bg-cyan-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Gunakan Sebagai Lalai</span>
                </button>
              ) : (
                <span className="text-xs font-semibold text-emerald-700 px-2">
                  Templat Lalai Aktif
                </span>
              )}

              {isAdmin ? (
                <>
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={!isDirty}
                    className="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-lg text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>Simpan Templat</span>
                  </button>

                  {templates.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        const fallback = templates.find((t) => t.id !== draft.id);
                        onDeleteTemplate(draft.id);
                        if (fallback) setSelectedId(fallback.id);
                      }}
                      aria-label="Padam templat"
                      className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs text-slate-500 px-2">
                  <Lock className="h-3.5 w-3.5" />
                  <span>Baca sahaja</span>
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-slate-700">Tajuk Templat</span>
              <input
                type="text"
                readOnly={!isAdmin}
                value={draft.title}
                onChange={(e) => updateDraft({ title: e.target.value })}
                className="mt-1.5 w-full h-11 sm:h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:border-cyan-700 focus:outline-none read-only:bg-slate-50 read-only:text-slate-600"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-700">Kategori</span>
              <input
                type="text"
                readOnly={!isAdmin}
                value={draft.category}
                onChange={(e) => updateDraft({ category: e.target.value })}
                className="mt-1.5 w-full h-11 sm:h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:border-cyan-700 focus:outline-none read-only:bg-slate-50 read-only:text-slate-600"
              />
            </label>
          </div>

          {/* WhatsApp template */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                <MessageCircle className="h-3.5 w-3.5 text-emerald-700" />
                <span>Mesej WhatsApp</span>
              </span>
              {isAdmin && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {VARIABLES.map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => appendVariable('whatsappBody', v)}
                      className="px-2 py-1 text-xs font-mono text-cyan-800 bg-cyan-50 hover:bg-cyan-100 rounded transition-colors cursor-pointer"
                    >
                      {v}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <textarea
              rows={3}
              readOnly={!isAdmin}
              value={draft.whatsappBody}
              onChange={(e) => updateDraft({ whatsappBody: e.target.value })}
              className="w-full p-3 text-sm bg-white border border-slate-200 rounded-lg leading-relaxed focus:border-cyan-700 focus:outline-none read-only:bg-slate-50 read-only:text-slate-600"
            />
          </div>

          {/* Email template */}
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
              <Mail className="h-3.5 w-3.5 text-cyan-700" />
              <span>Subjek &amp; Isi Emel</span>
            </span>

            <input
              type="text"
              readOnly={!isAdmin}
              value={draft.emailSubject}
              onChange={(e) => updateDraft({ emailSubject: e.target.value })}
              placeholder="Subjek emel"
              className="w-full h-11 sm:h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:border-cyan-700 focus:outline-none read-only:bg-slate-50 read-only:text-slate-600"
            />

            <textarea
              rows={5}
              readOnly={!isAdmin}
              value={draft.emailBody}
              onChange={(e) => updateDraft({ emailBody: e.target.value })}
              className="w-full p-3 text-sm bg-white border border-slate-200 rounded-lg leading-relaxed focus:border-cyan-700 focus:outline-none read-only:bg-slate-50 read-only:text-slate-600"
            />
          </div>
        </div>

        {/* Live preview */}
        {previewCustomer && (
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-slate-200">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Pratonton Mesej Sebenar
              </h3>
              <select
                value={previewCustomerId}
                onChange={(e) => setPreviewCustomerId(e.target.value)}
                aria-label="Pilih ahli untuk pratonton"
                className="h-9 px-3 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none cursor-pointer"
              >
                {sampleCustomers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.company})
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <p className="text-xs font-medium text-emerald-800 mb-2">WhatsApp</p>
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                  {interpolateTemplate(draft.whatsappBody, previewCustomer)}
                </p>
              </div>
              <div className="md:border-l md:border-slate-200 md:pl-6">
                <p className="text-xs font-medium text-cyan-800 mb-2">Emel</p>
                <p className="text-xs font-semibold text-slate-900 mb-1.5">
                  {interpolateTemplate(draft.emailSubject, previewCustomer)}
                </p>
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                  {interpolateTemplate(draft.emailBody, previewCustomer)}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
