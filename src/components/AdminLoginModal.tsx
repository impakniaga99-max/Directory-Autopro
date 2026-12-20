import React, { useEffect, useState } from 'react';
import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { Check, Copy, Eye, EyeOff, Loader2, X } from 'lucide-react';
import { auth, checkIsAdmin } from '../lib/firebase';

interface AdminLoginModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (isAdmin: boolean, email: string | null) => void;
}

function getMalayAuthError(code?: string): string {
  switch (code) {
    case 'auth/invalid-email':
      return 'Format alamat emel tidak sah.';
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return 'Emel atau kata laluan tidak tepat.';
    case 'auth/too-many-requests':
      return 'Terlalu banyak percubaan gagal. Sila cuba sebentar lagi.';
    case 'auth/network-request-failed':
      return 'Ralat rangkaian. Sila semak sambungan internet anda.';
    case 'auth/unauthorized-domain':
      return 'Domain laman ini belum didaftarkan dalam Firebase Authentication → Authorized domains.';
    default:
      return 'Log masuk gagal. Sila semak kelayakan anda dan cuba semula.';
  }
}

export const AdminLoginModal: React.FC<AdminLoginModalProps> = ({
  open,
  onClose,
  onSuccess,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nonAdminUid, setNonAdminUid] = useState<string | null>(null);
  const [copiedUid, setCopiedUid] = useState(false);

  useEffect(() => {
    if (!open) return;
    setEmail('');
    setPassword('');
    setShowPassword(false);
    setSubmitting(false);
    setError(null);
    setNonAdminUid(null);
    setCopiedUid(false);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleCopyUid = async () => {
    if (!nonAdminUid) return;
    try {
      await navigator.clipboard.writeText(nonAdminUid);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = nonAdminUid;
      textarea.style.position = 'fixed';
      textarea.style.left = '-9999px';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedUid(true);
    window.setTimeout(() => setCopiedUid(false), 2000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setNonAdminUid(null);

    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      const adminStatus = await checkIsAdmin(cred.user.uid);

      if (!adminStatus) {
        setNonAdminUid(cred.user.uid);
        onSuccess(false, cred.user.email);
        setSubmitting(false);
        return;
      }

      onSuccess(true, cred.user.email);
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: string }).code)
          : undefined;
      setError(getMalayAuthError(code));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Tutup log masuk admin"
        onClick={onClose}
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px]"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Log Masuk Admin Firebase"
        className="relative z-10 w-full max-w-sm bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden"
      >
        <div className="h-[3px] w-full autopro-accent-rule" aria-hidden="true" />
        <div className="px-5 pt-4 pb-3.5 border-b border-slate-200 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <img
              src="/assets/aistudio/image_4a46e1ae.png"
              alt="AUTOPRO — Persatuan Usahawan Automotif Prosper Malaysia"
              className="h-10 w-auto object-contain"
            />
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="h-8 w-8 -mr-1 -mt-1 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 shrink-0 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900">
              Log Masuk Admin
            </h2>
            <p className="text-xs text-slate-500">
              Gunakan akaun Firebase Authentication anda.
            </p>
          </div>
        </div>

        {nonAdminUid ? (
          <div className="p-5 space-y-4">
            <div className="px-3.5 py-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-2">
              <p className="font-semibold">Akaun berjaya log masuk, tetapi belum didaftarkan sebagai Admin.</p>
              <p className="leading-relaxed">
                Untuk memberi akses penuh menambah/menyunting ahli, buka{' '}
                <strong>Firestore Database → admins</strong> dan cipta dokumen dengan Document ID berikut:
              </p>
              <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-white border border-amber-200 rounded font-mono text-[11px] text-slate-900">
                <span className="truncate">{nonAdminUid}</span>
                <button
                  type="button"
                  onClick={handleCopyUid}
                  className="inline-flex items-center gap-1 text-cyan-700 hover:text-cyan-800 shrink-0 cursor-pointer"
                >
                  {copiedUid ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedUid ? 'Disalin' : 'Salin'}</span>
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={async () => {
                  await signOut(auth);
                  setNonAdminUid(null);
                }}
                className="h-9 px-3 rounded-lg text-xs font-medium text-slate-600 hover:text-red-700 hover:bg-red-50 cursor-pointer"
              >
                Log Keluar
              </button>
              <button
                type="button"
                onClick={onClose}
                className="h-9 px-4 rounded-lg text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 cursor-pointer"
              >
                Teruskan Sebagai Ahli
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 space-y-4">
            {error && (
              <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-800">
                {error}
              </div>
            )}

            <label className="block">
              <span className="text-xs font-medium text-slate-700">Emel Admin</span>
              <input
                type="email"
                autoFocus
                required
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="admin@autopro.my"
                className="mt-1 w-full h-11 sm:h-10 px-3 text-sm border border-slate-200 rounded-lg focus:border-cyan-700 focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-700">Kata Laluan</span>
              <div className="relative mt-1">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Masukkan kata laluan"
                  className="w-full h-11 sm:h-10 pl-3 pr-10 text-sm border border-slate-200 rounded-lg focus:border-cyan-700 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan kata laluan' : 'Tunjukkan kata laluan'}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 h-9 w-9 inline-flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </label>

            <div className="pt-1 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-11 sm:h-10 px-4 rounded-lg text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="h-11 sm:h-10 inline-flex items-center gap-2 px-5 rounded-lg text-sm font-medium text-white bg-cyan-700 hover:bg-cyan-800 disabled:opacity-60 transition-colors cursor-pointer"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Log Masuk</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
