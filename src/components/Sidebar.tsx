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
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'home', label: 'Halaman Utama', icon: Home },
  { id: 'customers', label: 'Direktori Ahli', icon: Database },
  { id: 'map', label: 'Peta Lokasi', icon: MapPin },
  { id: 'templates', label: 'Templat Mesej', icon: MessageSquareText },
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
          className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Primary navigation */}
      <nav aria-label="Menu utama" className="flex-1 px-3 py-5 space-y-1">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = activePage === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleSelect(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? 'text-blue-300' : 'text-slate-500'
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
                    isActive ? 'text-amber-300' : 'text-amber-700'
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
      <div className="px-4 py-4 border-t border-slate-200">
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
              className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50 transition-colors shrink-0 cursor-pointer"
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
            className="w-full h-9 inline-flex items-center justify-center gap-2 rounded-lg text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
          >
            <Lock className="h-3.5 w-3.5 text-slate-500" />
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
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 w-64 max-w-[82vw] h-full shadow-xl">{navContent}</div>
        </div>
      )}
    </>
  );
};
