import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronRight,
  Mail,
  MapPin,
  MessageCircle,
  Plus,
  Wrench,
  X,
} from 'lucide-react';
import type {
  CommunityPost,
  Customer,
  MessageTemplate,
  NavPage,
  PostCategory,
} from '../types/customer';
import {
  MALAYSIA_STATES,
  POST_CATEGORY_LABELS,
  REGION_PRESETS,
  REGION_STATE_MAP,
} from '../data/seedData';
import {
  buildWhatsAppUrl,
  formatMalayDate,
  normalizeWhatsAppPhone,
} from '../utils/messaging';

interface HomeOverviewViewProps {
  customers: Customer[];
  posts: CommunityPost[];
  activeTemplate: MessageTemplate;
  onNavigate: (page: NavPage) => void;
  onOpenRegionMap: (regionId: string) => void;
  onViewCustomerOnMap: (customer: Customer) => void;
  onOpenAddMember: () => void;
  onOpenEmail: (customer: Customer) => void;
  onLogContact: (customerId: string, channel: 'WhatsApp' | 'Emel') => void;
  onAddPost: (post: CommunityPost) => void;
  onTogglePostResolved: (postId: string) => void;
}

const HERO_IMAGE_PATH = '/src/assets/images/autopro_hero_workshop_1797689887874.jpg';

const CATEGORY_TEXT_COLORS: Record<PostCategory, string> = {
  bantuan: 'text-rose-700',
  info: 'text-cyan-700',
  bekalan: 'text-emerald-700',
};

