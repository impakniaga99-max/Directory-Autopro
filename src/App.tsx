/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { Lock, MapPin, Menu, PanelLeftClose, PanelLeftOpen, Plus } from 'lucide-react';
import type { CommunityPost, Customer, MessageTemplate, NavPage } from './types/customer';
import { SEED_CUSTOMERS, SEED_POSTS, SEED_TEMPLATES } from './data/seedData';
import {
  auth,
  checkIsAdmin,
  db,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
} from './lib/firebase';
import { Sidebar } from './components/Sidebar';
import { HomeOverviewView } from './components/HomeOverviewView';
import { CustomerTableView } from './components/CustomerTableView';
import { CustomerMapView } from './components/CustomerMapView';
import { TemplatesView } from './components/TemplatesView';
import { CustomerDrawer } from './components/CustomerDrawer';
import { EmailComposeModal } from './components/EmailComposeModal';
import { AdminLoginModal } from './components/AdminLoginModal';

const STORAGE_KEYS = {
  sidebarOpen: 'jejak_autopro_sidebar_open',
  activeTemplateId: 'jejak_autopro_active_tpl_v2',
};

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const PAGE_TITLES: Record<NavPage, { heading: string; subtitle: string }> = {
  home: {
    heading: 'Halaman Utama',
    subtitle: 'Ringkasan rangkaian usahawan automotif Autopro, permintaan bantuan jalan, dan pintasan lokasi.',
  },
  customers: {
    heading: 'Direktori Ahli',
    subtitle: 'Urus rekod ahli dan hubungi terus melalui WhatsApp atau emel dengan satu klik.',
  },
  map: {
    heading: 'Peta Lokasi Ahli',
    subtitle: 'Lihat keseluruhan taburan lokasi ahli pada peta interaktif untuk memudahkan bantuan kawasan.',
  },
  templates: {
    heading: 'Templat Mesej 1-Klik',
    subtitle: 'Sesuaikan mesej automatik WhatsApp dan emel yang digunakan di jadual serta peta.',
  },
};

