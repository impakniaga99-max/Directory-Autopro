import React from 'react';
import { Database, Home, Lock, LogOut, MapPin, MessageSquareText, X } from 'lucide-react';
import type { NavPage } from '../types/customer';

interface SidebarProps {
  activePage: NavPage;
  onNavigate: (page: NavPage) => void;
  totalCustomers: number;
  followUpCount: number;
  desktopOpen: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  isAdmin: boolean;
  userEmail: string | null;
  onRequestLogin: () => void;
  onLogout: () => void;
}

const NAV_ITEMS: Array<{
  id: NavPage;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'home', label: 'Halaman Utama', shortLabel: 'Utama', icon: Home },
  { id: 'customers', label: 'Direktori Ahli', shortLabel: 'Ahli', icon: Database },
  { id: 'map', label: 'Peta Lokasi', shortLabel: 'Peta', icon: MapPin },
  { id: 'templates', label: 'Templat Mesej', shortLabel: 'Templat', icon: MessageSquareText },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activePage,
  onNavigate,
  totalCustomers,
  followUpCount,
  desktopOpen,
  mobileOpen,
  onCloseMobile,
  isAdmin,
  userEmail,
  onRequestLogin,
  onLogout,
}) => {
  const handleSelect = (page: NavPage) => {
    onNavigate(page);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      {/* Subtle brand swoosh hairline */}
      <div className="h-[3px] w-full shrink-0 autopro-accent-rule" aria-hidden="true" />

      {/* Brand mark */}
      <div className="flex h-16 items-center justify-between px-4 border-b border-slate-200">
        <button
          type="button"
          onClick={() => handleSelect('home')}
          aria-label="Autopro — Halaman Utama"
          className="flex items-center text-left min-w-0 cursor-pointer"
        >
          <img
            src="/assets/aistudio/image_4a46e1ae.png"
            alt="AUTOPRO — Persatuan Usahawan Automotif Prosper Malaysia"
            className="h-11 w-auto max-w-[196px] object-contain"
          />
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Tutup navigasi"
          className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Primary navigation */}
      <nav aria-label="Menu utama" className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = activePage === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleSelect(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-cyan-50/70 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? 'text-cyan-300' : 'text-slate-500'
                  }`}
                />
                <span>{label}</span>
              </span>
              {id === 'customers' && (
                <span
                  className={`font-mono text-xs tabular-nums ${
                    isActive ? 'text-slate-300' : 'text-slate-400'
                  }`}
                >
                  {totalCustomers}
                </span>
              )}
              {id === 'map' && followUpCount > 0 && (
                <span
                  className={`font-mono text-xs tabular-nums ${
                    isActive ? 'text-rose-300' : 'text-rose-700'
                  }`}
                >
                  {followUpCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Admin access footer */}
      <div className="px-4 py-4 border-t border-slate-200 pb-safe">
        {userEmail ? (
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 truncate">
                {isAdmin ? 'Admin Aktif' : 'Ahli Log Masuk'}
              </p>
              <p className="text-[11px] text-slate-500 truncate">{userEmail}</p>
            </div>
            <button
              type="button"
              onClick={onLogout}
              title="Log keluar"
              aria-label="Log keluar"
              className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-50 transition-colors shrink-0 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              onRequestLogin();
            }}
            className="w-full h-10 inline-flex items-center justify-center gap-2 rounded-lg text-xs font-medium text-slate-800 bg-slate-100 hover:bg-cyan-50 hover:text-cyan-900 transition-colors cursor-pointer"
          >
            <Lock className="h-3.5 w-3.5 text-cyan-700" />
            <span>Log Masuk Admin</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      {desktopOpen && (
        <aside className="hidden lg:block w-60 shrink-0 h-full">{navContent}</aside>
      )}

      {/* Mobile slide-over */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <button
            type="button"
            aria-label="Tutup latar menu"
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 w-64 max-w-[82vw] h-full shadow-xl">{navContent}</div>
        </div>
      )}

      {/* Mobile thumb-zone bottom navigation bar */}
      <nav
        aria-label="Navigasi pantas mudah alih"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
      >
        <div className="grid grid-cols-4 h-16">
          {NAV_ITEMS.map(({ id, shortLabel, icon: Icon }) => {
            const isActive = activePage === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelect(id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors cursor-pointer min-h-[44px] ${
                  isActive ? 'text-cyan-800' : 'text-slate-500 active:text-slate-900'
                }`}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 left-4 right-4 h-[2px] autopro-accent-rule rounded-b"
                  />
                )}
                <Icon className={`h-5 w-5 ${isActive ? 'text-cyan-700' : 'text-slate-400'}`} />
                <span className="whitespace-nowrap">{shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