export const HomeOverviewView: React.FC<HomeOverviewViewProps> = ({
  customers,
  posts,
  activeTemplate,
  onNavigate,
  onOpenRegionMap,
  onViewCustomerOnMap,
  onOpenAddMember,
  onOpenEmail,
  onLogContact,
  onAddPost,
  onTogglePostResolved,
}) => {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [feedFilter, setFeedFilter] = useState<'all' | PostCategory>('all');
  const [composerOpen, setComposerOpen] = useState(false);
  const [postCategory, setPostCategory] = useState<PostCategory>('bantuan');
  const [postState, setPostState] = useState('Selangor');
  const [postTitle, setPostTitle] = useState('');
  const [postDetails, setPostDetails] = useState('');

  const metrics = useMemo(() => {
    const activeMembers = customers.filter((c) => c.status === 'aktif').length;
    const statesCovered = new Set(customers.map((c) => c.state)).size;
    const openHelpRequests = posts.filter((p) => p.category === 'bantuan' && !p.resolved).length;
    return {
      totalMembers: customers.length,
      statesCovered,
      activeMembers,
      openHelpRequests,
    };
  }, [customers, posts]);

  const filteredPosts = useMemo(() => {
    if (feedFilter === 'all') return posts;
    return posts.filter((p) => p.category === feedFilter);
  }, [posts, feedFilter]);

  const regionCounts = useMemo(() => {
    return REGION_PRESETS.filter((r) => r.id !== 'all').map((region) => {
      const states = REGION_STATE_MAP[region.id] || [];
      const count = customers.filter((c) => states.includes(c.state)).length;
      return {
        ...region,
        statesSummary: states.slice(0, 2).join(', ') + (states.length > 2 ? '…' : ''),
        count,
      };
    });
  }, [customers]);

  const recentMembers = useMemo(() => customers.slice(0, 4), [customers]);

  const findNearestMemberForState = (state: string): Customer | undefined => {
    return (
      customers.find((c) => c.state === state && c.status === 'aktif') ||
      customers.find((c) => c.state === state) ||
      customers[0]
    );
  };

  const handleCreatePost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!postTitle.trim() || !postDetails.trim()) return;
    const firstMember = customers[0];
    onAddPost({
      id: `post-${Date.now()}`,
      authorId: firstMember?.id || 'admin',
      authorName: 'Pentadbir Persatuan',
      authorCompany: 'Jejak Autopro Malaysia',
      category: postCategory,
      state: postState,
      title: postTitle.trim(),
      details: postDetails.trim(),
      createdDate: new Date().toISOString().slice(0, 10),
      resolved: false,
    });
    setPostTitle('');
    setPostDetails('');
    setComposerOpen(false);
    setFeedFilter('all');
  };

  const buildHelpWhatsAppUrl = (post: CommunityPost, helper: Customer) => {
    const digits = normalizeWhatsAppPhone(helper.phone);
    const text = `Salam ${helper.name}, saya menghubungi melalui papan rangkaian Jejak Autopro berhubung "${post.title}" (${post.state}). Boleh saya dapatkan bantuan atau info lanjut?`;
    return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
  };

  return (
    <div className="space-y-6">
      {/* Editorial Hero Split */}
      <section className="relative bg-slate-900 text-white rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div
          aria-hidden="true"
          className="absolute top-0 left-0 right-0 h-[3px] z-20 autopro-accent-rule"
        />
        <div className="lg:col-span-7 p-5 sm:p-8 lg:p-10 flex flex-col justify-between gap-6 relative z-10">
          <div className="space-y-3.5 max-w-xl">
            <div className="inline-flex items-center bg-white rounded-xl px-3.5 py-2 shadow-sm">
              <img
                src="/assets/aistudio/image_4a46e1ae.png"
                alt="AUTOPRO — Persatuan Usahawan Automotif Prosper Malaysia"
                className="h-10 sm:h-12 w-auto object-contain"
              />
            </div>
            <p className="text-xs font-medium text-cyan-300 tracking-wide">
              Persatuan Usahawan Automotif Prosper Malaysia
            </p>
            <h2
              className="font-display text-2xl sm:text-3xl lg:text-[34px] font-bold leading-tight tracking-tight text-white"
              style={{ textWrap: 'balance' }}
            >
              Rangkaian Bantuan &amp; Direktori Ahli Seluruh Malaysia
            </h2>
            <p className="text-sm sm:text-[15px] leading-relaxed text-slate-300">
              Platform rasmi ahli Autopro untuk bertukar maklumat teknikal, berkongsi pembekal alat ganti, dan memohon bantuan rakan usahawan apabila kenderaan pelanggan terkandas di luar kawasan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => onNavigate('map')}
              className="h-11 sm:h-10 inline-flex items-center gap-2 px-5 rounded-lg text-sm font-medium bg-cyan-600 hover:bg-cyan-500 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <MapPin className="h-4 w-4" />
              <span>Buka Peta Lokasi</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('customers')}
              className="h-11 sm:h-10 inline-flex items-center gap-2 px-4 rounded-lg text-sm font-medium bg-white/10 hover:bg-white/15 text-white border border-white/15 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Direktori Ahli</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onOpenAddMember}
              className="h-11 sm:h-10 inline-flex items-center gap-1.5 px-3 text-sm font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Tambah Ahli</span>
            </button>
          </div>
        </div>

        {/* Hero Photo Panel */}
        <div className="lg:col-span-5 relative min-h-[220px] lg:min-h-[290px] bg-slate-800">
          {!heroImgFailed ? (
            <>
              <img
                src={HERO_IMAGE_PATH}
                alt="Dua usahawan automotif Autopro berbincang di dalam bengkel moden"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="absolute inset-0 h-full w-full object-cover object-center"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-r from-slate-900 via-slate-900/35 to-transparent lg:block hidden"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-slate-900/60 via-transparent to-transparent lg:hidden"
              />
            </>
          ) : (
            <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-slate-800 to-slate-900 text-slate-400">
              <div className="text-center space-y-2">
                <Wrench className="h-10 w-10 mx-auto text-cyan-400" />
                <p className="text-xs font-medium text-slate-300">Rangkaian Bengkel Autopro</p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Hairline Summary Metrics Strip */}
      <section
        aria-label="Ringkasan rangkaian Autopro"
        className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200 overflow-hidden"
      >
        <div className="px-4 sm:px-5 py-3.5 sm:py-4">
          <p className="text-xs font-medium text-slate-500">Ahli Berdaftar</p>
          <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {metrics.totalMembers}
          </p>
        </div>
        <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-l border-slate-200 lg:border-l-0">
          <p className="text-xs font-medium text-slate-500">Negeri Liputan</p>
          <p className="mt-1 font-display text-2xl font-bold text-cyan-800 tabular-nums">
            {metrics.statesCovered}
          </p>
        </div>
        <div className="px-4 sm:px-5 py-3.5 sm:py-4">
          <p className="text-xs font-medium text-slate-500">Ahli Aktif</p>
          <p className="mt-1 font-display text-2xl font-bold text-emerald-700 tabular-nums">
            {metrics.activeMembers}
          </p>
        </div>
        <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-l border-slate-200 lg:border-l-0">
          <p className="text-xs font-medium text-slate-500">Bantuan Aktif</p>
          <p className="mt-1 font-display text-2xl font-bold text-rose-700 tabular-nums">
            {metrics.openHelpRequests}
          </p>
        </div>
      </section>

      {/* Main 2-column Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Papan Bantuan & Perkongsian Ahli */}
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                Papan Bantuan &amp; Perkongsian
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Hantar permintaan bantuan kenderaan rosak atau kongsi maklumat bersama ahli lain.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setComposerOpen((prev) => !prev)}
              className="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-lg text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
            >
              {composerOpen ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              <span>{composerOpen ? 'Tutup Borang' : 'Minta Bantuan / Kongsi'}</span>
            </button>
          </div>

          {/* Inline Composer */}
          {composerOpen && (
            <form
              onSubmit={handleCreatePost}
              className="p-5 bg-slate-50 border-b border-slate-200 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Jenis Hebahan</span>
                  <select
                    value={postCategory}
                    onChange={(e) => setPostCategory(e.target.value as PostCategory)}
                    className="mt-1 w-full h-10 px-3 text-xs bg-white border border-slate-200 rounded-lg focus:border-cyan-700 focus:outline-none"
                  >
                    <option value="bantuan">Bantuan Kenderaan Rosak</option>
                    <option value="info">Perkongsian Info &amp; Tips</option>
                    <option value="bekalan">Alat Ganti &amp; Bekalan</option>
                  </select>
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Negeri / Kawasan</span>
                  <select
                    value={postState}
                    onChange={(e) => setPostState(e.target.value)}
                    className="mt-1 w-full h-10 px-3 text-xs bg-white border border-slate-200 rounded-lg focus:border-cyan-700 focus:outline-none"
                  >
                    {MALAYSIA_STATES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-slate-700">Tajuk Ringkas *</span>
                <input
                  type="text"
                  required
                  value={postTitle}
                  onChange={(e) => setPostTitle(e.target.value)}
                  placeholder="Contoh: Kenderaan pelanggan rosak berhampiran R&R Seremban"
                  className="mt-1 w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:border-cyan-700 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-700">Butiran *</span>
                <textarea
                  rows={2}
                  required
                  value={postDetails}
                  onChange={(e) => setPostDetails(e.target.value)}
                  placeholder="Terangkan jenis kenderaan, lokasi tepat atau bantuan yang diperlukan..."
                  className="mt-1 w-full p-3 text-sm bg-white border border-slate-200 rounded-lg focus:border-cyan-700 focus:outline-none"
                />
              </label>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setComposerOpen(false)}
                  className="h-10 sm:h-9 px-3.5 rounded-lg text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-10 sm:h-9 px-4 rounded-lg text-xs font-medium text-white bg-cyan-700 hover:bg-cyan-800 cursor-pointer"
                >
                  Siarkan Hebahan
                </button>
              </div>
            </form>
          )}

          {/* Filter tabs */}
          <div className="px-4 sm:px-5 py-3 border-b border-slate-200 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
              {(
                [
                  { value: 'all', label: 'Semua' },
                  { value: 'bantuan', label: 'Bantuan Rosak' },
                  { value: 'info', label: 'Info & Tips' },
                  { value: 'bekalan', label: 'Alat Ganti' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => setFeedFilter(tab.value)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    feedFilter === tab.value
                      ? 'bg-white text-cyan-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <span className="text-xs text-slate-500 tabular-nums whitespace-nowrap shrink-0">
              {filteredPosts.length} hebahan
            </span>
          </div>

          {/* Posts list */}
          <div className="divide-y divide-slate-200/80">
            {filteredPosts.length > 0 ? (
              filteredPosts.map((post) => {
                const helper = findNearestMemberForState(post.state);
                return (
                  <article
                    key={post.id}
                    className={`p-5 transition-colors ${
                      post.resolved ? 'bg-slate-50/60' : 'hover:bg-slate-50/60'
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                      <span
                        className={`font-semibold ${
                          post.resolved
                            ? 'text-slate-500'
                            : CATEGORY_TEXT_COLORS[post.category]
                        }`}
                      >
                        {post.resolved
                          ? 'Selesai'
                          : POST_CATEGORY_LABELS[post.category]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{post.state}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {formatMalayDate(post.createdDate)}
                      </span>
                    </div>

                    <h4
                      className={`mt-1.5 font-display text-[15px] font-semibold leading-snug ${
                        post.resolved ? 'text-slate-500 line-through' : 'text-slate-900'
                      }`}
                    >
                      {post.title}
                    </h4>

                    <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                      {post.details}
                    </p>

                    <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-slate-500">
                        {post.authorName}
                        <span aria-hidden="true"> · </span>
                        {post.authorCompany}
                      </span>

                      <div className="flex flex-wrap items-center gap-3">
                        {helper && !post.resolved && (
                          <a
                            href={buildHelpWhatsAppUrl(post, helper)}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => onLogContact(helper.id, 'WhatsApp')}
                            className="inline-flex items-center gap-1 font-medium text-emerald-700 hover:text-emerald-800 whitespace-nowrap"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            <span>Bantu ({helper.city})</span>
                          </a>
                        )}

                        {helper && (
                          <button
                            type="button"
                            onClick={() => onViewCustomerOnMap(helper)}
                            className="inline-flex items-center gap-1 font-medium text-cyan-700 hover:text-cyan-800 whitespace-nowrap cursor-pointer"
                          >
                            <MapPin className="h-3.5 w-3.5" />
                            <span>Lihat Kawasan</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onTogglePostResolved(post.id)}
                          className="inline-flex items-center gap-1 font-medium text-slate-500 hover:text-slate-900 whitespace-nowrap cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>{post.resolved ? 'Buka Semula' : 'Tanda Selesai'}</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })
            ) : (
              <div className="py-12 px-6 text-center text-sm text-slate-500">
                Tiada hebahan dalam kategori ini buat masa ini.
              </div>
            )}
          </div>
        </section>

        {/* Right: Liputan Wilayah + Ahli Terkini */}
        <div className="xl:col-span-5 space-y-6">
          {/* Quick region shortcuts straight to Map */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Pintasan Peta Mengikut Wilayah
              </h3>
              <button
                type="button"
                onClick={() => onOpenRegionMap('all')}
                className="text-xs font-medium text-cyan-700 hover:text-cyan-800 whitespace-nowrap cursor-pointer"
              >
                Semua Pin
              </button>
            </div>

            <div className="divide-y divide-slate-200/80">
              {regionCounts.map((region) => (
                <button
                  key={region.id}
                  type="button"
                  onClick={() => onOpenRegionMap(region.id)}
                  className="w-full px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-cyan-50/40 transition-colors text-left cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900">{region.label}</p>
                    <p className="text-xs text-slate-500 truncate mt-0.5">
                      {region.statesSummary}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-xs font-semibold text-cyan-800 tabular-nums">
                      {region.count} ahli
                    </span>
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* Latest members with instant contact actions */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Hubungi Pantas Ahli Terkini
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('customers')}
                className="text-xs font-medium text-cyan-700 hover:text-cyan-800 whitespace-nowrap cursor-pointer"
              >
                Lihat Semua
              </button>
            </div>

            <div className="divide-y divide-slate-200/80">
              {recentMembers.map((member) => (
                <div key={member.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {member.name}
                    </p>
                    <p className="text-xs text-slate-500 truncate mt-0.5">
                      {member.company}
                      <span aria-hidden="true"> · </span>
                      {member.city}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <a
                      href={buildWhatsAppUrl(member, activeTemplate)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => onLogContact(member.id, 'WhatsApp')}
                      title={`WhatsApp ${member.name}`}
                      aria-label={`WhatsApp ${member.name}`}
                      className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-emerald-700 bg-emerald-50 hover:bg-emerald-100 transition-colors"
                    >
                      <MessageCircle className="h-4 w-4" />
                    </a>
                    <button
                      type="button"
                      onClick={() => onOpenEmail(member)}
                      title={`Emel ${member.name}`}
                      aria-label={`Emel ${member.name}`}
                      className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                    >
                      <Mail className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onViewCustomerOnMap(member)}
                      title={`Lihat lokasi ${member.name} di peta`}
                      aria-label={`Lihat lokasi ${member.name} di peta`}
                      className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-cyan-700 hover:bg-cyan-50 transition-colors cursor-pointer"
                    >
                      <MapPin className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