export default function App() {
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [activePage, setActivePage] = useState<NavPage>('home');
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() =>
    loadFromStorage(STORAGE_KEYS.sidebarOpen, true)
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Firebase Auth state
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  // Firestore synced collections
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [membersLoading, setMembersLoading] = useState(true);
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [templates, setTemplates] = useState<MessageTemplate[]>(SEED_TEMPLATES);
  const [activeTemplateId, setActiveTemplateId] = useState<string>(() =>
    loadFromStorage(STORAGE_KEYS.activeTemplateId, SEED_TEMPLATES[0].id)
  );

  // Drawer, modal & map states
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerSessionId, setDrawerSessionId] = useState(0);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [focusedCustomerId, setFocusedCustomerId] = useState<string | null>(null);
  const [initialRegionId, setInitialRegionId] = useState<string | null>(null);
  const [pickingLocation, setPickingLocation] = useState(false);
  const [pickedCoords, setPickedCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [emailTarget, setEmailTarget] = useState<Customer | null>(null);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [pendingOpenAddAfterLogin, setPendingOpenAddAfterLogin] = useState(false);

  // Toast feedback
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Listen for Google Maps quota/auth failure events (Tier 1 & Tier 2)
  useEffect(() => {
    const handler = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  // Validate Firestore connectivity once on startup
  useEffect(() => {
    void testFirestoreConnection();
  }, []);

  // Subscribe to Firebase Authentication state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      if (user) {
        const adminStatus = await checkIsAdmin(user.uid);
        setIsAdmin(adminStatus);
      } else {
        setIsAdmin(false);
      }
    });
    return unsubscribe;
  }, []);

  // Real-time Firestore listener: members
  useEffect(() => {
    const path = 'members';
    const q = query(collection(db, path), limit(200));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: Customer[] = snapshot.docs.map((d) => ({
          ...(d.data() as Omit<Customer, 'id'>),
          id: d.id,
        }));
        list.sort((a, b) => a.name.localeCompare(b.name, 'ms'));
        setCustomers(list);
        setMembersLoading(false);
      },
      (error) => {
        setMembersLoading(false);
        showToast('Tidak dapat membaca data ahli daripada Firebase. Semak Firestore Rules.');
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch {
          // Logged with full context inside handleFirestoreError
        }
      }
    );
    return unsubscribe;
  }, [showToast]);

  // Real-time Firestore listener: posts
  useEffect(() => {
    const path = 'posts';
    const q = query(collection(db, path), limit(100));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: CommunityPost[] = snapshot.docs.map((d) => ({
          ...(d.data() as Omit<CommunityPost, 'id'>),
          id: d.id,
        }));
        list.sort((a, b) => b.createdDate.localeCompare(a.createdDate));
        setPosts(list);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch {
          // Logged safely without crashing UI
        }
      }
    );
    return unsubscribe;
  }, []);

  // Real-time Firestore listener: templates
  useEffect(() => {
    const path = 'templates';
    const q = query(collection(db, path), limit(30));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        if (snapshot.empty) {
          setTemplates(SEED_TEMPLATES);
          return;
        }
        const list: MessageTemplate[] = snapshot.docs.map((d) => ({
          ...(d.data() as Omit<MessageTemplate, 'id'>),
          id: d.id,
        }));
        setTemplates(list);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch {
          // Fallback to default in-memory templates cleanly
        }
      }
    );
    return unsubscribe;
  }, []);

  // Persist local UI preferences only
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.sidebarOpen, JSON.stringify(sidebarOpen));
    } catch {
      // Ignore storage errors
    }
  }, [sidebarOpen]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.activeTemplateId,
        JSON.stringify(activeTemplateId)
      );
    } catch {
      // Ignore storage errors
    }
  }, [activeTemplateId]);

  const activeTemplate = useMemo(
    () => templates.find((t) => t.id === activeTemplateId) || templates[0],
    [templates, activeTemplateId]
  );

  const followUpCount = useMemo(
    () => customers.filter((c) => c.status === 'susulan').length,
    [customers]
  );

  const openAddDrawerDirect = useCallback(() => {
    setEditingCustomer(null);
    setPickedCoords(null);
    setDrawerSessionId((n) => n + 1);
    setDrawerOpen(true);
  }, []);

  const handleOpenAdd = useCallback(() => {
    if (!isAdmin) {
      setPendingOpenAddAfterLogin(true);
      setLoginModalOpen(true);
      return;
    }
    openAddDrawerDirect();
  }, [isAdmin, openAddDrawerDirect]);

  const handleOpenEdit = useCallback(
    (customer: Customer) => {
      if (!isAdmin) {
        setLoginModalOpen(true);
        return;
      }
      setEditingCustomer(customer);
      setPickedCoords(null);
      setDrawerSessionId((n) => n + 1);
      setDrawerOpen(true);
    },
    [isAdmin]
  );

  const handleAdminLoginSuccess = useCallback(
    (adminVerified: boolean, email: string | null) => {
      setIsAdmin(adminVerified);
      if (adminVerified) {
        setLoginModalOpen(false);
        showToast(`Log masuk admin berjaya (${email || 'Admin'}).`);
        if (pendingOpenAddAfterLogin) {
          setPendingOpenAddAfterLogin(false);
          openAddDrawerDirect();
        }
      }
    },
    [pendingOpenAddAfterLogin, openAddDrawerDirect, showToast]
  );

  const handleLogout = useCallback(async () => {
    try {
      await signOut(auth);
      setIsAdmin(false);
      setDrawerOpen(false);
      setEditingCustomer(null);
      setPickingLocation(false);
      showToast('Anda telah log keluar.');
    } catch {
      showToast('Gagal log keluar. Sila cuba semula.');
    }
  }, [showToast]);

  const handleSaveCustomer = async (saved: Customer) => {
    if (!isAdmin) {
      setLoginModalOpen(true);
      return;
    }
    const path = `members/${saved.id}`;
    try {
      const { id, ...payload } = saved;
      await setDoc(doc(db, 'members', id), payload);
      setDrawerOpen(false);
      setEditingCustomer(null);
      setPickedCoords(null);
      showToast(`Rekod ${saved.name} telah disimpan ke Firebase.`);
    } catch (error) {
      showToast('Gagal menyimpan rekod ahli. Pastikan akaun anda mempunyai akses Admin.');
      try {
        handleFirestoreError(error, OperationType.WRITE, path);
      } catch {
        // Logged
      }
    }
  };

  const handleDeleteCustomer = async (id: string) => {
    if (!isAdmin) {
      setLoginModalOpen(true);
      return;
    }
    const target = customers.find((c) => c.id === id);
    const path = `members/${id}`;
    try {
      await deleteDoc(doc(db, 'members', id));
      setDrawerOpen(false);
      setEditingCustomer(null);
      if (target) {
        showToast(`Rekod ${target.name} telah dipadam daripada Firebase.`);
      }
    } catch (error) {
      showToast('Gagal memadam rekod ahli. Semak akses Admin anda.');
      try {
        handleFirestoreError(error, OperationType.DELETE, path);
      } catch {
        // Logged
      }
    }
  };

  // Explicit one-click seeding for brand new empty Firestore projects (admin only)
  const handleSeedDemoData = async () => {
    if (!isAdmin || !authUser) {
      setLoginModalOpen(true);
      return;
    }
    try {
      const batch = writeBatch(db);
      SEED_CUSTOMERS.forEach(({ id, ...data }) => {
        batch.set(doc(db, 'members', id), data);
      });
      if (posts.length === 0) {
        SEED_POSTS.forEach(({ id, ...data }) => {
          batch.set(doc(db, 'posts', id), { ...data, authorUid: authUser.uid });
        });
      }
      SEED_TEMPLATES.forEach(({ id, ...data }) => {
        batch.set(doc(db, 'templates', id), data);
      });
      await batch.commit();
      showToast('12 rekod contoh ahli, hebahan & templat berjaya dimuat naik ke Firebase.');
    } catch (error) {
      showToast('Gagal memuat naik data contoh. Semak Firestore Rules dan akses Admin.');
      try {
        handleFirestoreError(error, OperationType.WRITE, 'members');
      } catch {
        // Logged
      }
    }
  };

  const handleLogContact = useCallback(
    (customerId: string, channel: 'WhatsApp' | 'Emel') => {
      const today = new Date().toISOString().slice(0, 10);
      showToast(`Membuka ${channel}...`);
      // Only update Firestore directly if Admin (matches Security Rules: only Admin may update members)
      if (isAdmin) {
        updateDoc(doc(db, 'members', customerId), { lastContactDate: today }).catch((error) => {
          try {
            handleFirestoreError(error, OperationType.UPDATE, `members/${customerId}`);
          } catch {
            // Logged
          }
        });
      }
    },
    [isAdmin, showToast]
  );

  const handleOpenEmail = useCallback((customer: Customer) => {
    setEmailTarget(customer);
  }, []);

  const handleViewOnMap = useCallback((customer: Customer) => {
    setDrawerOpen(false);
    setPickingLocation(false);
    setActivePage('map');
    setFocusedCustomerId(customer.id);
  }, []);

  const handleClearFocus = useCallback(() => {
    setFocusedCustomerId(null);
  }, []);

  const handleOpenRegionMap = useCallback((regionId: string) => {
    setFocusedCustomerId(null);
    setPickingLocation(false);
    setInitialRegionId(regionId);
    setActivePage('map');
  }, []);

  const handleClearInitialRegion = useCallback(() => {
    setInitialRegionId(null);
  }, []);

  const handleAddPost = useCallback(
    async (post: CommunityPost) => {
      if (!authUser) {
        showToast('Sila log masuk terlebih dahulu untuk menyiarkan hebahan.');
        setLoginModalOpen(true);
        return;
      }
      const { id, ...data } = post;
      try {
        await setDoc(doc(db, 'posts', id), {
          ...data,
          authorUid: authUser.uid,
          authorName: isAdmin ? 'Pentadbir Autopro' : authUser.email || post.authorName,
        });
        showToast('Hebahan baharu telah disiarkan ke Firebase.');
      } catch (error) {
        showToast('Gagal menyiarkan hebahan. Semak Firestore Rules anda.');
        try {
          handleFirestoreError(error, OperationType.CREATE, `posts/${id}`);
        } catch {
          // Logged
        }
      }
    },
    [authUser, isAdmin, showToast]
  );

  const handleTogglePostResolved = useCallback(
    async (postId: string) => {
      const target = posts.find((p) => p.id === postId);
      if (!target) return;
      if (!authUser) {
        showToast('Sila log masuk untuk mengemas kini status hebahan.');
        setLoginModalOpen(true);
        return;
      }
      try {
        await updateDoc(doc(db, 'posts', postId), { resolved: !target.resolved });
      } catch (error) {
        showToast('Hanya penulis asal atau Admin boleh mengubah status hebahan ini.');
        try {
          handleFirestoreError(error, OperationType.UPDATE, `posts/${postId}`);
        } catch {
          // Logged
        }
      }
    },
    [posts, authUser, showToast]
  );

  const handleRequestPickOnMap = () => {
    setDrawerOpen(false);
    setPickingLocation(true);
    setActivePage('map');
  };

  const handlePickLocation = useCallback(
    (coords: { lat: number; lng: number }) => {
      setPickedCoords(coords);
      setPickingLocation(false);
      setDrawerOpen(true);
      showToast(`Koordinat dipilih: ${coords.lat}, ${coords.lng}`);
    },
    [showToast]
  );

  const handleCancelPickLocation = useCallback(() => {
    setPickingLocation(false);
    setDrawerOpen(true);
  }, []);

  const handleSaveTemplate = async (updated: MessageTemplate) => {
    if (!isAdmin) {
      setLoginModalOpen(true);
      return;
    }
    const { id, ...payload } = updated;
    try {
      await setDoc(doc(db, 'templates', id), payload);
      showToast(`Templat "${updated.title}" disimpan ke Firebase.`);
    } catch (error) {
      showToast('Gagal menyimpan templat. Semak akses Admin anda.');
      try {
        handleFirestoreError(error, OperationType.WRITE, `templates/${id}`);
      } catch {
        // Logged
      }
    }
  };

  const handleAddTemplate = async (created: MessageTemplate) => {
    if (!isAdmin) {
      setLoginModalOpen(true);
      return;
    }
    const { id, ...payload } = created;
    try {
      await setDoc(doc(db, 'templates', id), payload);
      showToast('Templat baharu berjaya dicipta dalam Firebase.');
    } catch (error) {
      showToast('Gagal mencipta templat.');
      try {
        handleFirestoreError(error, OperationType.CREATE, `templates/${id}`);
      } catch {
        // Logged
      }
    }
  };

  const handleDeleteTemplate = async (id: string) => {
    if (!isAdmin) {
      setLoginModalOpen(true);
      return;
    }
    try {
      await deleteDoc(doc(db, 'templates', id));
      if (activeTemplateId === id) {
        const next = templates.find((t) => t.id !== id);
        if (next) setActiveTemplateId(next.id);
      }
      showToast('Templat dipadam daripada Firebase.');
    } catch (error) {
      showToast('Gagal memadam templat.');
      try {
        handleFirestoreError(error, OperationType.DELETE, `templates/${id}`);
      } catch {
        // Logged
      }
    }
  };

  const pageMeta = PAGE_TITLES[activePage];

  return (
    <APIProvider
      apiKey={MAPS_API_KEY}
      language="ms"
      region="MY"
      libraries={['marker']}
    >
      <div className="min-h-screen h-screen flex flex-col bg-slate-50 text-slate-900 overflow-hidden">
        {/* Mandatory Google Maps Platform demo quota banner */}
        {quotaExceeded && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-950 hover:text-amber-800"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
          </div>
        )}

        <div className="flex flex-1 min-h-0 overflow-hidden">
          <Sidebar
            activePage={activePage}
            onNavigate={(page) => {
              setPickingLocation(false);
              setActivePage(page);
            }}
            totalCustomers={customers.length}
            followUpCount={followUpCount}
            desktopOpen={sidebarOpen}
            mobileOpen={mobileMenuOpen}
            onCloseMobile={() => setMobileMenuOpen(false)}
            isAdmin={isAdmin}
            userEmail={authUser?.email ?? null}
            onRequestLogin={() => {
              setPendingOpenAddAfterLogin(false);
              setLoginModalOpen(true);
            }}
            onLogout={handleLogout}
          />

          <div className="flex-1 flex flex-col min-w-0 min-h-0">
            {/* Top Workspace Header */}
            <header className="h-16 shrink-0 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label="Buka menu navigasi"
                  className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 shrink-0 cursor-pointer"
                >
                  <Menu className="h-5 w-5" />
                </button>

                <button
                  type="button"
                  onClick={() => setSidebarOpen((prev) => !prev)}
                  title={sidebarOpen ? 'Sembunyikan panel menu' : 'Paparkan panel menu'}
                  aria-label={sidebarOpen ? 'Sembunyikan panel menu' : 'Paparkan panel menu'}
                  aria-pressed={!sidebarOpen}
                  className="hidden lg:inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 shrink-0 transition-colors cursor-pointer"
                >
                  {sidebarOpen ? (
                    <PanelLeftClose className="h-5 w-5" />
                  ) : (
                    <PanelLeftOpen className="h-5 w-5" />
                  )}
                </button>

                <div className="flex items-center gap-2 text-sm min-w-0">
                  <span className="hidden sm:inline text-slate-500 whitespace-nowrap shrink-0">
                    Jejak Autopro
                  </span>
                  <span className="hidden sm:inline text-slate-300" aria-hidden="true">
                    /
                  </span>
                  <h1 className="font-display font-semibold text-slate-900 truncate">
                    {pageMeta.heading}
                  </h1>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                {activePage === 'customers' && (
                  <button
                    type="button"
                    onClick={() => setActivePage('map')}
                    className="hidden sm:inline-flex h-10 items-center gap-1.5 px-3.5 rounded-lg text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <MapPin className="h-4 w-4 text-slate-500" />
                    <span>Buka Peta</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleOpenAdd}
                  title={
                    isAdmin
                      ? 'Tambah ahli baharu'
                      : 'Log masuk admin diperlukan untuk menambah ahli'
                  }
                  className="h-10 inline-flex items-center gap-1.5 px-4 rounded-lg text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isAdmin ? (
                    <Plus className="h-4 w-4" />
                  ) : (
                    <Lock className="h-3.5 w-3.5" />
                  )}
                  <span>Tambah Ahli</span>
                </button>
              </div>
            </header>

            {/* Main Content Viewport */}
            <main
              className={`flex-1 min-h-0 overflow-y-auto ${
                activePage === 'map'
                  ? 'p-4 sm:p-5'
                  : 'px-4 sm:px-6 lg:px-8 py-6'
              }`}
            >
              <div className={activePage === 'map' ? 'h-full' : 'max-w-[1400px] mx-auto'}>
                {activePage !== 'map' && activePage !== 'home' && (
                  <p className="text-sm text-slate-500 mb-5 max-w-2xl">
                    {pageMeta.subtitle}
                  </p>
                )}

                {activePage === 'home' && (
                  <HomeOverviewView
                    customers={customers}
                    posts={posts}
                    activeTemplate={activeTemplate}
                    onNavigate={(page) => {
                      setPickingLocation(false);
                      setActivePage(page);
                    }}
                    onOpenRegionMap={handleOpenRegionMap}
                    onViewCustomerOnMap={handleViewOnMap}
                    onOpenAddMember={handleOpenAdd}
                    onOpenEmail={handleOpenEmail}
                    onLogContact={handleLogContact}
                    onAddPost={handleAddPost}
                    onTogglePostResolved={handleTogglePostResolved}
                  />
                )}

                {activePage === 'customers' && (
                  <CustomerTableView
                    customers={customers}
                    templates={templates}
                    activeTemplateId={activeTemplateId}
                    onChangeTemplate={setActiveTemplateId}
                    onSelectEdit={handleOpenEdit}
                    onViewOnMap={handleViewOnMap}
                    onLogContact={handleLogContact}
                    onOpenEmail={handleOpenEmail}
                    isAdmin={isAdmin}
                    loading={membersLoading}
                    onSeedDemoData={handleSeedDemoData}
                    onExportSuccess={(count) =>
                      showToast(`${count} rekod ahli dieksport ke CSV.`)
                    }
                  />
                )}

                {activePage === 'map' && (
                  <CustomerMapView
                    customers={customers}
                    templates={templates}
                    activeTemplateId={activeTemplateId}
                    focusedCustomerId={focusedCustomerId}
                    onClearFocus={handleClearFocus}
                    initialRegionId={initialRegionId}
                    onClearInitialRegion={handleClearInitialRegion}
                    onSelectEdit={handleOpenEdit}
                    onLogContact={handleLogContact}
                    onOpenEmail={handleOpenEmail}
                    onNotify={showToast}
                    isAdmin={isAdmin}
                    pickingLocation={pickingLocation}
                    onPickLocation={handlePickLocation}
                    onCancelPickLocation={handleCancelPickLocation}
                  />
                )}

                {activePage === 'templates' && (
                  <TemplatesView
                    templates={templates}
                    activeTemplateId={activeTemplateId}
                    sampleCustomers={customers}
                    isAdmin={isAdmin}
                    onSetActiveTemplate={(id) => {
                      setActiveTemplateId(id);
                      showToast('Templat lalai 1-klik berjaya dikemas kini.');
                    }}
                    onSaveTemplate={handleSaveTemplate}
                    onAddTemplate={handleAddTemplate}
                    onDeleteTemplate={handleDeleteTemplate}
                  />
                )}
              </div>
            </main>
          </div>
        </div>

        {/* Slide-over Customer Form / Details Drawer */}
        <CustomerDrawer
          open={drawerOpen}
          sessionId={drawerSessionId}
          customer={editingCustomer}
          activeTemplate={activeTemplate}
          pickedCoords={pickedCoords}
          onClose={() => {
            setDrawerOpen(false);
            setEditingCustomer(null);
            setPickedCoords(null);
          }}
          onSave={handleSaveCustomer}
          onDelete={handleDeleteCustomer}
          onRequestPickOnMap={handleRequestPickOnMap}
          onViewOnMap={handleViewOnMap}
          onLogContact={handleLogContact}
          onOpenEmail={handleOpenEmail}
        />

        {/* Email Compose Modal (Gmail / Outlook / Device App / Copy) */}
        <EmailComposeModal
          open={Boolean(emailTarget)}
          customer={emailTarget}
          template={activeTemplate}
          onClose={() => setEmailTarget(null)}
          onSent={(customerId) => handleLogContact(customerId, 'Emel')}
          onNotify={showToast}
        />

        {/* Firebase Admin Login Modal */}
        <AdminLoginModal
          open={loginModalOpen}
          onClose={() => {
            setLoginModalOpen(false);
            setPendingOpenAddAfterLogin(false);
          }}
          onSuccess={handleAdminLoginSuccess}
        />

        {/* Subtle in-app feedback toast */}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-5 right-5 z-50 px-4 py-2.5 bg-slate-900 text-white text-xs sm:text-sm font-medium rounded-lg shadow-lg"
          >
            {toast}
          </div>
        )}
      </div>
    </APIProvider>
  );
}
