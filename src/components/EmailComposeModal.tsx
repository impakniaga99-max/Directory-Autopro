import React, { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, Mail, X } from 'lucide-react';
import type { Customer, MessageTemplate } from '../types/customer';
import {
  buildGmailComposeUrl,
  buildMailtoRawUrl,
  buildOutlookComposeUrl,
  interpolateTemplate,
} from '../utils/messaging';

interface EmailComposeModalProps {
  open: boolean;
  customer: Customer | null;
  template: MessageTemplate;
  onClose: () => void;
  onSent: (customerId: string) => void;
  onNotify: (message: string) => void;
}

export const EmailComposeModal: React.FC<EmailComposeModalProps> = ({
  open,
  customer,
  template,
  onClose,
  onSent,
  onNotify,
}) => {
  const [to, setTo] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [copiedField, setCopiedField] = useState<'email' | 'all' | null>(null);

  useEffect(() => {
    if (!open || !customer) return;
    setTo(customer.email || '');
    setSubject(interpolateTemplate(template.emailSubject, customer));
    setBody(interpolateTemplate(template.emailBody, customer));
    setCopiedField(null);
  }, [open, customer, template]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !customer) return null;

  const copyFallback = (text: string) => {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    document.body.removeChild(textarea);
  };

  const handleCopy = async (kind: 'email' | 'all') => {
    const text =
      kind === 'email'
        ? to.trim()
        : `Kepada: ${to.trim()}\nSubjek: ${subject}\n\n${body}`;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        copyFallback(text);
      }
    } catch {
      copyFallback(text);
    }
    setCopiedField(kind);
    onNotify(
      kind === 'email'
        ? `Alamat emel ${to.trim()} disalin.`
        : 'Kandungan emel lengkap telah disalin.'
    );
    window.setTimeout(() => setCopiedField(null), 2200);
  };

  const hasRecipient = to.trim().length > 0;
  const gmailUrl = buildGmailComposeUrl(to, subject, body);
  const outlookUrl = buildOutlookComposeUrl(to, subject, body);
  const mailtoUrl = buildMailtoRawUrl(to, subject, body);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Tutup tetingkap emel"
        onClick={onClose}
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Hantar Emel kepada Ahli"
        className="relative z-10 w-full max-w-lg bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
      >
        <div className="h-[3px] w-full shrink-0 autopro-accent-rule" aria-hidden="true" />
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div className="min-w-0">
            <h2 className="font-display text-base font-bold text-slate-900 truncate">
              Hantar Emel — {customer.name}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              {customer.company}
              <span aria-hidden="true"> · </span>
              Templat: {template.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 shrink-0 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Compose fields */}
        <div className="px-5 py-4 space-y-3.5 overflow-y-auto">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="email-to" className="text-xs font-medium text-slate-700">
                Kepada
              </label>
              {hasRecipient && (
                <button
                  type="button"
                  onClick={() => handleCopy('email')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-cyan-700 hover:text-cyan-800 cursor-pointer"
                >
                  {copiedField === 'email' ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-700" />
                      <span className="text-emerald-700">Disalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span>Salin Alamat</span>
                    </>
                  )}
                </button>
              )}
            </div>
            <input
              id="email-to"
              type="email"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              placeholder="nama@syarikat.my"
              className="w-full h-11 sm:h-10 px-3 text-sm border border-slate-200 rounded-lg focus:border-cyan-700 focus:outline-none"
            />
          </div>

          <label className="block">
            <span className="text-xs font-medium text-slate-700">Subjek</span>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="mt-1 w-full h-11 sm:h-10 px-3 text-sm border border-slate-200 rounded-lg focus:border-cyan-700 focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-700">Isi Emel</span>
            <textarea
              rows={5}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="mt-1 w-full p-3 text-sm leading-relaxed border border-slate-200 rounded-lg focus:border-cyan-700 focus:outline-none"
            />
          </label>
        </div>

        {/* Send actions */}
        <div className="px-5 py-4 bg-slate-50 border-t border-slate-200 space-y-2.5">
          {!hasRecipient && (
            <p className="text-xs font-medium text-amber-700">
              Sila masukkan alamat emel penerima sebelum membuka Gmail atau Outlook.
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <a
              href={hasRecipient ? gmailUrl : undefined}
              target="_blank"
              rel="noopener noreferrer"
              aria-disabled={!hasRecipient}
              onClick={(e) => {
                if (!hasRecipient) {
                  e.preventDefault();
                  return;
                }
                onSent(customer.id);
              }}
              className={`h-11 sm:h-10 inline-flex items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                hasRecipient
                  ? 'bg-cyan-700 hover:bg-cyan-800 text-white'
                  : 'bg-slate-200 text-slate-400 pointer-events-none'
              }`}
            >
              <Mail className="h-4 w-4 shrink-0" />
              <span>Buka di Gmail</span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-80" />
            </a>

            <a
              href={hasRecipient ? outlookUrl : undefined}
              target="_blank"
              rel="noopener noreferrer"
              aria-disabled={!hasRecipient}
              onClick={(e) => {
                if (!hasRecipient) {
                  e.preventDefault();
                  return;
                }
                onSent(customer.id);
              }}
              className={`h-10 inline-flex items-center justify-center gap-2 rounded-lg text-sm font-medium border transition-colors whitespace-nowrap ${
                hasRecipient
                  ? 'bg-white hover:bg-slate-100 text-slate-800 border-slate-200'
                  : 'bg-slate-100 text-slate-400 border-slate-200 pointer-events-none'
              }`}
            >
              <span>Buka di Outlook</span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            </a>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
            <button
              type="button"
              onClick={() => handleCopy('all')}
              className="inline-flex items-center gap-1.5 font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              {copiedField === 'all' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-700" />
                  <span className="text-emerald-700">Mesej emel disalin!</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Salin Semua Kandungan</span>
                </>
              )}
            </button>

            {hasRecipient && (
              <a
                href={mailtoUrl}
                onClick={() => onSent(customer.id)}
                className="font-medium text-slate-600 hover:text-slate-900 underline underline-offset-2"
              >
                Guna aplikasi emel peranti
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
