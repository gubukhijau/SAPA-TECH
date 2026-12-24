import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  BookOpen,
  CheckCircle2,
  CreditCard,
  Database,
  FileText,
  FolderTree,
  LogOut,
  Mail,
  Megaphone,
  Package,
  Plus,
  RefreshCw,
  Settings,
  Trash2,
  UserCircle2,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { seedInitialWorkspaceData } from '../lib/seedData';
import { formatDate, formatIDR, isSafeUrl, updatePageMeta } from '../lib/utils';
import type {
  AdsSettings,
  Article,
  Category,
  DownloadRecord,
  LegalPage,
  NewsletterSubscriber,
  Order,
  Product,
  ProductCategory,
  SeoSettings,
  SiteSettings,
  UserProfile,
  UserRole,
} from '../types/models';
import { BrandMark } from '../components/BrandMark';
import { FlowerOrange, SparkleYellow } from '../components/NeoDecorations';
import { ArticleEditorModal } from '../components/admin/ArticleEditorModal';
import { ProductEditorModal } from '../components/admin/ProductEditorModal';
import {
  AdsSettingsPanel,
  CategoriesManager,
  GeneralSettingsPanel,
  LegalPagesEditor,
} from '../components/admin/AdminSettingsPanels';
import { ProfileBrandingPanel } from '../components/admin/ProfileBrandingPanel';

type AdminTab =
  | 'overview'
  | 'articles'
  | 'products'
  | 'orders'
  | 'categories'
  | 'pages'
  | 'users'
  | 'ads'
  | 'settings'
  | 'newsletter'
  | 'profile';

const KPI_SURFACES = [
  'bg-[#A6EE9D]',
  'bg-[#F7CE38]',
  'bg-[#FFFDF8]',
  'bg-[#C7B9EE]',
  'bg-[#27B0DF]',
  'bg-[#FFFDF8]',
  'bg-[#A6EE9D]',
  'bg-[#F7CE38]',
];

export function AdminPage() {
  const { user, profile, isAdmin, isAuthor, authReady, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  const [articles, setArticles] = useState<Article[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [productCats, setProductCats] = useState<ProductCategory[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [downloads, setDownloads] = useState<DownloadRecord[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [pages, setPages] = useState<LegalPage[]>([]);
  const [subscribers, setSubscribers] = useState<NewsletterSubscriber[]>([]);
  const [siteSettings, setSiteSettings] = useState<SiteSettings | null>(null);
  const [paymentSettings, setPaymentSettings] = useState<SiteSettings | null>(null);
  const [adsSettings, setAdsSettings] = useState<AdsSettings | null>(null);
  const [seoSettings, setSeoSettings] = useState<SeoSettings | null>(null);

  const [editingArticle, setEditingArticle] = useState<Article | null | 'new'>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null | 'new'>(null);
  const [syncingOrders, setSyncingOrders] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('');
  const syncInFlightRef = useRef(false);
  const ordersRef = useRef<Order[]>([]);
  ordersRef.current = orders;

  useEffect(() => {
    updatePageMeta({
      title: 'Dasbor Admin | SAPA TECH',
      description: 'Kelola artikel, produk digital, pesanan, kategori, halaman legal, AdSense, dan pengaturan SEO.',
      robots: 'noindex, nofollow',
    });
  }, []);

  const loadAll = useCallback(async () => {
    if (!user || (!isAdmin && !isAuthor)) return;
    setLoading(true);
    try {
      const catSnap = await getDocs(query(collection(db, 'categories'), limit(40)));
      setCategories(
        catSnap.docs.map((d) => d.data() as Category).sort((a, b) => a.sortOrder - b.sortOrder),
      );

      if (isAdmin) {
        const [
          artSnap,
          prodSnap,
          pcatSnap,
          ordSnap,
          dlSnap,
          usrSnap,
          pgSnap,
          subSnap,
          genDoc,
          payDoc,
          adsDoc,
          seoDoc,
        ] = await Promise.allSettled([
          getDocs(query(collection(db, 'articles'), limit(100))),
          getDocs(query(collection(db, 'products'), limit(100))),
          getDocs(query(collection(db, 'productCategories'), limit(40))),
          getDocs(query(collection(db, 'orders'), limit(100))),
          getDocs(query(collection(db, 'downloads'), limit(200))),
          getDocs(query(collection(db, 'users'), limit(100))),
          getDocs(query(collection(db, 'pages'), limit(20))),
          getDocs(query(collection(db, 'newsletters'), limit(200))),
          getDoc(doc(db, 'siteSettings', 'general')),
          getDoc(doc(db, 'siteSettings', 'payment')),
          getDoc(doc(db, 'adsSettings', 'config')),
          getDoc(doc(db, 'seoSettings', 'config')),
        ]);

        if (artSnap.status === 'fulfilled') setArticles(artSnap.value.docs.map((d) => d.data() as Article));
        if (prodSnap.status === 'fulfilled') setProducts(prodSnap.value.docs.map((d) => d.data() as Product));
        if (pcatSnap.status === 'fulfilled') {
          setProductCats(
            pcatSnap.value.docs.map((d) => d.data() as ProductCategory).sort((a, b) => a.sortOrder - b.sortOrder),
          );
        }
        if (ordSnap.status === 'fulfilled') {
          const loadedOrders = ordSnap.value.docs.map((d) => d.data() as Order);
          setOrders(loadedOrders);
          void syncMidtransOrders(loadedOrders, false);
        }
        if (dlSnap.status === 'fulfilled') setDownloads(dlSnap.value.docs.map((d) => d.data() as DownloadRecord));
        if (usrSnap.status === 'fulfilled') setUsers(usrSnap.value.docs.map((d) => d.data() as UserProfile));
        if (pgSnap.status === 'fulfilled') setPages(pgSnap.value.docs.map((d) => d.data() as LegalPage));
        if (subSnap.status === 'fulfilled') setSubscribers(subSnap.value.docs.map((d) => d.data() as NewsletterSubscriber));
        if (genDoc.status === 'fulfilled' && genDoc.value.exists()) setSiteSettings(genDoc.value.data() as SiteSettings);
        if (payDoc.status === 'fulfilled' && payDoc.value.exists()) {
          const payData = payDoc.value.data() as SiteSettings;
          setPaymentSettings(payData);
          if (payData.midtransClientKey && payData.midtransServerKey) {
            fetch('/api/midtrans/config')
              .then((r) => (r.ok ? r.json() : null))
              .then(async (cfg) => {
                if (cfg?.source === 'none') {
                  const idToken = await auth.currentUser?.getIdToken();
                  if (idToken) {
                    await fetch('/api/midtrans/sync-config', {
                      method: 'POST',
                      headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${idToken}`,
                      },
                      body: JSON.stringify({
                        appUrl: payData.domain || '',
                        enabled: Boolean(payData.midtransEnabled),
                        isProduction: Boolean(payData.midtransIsProduction),
                        merchantId: payData.midtransMerchantId || '',
                        clientKey: payData.midtransClientKey || '',
                        serverKey: payData.midtransServerKey || '',
                        finishUrl: payData.midtransFinishUrl || '',
                        notificationUrl: payData.midtransNotificationUrl || '',
                        recurringUrl: payData.midtransRecurringUrl || '',
                        accountLinkingUrl: payData.midtransAccountLinkingUrl || '',
                      }),
                    });
                  }
                }
              })
              .catch(() => null);
          }
        }
        if (adsDoc.status === 'fulfilled' && adsDoc.value.exists()) setAdsSettings(adsDoc.value.data() as AdsSettings);
        if (seoDoc.status === 'fulfilled' && seoDoc.value.exists()) setSeoSettings(seoDoc.value.data() as SeoSettings);

        const failedCount = [
          artSnap, prodSnap, pcatSnap, ordSnap, dlSnap, usrSnap, pgSnap, subSnap, genDoc, payDoc, adsDoc, seoDoc,
        ].filter((r) => r.status === 'rejected').length;
        if (failedCount > 0) {
          showToast('Sebagian data admin gagal dimuat. Periksa izin akses.', 'error');
        }
      } else {
        const ownArts = await getDocs(
          query(collection(db, 'articles'), where('authorUid', '==', user.uid), limit(50)),
        );
        setArticles(ownArts.docs.map((d) => d.data() as Article));
      }
    } catch (err) {
      console.error('Admin load error:', err);
      showToast('Sebagian data admin gagal dimuat. Periksa izin akses.', 'error');
    } finally {
      setLoading(false);
    }
  }, [user, isAdmin, isAuthor, showToast]);

  const syncMidtransOrders = useCallback(
    async (targetOrders: Order[], manual = false) => {
      if (!isAdmin || !user || syncInFlightRef.current) return;
      const pendingMidtrans = targetOrders.filter(
        (ord) =>
          ord.paymentMethod === 'midtrans' &&
          ord.status !== 'paid' &&
          ord.status !== 'rejected' &&
          ord.status !== 'cancelled' &&
          Boolean(ord.orderNumber),
      );
      if (pendingMidtrans.length === 0) {
        if (manual) {
          showToast('Tidak ada pesanan Midtrans yang menunggu verifikasi.', 'info');
        }
        return;
      }

      syncInFlightRef.current = true;
      setSyncingOrders(true);
      try {
        const idToken = await auth.currentUser?.getIdToken();
        if (!idToken) return;

        const resp = await fetch('/api/midtrans/sync-orders', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            orderNumbers: pendingMidtrans.slice(0, 50).map((o) => o.orderNumber),
          }),
        });
        const data = await resp.json().catch(() => null);
        if (!resp.ok || !data?.results) {
          if (manual) {
            showToast(data?.error || 'Gagal menyinkronkan status Midtrans.', 'error');
          }
          return;
        }

        const results = data.results as Record<
          string,
          {
            found?: boolean;
            isPaid?: boolean;
            transactionStatus?: string;
            grossAmount?: number;
          }
        >;

        let paidUpdated = 0;
        let failedUpdated = 0;
        const patches = new Map<string, Partial<Order>>();

        for (const ord of pendingMidtrans) {
          const st = results[ord.orderNumber];
          if (!st?.found) continue;
          const txStatus = String(st.transactionStatus || '').toLowerCase();
          const grossAmount = Number(st.grossAmount || 0);

          if (st.isPaid && grossAmount >= ord.amount) {
            await updateDoc(doc(db, 'orders', ord.id), {
              status: 'paid',
              midtransTransactionStatus: txStatus || 'settlement',
              adminNote: 'Otomatis terverifikasi Lunas oleh Midtrans.',
              updatedAt: serverTimestamp(),
            });
            patches.set(ord.id, {
              status: 'paid',
              midtransTransactionStatus: txStatus || 'settlement',
              adminNote: 'Otomatis terverifikasi Lunas oleh Midtrans.',
            });
            paidUpdated += 1;
          } else if (txStatus === 'expire' || txStatus === 'cancel') {
            await updateDoc(doc(db, 'orders', ord.id), {
              status: 'cancelled',
              midtransTransactionStatus: txStatus,
              adminNote: `Otomatis diperbarui dari Midtrans (${txStatus}).`,
              updatedAt: serverTimestamp(),
            });
            patches.set(ord.id, {
              status: 'cancelled',
              midtransTransactionStatus: txStatus,
              adminNote: `Otomatis diperbarui dari Midtrans (${txStatus}).`,
            });
            failedUpdated += 1;
          } else if (txStatus === 'deny') {
            await updateDoc(doc(db, 'orders', ord.id), {
              status: 'rejected',
              midtransTransactionStatus: txStatus,
              adminNote: 'Pembayaran ditolak oleh Midtrans.',
              updatedAt: serverTimestamp(),
            });
            patches.set(ord.id, {
              status: 'rejected',
              midtransTransactionStatus: txStatus,
              adminNote: 'Pembayaran ditolak oleh Midtrans.',
            });
            failedUpdated += 1;
          }
        }

        if (patches.size > 0) {
          setOrders((prev) =>
            prev.map((ord) => (patches.has(ord.id) ? { ...ord, ...patches.get(ord.id) } : ord)),
          );
        }

        setLastSyncedAt(
          new Date().toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          }),
        );

        if (paidUpdated > 0) {
          showToast(
            `${paidUpdated} pesanan Midtrans otomatis berubah menjadi Lunas.`,
            'success',
          );
        } else if (failedUpdated > 0) {
          showToast(
            `${failedUpdated} pesanan diperbarui sesuai status terbaru dari Midtrans.`,
            'info',
          );
        } else if (manual) {
          showToast('Semua pesanan Midtrans sudah sesuai dengan status terbaru.', 'info');
        }
      } catch (err) {
        console.error('Midtrans auto-sync error:', err);
        if (manual) {
          showToast('Gagal memeriksa status terbaru dari Midtrans.', 'error');
        }
      } finally {
        syncInFlightRef.current = false;
        setSyncingOrders(false);
      }
    },
    [isAdmin, user, showToast],
  );

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      navigate('/login', { replace: true });
      return;
    }
    void loadAll();
  }, [authReady, user, navigate, loadAll]);

  useEffect(() => {
    if (!isAdmin || tab !== 'orders') return;
    void syncMidtransOrders(ordersRef.current, false);
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void syncMidtransOrders(ordersRef.current, false);
      }
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [isAdmin, tab, syncMidtransOrders]);

  const handleSeed = async () => {
    if (!user || !isAdmin) return;
    setSeeding(true);
    try {
      await seedInitialWorkspaceData(user.uid, profile?.displayName || user.displayName || 'Redaksi SAPA TECH');
      showToast('Berhasil menginisialisasi 10 kategori, 15 draf artikel, template awal, dan 7 halaman legal.', 'success');
      await loadAll();
    } catch (err) {
      console.error(err);
      showToast('Gagal menginisialisasi data awal.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const handleDeleteArticle = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'articles', id));
      showToast('Artikel dihapus.', 'success');
      void loadAll();
    } catch {
      showToast('Gagal menghapus artikel.', 'error');
    }
  };

  const handleQuickStatus = async (art: Article, nextStatus: Article['status']) => {
    try {
      await updateDoc(doc(db, 'articles', art.id), {
        status: nextStatus,
        publishedAt: nextStatus === 'published' ? art.publishedAt || new Date().toISOString() : art.publishedAt || '',
        updatedAt: serverTimestamp(),
      });
      const label = nextStatus === 'published' ? 'terbit' : nextStatus === 'draft' ? 'draf' : nextStatus;
      showToast(`Status artikel diubah menjadi ${label}.`, 'success');
      void loadAll();
    } catch {
      showToast('Gagal memperbarui status artikel.', 'error');
    }
  };

  const handleVerifyOrder = async (ord: Order, nextStatus: 'paid' | 'rejected') => {
    try {
      await updateDoc(doc(db, 'orders', ord.id), {
        status: nextStatus,
        adminNote: nextStatus === 'paid' ? 'Pembayaran diverifikasi oleh admin.' : 'Bukti pembayaran ditolak.',
        updatedAt: serverTimestamp(),
      });
      showToast(`Pesanan ${ord.orderNumber} ditandai ${nextStatus === 'paid' ? 'lunas' : 'ditolak'}.`, 'success');
      void loadAll();
    } catch {
      showToast('Gagal memperbarui status pesanan.', 'error');
    }
  };

  const handleUpdateUserRole = async (usr: UserProfile, nextRole: UserRole) => {
    try {
      await updateDoc(doc(db, 'users', usr.id), {
        role: nextRole,
        updatedAt: serverTimestamp(),
      });
      const roleLabel = nextRole === 'super_admin' ? 'Super Admin' : nextRole === 'author' ? 'Penulis' : 'Pelanggan';
      showToast(`Peran ${usr.displayName} diubah menjadi ${roleLabel}.`, 'success');
      void loadAll();
    } catch {
      showToast('Gagal memperbarui peran pengguna.', 'error');
    }
  };

  const stats = useMemo(() => {
    const published = articles.filter((a) => a.status === 'published').length;
    const drafts = articles.filter((a) => a.status === 'draft').length;
    const pendingPayments = orders.filter((o) => o.status === 'payment_submitted' || o.status === 'awaiting_payment').length;
    const paidOrders = orders.filter((o) => o.status === 'paid');
    const revenue = paidOrders.reduce((acc, o) => acc + (o.amount || 0), 0);
    const customers = users.filter((u) => u.role === 'customer').length;
    return {
      totalArticles: articles.length,
      published,
      drafts,
      products: products.length,
      customers,
      totalOrders: orders.length,
      pendingPayments,
      approvedPayments: paidOrders.length,
      revenue,
      downloads: downloads.length,
    };
  }, [articles, products, orders, users, downloads]);

  const articleChartData = useMemo(() => {
    const counts = new Map<string, number>();
    for (const a of articles) {
      const cat = a.categoryName || 'General';
      counts.set(cat, (counts.get(cat) || 0) + 1);
    }
    return Array.from(counts.entries()).map(([name, count]) => ({
      name: name.split(' ')[0],
      count,
    }));
  }, [articles]);

  const orderStatusChartData = useMemo(() => {
    const map: Record<string, number> = {
      awaiting_payment: 0,
      payment_submitted: 0,
      paid: 0,
      rejected: 0,
    };
    for (const o of orders) {
      if (o.status in map) map[o.status] += 1;
    }
    return [
      { label: 'Menunggu Bayar', count: map.awaiting_payment },
      { label: 'Bukti Masuk', count: map.payment_submitted },
      { label: 'Lunas', count: map.paid },
      { label: 'Ditolak', count: map.rejected },
    ];
  }, [orders]);

  if (!authReady) return null;

  if (!user || (!isAdmin && !isAuthor)) {
    return (
      <div className="min-h-[70vh] bg-[#F5F0E6] flex items-center justify-center px-5 py-20">
        <div className="nb-panel max-w-md w-full bg-[#FFFDF8] p-8 text-center">
          <h1 className="font-display text-2xl font-extrabold text-[#14141A]">Akses Dibatasi</h1>
          <p className="mt-2 text-sm text-[#52525B] font-medium">
            Dasbor Admin SAPA TECH hanya dapat diakses oleh Super Admin dan Penulis terverifikasi.
          </p>
          <Link to="/" className="nb-btn mt-6 inline-block px-5 py-2.5 text-sm font-bold bg-[#F7CE38] text-[#14141A]">
            Kembali ke Situs
          </Link>
        </div>
      </div>
    );
  }

  const navItems: { id: AdminTab; label: string; icon: typeof BarChart3; adminOnly?: boolean }[] = [
    { id: 'overview', label: 'Ringkasan', icon: BarChart3 },
    { id: 'articles', label: 'Artikel CMS', icon: BookOpen },
    { id: 'products', label: 'Toko Digital', icon: Package, adminOnly: true },
    { id: 'orders', label: 'Pesanan & Pembayaran', icon: CreditCard, adminOnly: true },
    { id: 'categories', label: 'Kategori', icon: FolderTree, adminOnly: true },
    { id: 'pages', label: 'Halaman Legal', icon: FileText, adminOnly: true },
    { id: 'users', label: 'Pengguna & Peran', icon: Users, adminOnly: true },
    { id: 'ads', label: 'AdSense', icon: Megaphone, adminOnly: true },
    { id: 'newsletter', label: 'Buletin', icon: Mail, adminOnly: true },
    { id: 'settings', label: 'Pengaturan & SEO', icon: Settings, adminOnly: true },
    { id: 'profile', label: 'Profil & Identitas', icon: UserCircle2 },
  ];

  const visibleNav = navItems.filter((n) => !n.adminOnly || isAdmin);

  return (
    <div className="min-h-screen bg-[#F5F0E6] text-[#14141A] flex flex-col lg:flex-row overflow-x-clip">
      {/* Neo-Brutalist Electric Blue Sidebar — Strictly NO ads inside admin */}
      <aside className="lg:w-68 shrink-0 bg-[#4356D6] text-white border-b-2 lg:border-b-0 lg:border-r-2 border-[#14141A] flex flex-col">
        <div className="px-5 py-5 border-b-2 border-[#14141A] flex items-center justify-between gap-2">
          <div>
            <Link to="/">
              <BrandMark inverse />
            </Link>
            <p className="mt-2 inline-block px-2 py-0.5 text-[10px] font-bold bg-[#A6EE9D] text-[#14141A] border border-[#14141A] rounded-md">
              {isAdmin ? 'Konsol Super Admin' : 'Studio Penulis'}
            </p>
          </div>
          <SparkleYellow className="w-7 h-7 shrink-0" />
        </div>

        <nav className="p-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-2 flex-1 overflow-y-auto">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-2.5 px-3 py-2.5 text-xs sm:text-sm font-bold rounded-xl border-2 transition-all text-left ${
                  active
                    ? 'bg-[#F7CE38] text-[#14141A] border-[#14141A] shadow-[3px_3px_0_#14141A]'
                    : 'bg-[#FFFDF8]/10 text-white border-white/20 hover:bg-[#FFFDF8]/20 hover:border-[#14141A]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t-2 border-[#14141A] flex lg:flex-col items-center lg:items-stretch justify-between gap-2.5 bg-[#3243B8]">
          <button
            type="button"
            onClick={() => setTab('profile')}
            className="hidden lg:flex items-center gap-2.5 p-2 rounded-xl bg-[#FFFDF8]/15 border border-white/25 hover:bg-[#FFFDF8]/25 text-left transition-colors"
          >
            <div className="w-8 h-8 rounded-lg border-2 border-[#14141A] bg-[#F7CE38] overflow-hidden flex items-center justify-center shrink-0">
              {(profile?.photoURL || user.photoURL) && isSafeUrl(profile?.photoURL || user.photoURL || '') ? (
                <img
                  src={profile?.photoURL || user.photoURL || ''}
                  alt={profile?.displayName || user.displayName || 'Admin'}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="font-display text-xs font-extrabold text-[#14141A]">
                  {(profile?.displayName || user.displayName || user.email || 'A')
                    .slice(0, 2)
                    .toUpperCase()}
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-extrabold text-white truncate">
                {profile?.displayName || user.displayName || 'Admin'}
              </p>
              <p className="text-[10px] font-mono text-white/75 truncate">{user.email}</p>
            </div>
          </button>
          <Link
            to="/"
            className="nb-btn px-3 py-2 text-xs font-bold bg-[#FFFDF8] text-[#14141A] text-center whitespace-nowrap"
          >
            Lihat Website
          </Link>
          <button
            type="button"
            onClick={() => logout().then(() => navigate('/'))}
            className="nb-btn flex items-center justify-center gap-2 px-3 py-2 text-xs font-bold bg-[#F46024] text-white whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            Keluar
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-4 sm:p-6 lg:p-10 min-w-0">
        <header className="nb-panel bg-[#FFFDF8] p-5 sm:p-6 mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative">
          <div className="flex items-center gap-3 min-w-0">
            <FlowerOrange className="w-9 h-9 shrink-0 hidden sm:block rotate-6" />
            <div className="min-w-0">
              <h1 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[#14141A] truncate">
                {visibleNav.find((n) => n.id === tab)?.label}
              </h1>
              <p className="text-xs font-medium text-[#52525B] mt-0.5">
                Semua metrik diambil langsung dari data Firestore terverifikasi.
              </p>
            </div>
          </div>

          {isAdmin && tab === 'overview' && (
            <button
              type="button"
              onClick={handleSeed}
              disabled={seeding}
              className="nb-btn inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold bg-[#A6EE9D] text-[#14141A] disabled:opacity-60 whitespace-nowrap"
            >
              <Database className="w-3.5 h-3.5" />
              {seeding ? 'Menginisialisasi...' : 'Inisialisasi Data Awal & 15 Draf'}
            </button>
          )}
          {tab === 'articles' && (
            <button
              type="button"
              onClick={() => setEditingArticle('new')}
              className="nb-btn inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold bg-[#27B0DF] text-[#14141A] whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Artikel Baru
            </button>
          )}
          {tab === 'products' && isAdmin && (
            <button
              type="button"
              onClick={() => setEditingProduct('new')}
              className="nb-btn inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold bg-[#F7CE38] text-[#14141A] whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Produk Baru
            </button>
          )}
        </header>

        {loading ? (
          <div className="nb-panel bg-[#FFFDF8] p-10 text-sm font-bold text-[#52525B]">
            Memuat data dari Firestore...
          </div>
        ) : (
          <>
            {tab === 'overview' && (
              <div className="space-y-8">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                  {[
                    { label: 'Total Artikel', value: stats.totalArticles },
                    { label: 'Terbit', value: stats.published },
                    { label: 'Draf', value: stats.drafts },
                    { label: 'Produk', value: stats.products },
                    { label: 'Pelanggan', value: stats.customers },
                    { label: 'Pembayaran Tertunda', value: stats.pendingPayments },
                    { label: 'Unduhan', value: stats.downloads },
                    { label: 'Pendapatan Terverifikasi', value: stats.revenue > 0 ? formatIDR(stats.revenue) : 'Rp 0' },
                  ].map((kpi, idx) => (
                    <div
                      key={kpi.label}
                      className={`nb-card p-4 sm:p-5 ${KPI_SURFACES[idx % KPI_SURFACES.length]}`}
                    >
                      <p className="text-[11px] font-bold text-[#14141A]/80 uppercase tracking-wide">
                        {kpi.label}
                      </p>
                      <p className="mt-2 font-mono text-xl sm:text-2xl font-extrabold text-[#14141A] tabular-nums truncate">
                        {kpi.value}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="nb-panel bg-[#FFFDF8] p-5 sm:p-6">
                    <h2 className="font-display text-base font-extrabold text-[#14141A] mb-4">
                      Artikel per Kategori
                    </h2>
                    {articleChartData.length === 0 ? (
                      <p className="text-xs font-medium text-[#52525B] py-12 text-center">
                        Belum ada artikel. Klik &ldquo;Inisialisasi Data Awal &amp; 15 Draf&rdquo; di atas untuk mengisi antrean draf.
                      </p>
                    ) : (
                      <div className="h-60">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={articleChartData}>
                            <CartesianGrid strokeDasharray="4 4" stroke="#14141A22" />
                            <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#14141A', fontWeight: 600 }} />
                            <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#14141A' }} />
                            <Tooltip
                              contentStyle={{
                                backgroundColor: '#FFFDF8',
                                border: '2px solid #14141A',
                                borderRadius: '10px',
                                boxShadow: '3px 3px 0 #14141A',
                                fontSize: '12px',
                              }}
                            />
                            <Bar dataKey="count" fill="#4356D6" stroke="#14141A" strokeWidth={1.5} radius={[6, 6, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                  </div>

                  <div className="nb-panel bg-[#FFFDF8] p-5 sm:p-6">
                    <h2 className="font-display text-base font-extrabold text-[#14141A] mb-4">
                      Pesanan per Status
                    </h2>
                    <div className="h-60">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={orderStatusChartData}>
                          <CartesianGrid strokeDasharray="4 4" stroke="#14141A22" />
                          <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#14141A', fontWeight: 600 }} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#14141A' }} />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#FFFDF8',
                              border: '2px solid #14141A',
                              borderRadius: '10px',
                              boxShadow: '3px 3px 0 #14141A',
                              fontSize: '12px',
                            }}
                          />
                          <Bar dataKey="count" fill="#F46024" stroke="#14141A" strokeWidth={1.5} radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {tab === 'articles' && (
              <div className="nb-panel bg-[#FFFDF8] overflow-x-auto">
                <table className="w-full text-sm text-left border-collapse">
                  <thead className="bg-[#A6EE9D] border-b-2 border-[#14141A] text-xs font-extrabold text-[#14141A]">
                    <tr>
                      <th className="px-4 py-3">Judul</th>
                      <th className="px-4 py-3">Kategori</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Dilihat</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#14141A]/20">
                    {articles.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-xs font-medium text-[#52525B]">
                          Belum ada artikel di Firestore.
                        </td>
                      </tr>
                    ) : (
                      articles.map((art) => (
                        <tr key={art.id} className="hover:bg-[#F5F0E6]/70">
                          <td className="px-4 py-3">
                            <p className="font-bold text-[#14141A] max-w-md truncate">{art.title}</p>
                            <p className="text-[11px] font-mono text-[#52525B]">/tutorials/{art.slug}</p>
                          </td>
                          <td className="px-4 py-3 text-xs font-semibold text-[#14141A]">{art.categoryName}</td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-block px-2 py-0.5 text-[10px] font-bold uppercase border border-[#14141A] rounded-md ${
                                art.status === 'published'
                                  ? 'bg-[#A6EE9D]'
                                  : art.status === 'draft'
                                    ? 'bg-[#F7CE38]'
                                    : 'bg-[#C7B9EE]'
                              }`}
                            >
                              {art.status === 'published'
                                ? 'Terbit'
                                : art.status === 'draft'
                                  ? 'Draf'
                                  : art.status === 'scheduled'
                                    ? 'Terjadwal'
                                    : 'Arsip'}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs font-bold tabular-nums">{art.viewCount || 0}</td>
                          <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setEditingArticle(art)}
                              className="px-2.5 py-1 text-xs font-bold bg-[#FFFDF8] border border-[#14141A] rounded-md hover:bg-[#27B0DF]"
                            >
                              Edit
                            </button>
                            <Link
                              to={`/tutorials/${art.slug}`}
                              className="px-2.5 py-1 text-xs font-bold bg-[#F5F0E6] border border-[#14141A] rounded-md hover:bg-[#F7CE38]"
                            >
                              Pratinjau
                            </Link>
                            {isAdmin && art.status !== 'published' && (
                              <button
                                type="button"
                                onClick={() => handleQuickStatus(art, 'published')}
                                className="px-2.5 py-1 text-xs font-bold bg-[#A6EE9D] border border-[#14141A] rounded-md"
                              >
                                Terbitkan
                              </button>
                            )}
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => handleDeleteArticle(art.id)}
                                aria-label="Hapus artikel"
                                className="p-1 text-[#14141A] hover:text-[#F46024] align-middle"
                              >
                                <Trash2 className="w-4 h-4 inline" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {tab === 'products' && isAdmin && (
              <div className="nb-panel bg-[#FFFDF8] overflow-x-auto">
                <table className="w-full text-sm text-left border-collapse">
                  <thead className="bg-[#F7CE38] border-b-2 border-[#14141A] text-xs font-extrabold text-[#14141A]">
                    <tr>
                      <th className="px-4 py-3">Produk</th>
                      <th className="px-4 py-3">Format</th>
                      <th className="px-4 py-3">Harga</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#14141A]/20">
                    {products.length === 0 ? (
                      <tr><td colSpan={5} className="px-4 py-8 text-center text-xs text-[#52525B]">Belum ada produk yang ditambahkan.</td></tr>
                    ) : (
                      products.map((prod) => (
                        <tr key={prod.id} className="hover:bg-[#F5F0E6]/70">
                          <td className="px-4 py-3 font-bold text-[#14141A]">{prod.name}</td>
                          <td className="px-4 py-3 text-xs font-mono text-[#52525B]">{prod.fileFormat}</td>
                          <td className="px-4 py-3 font-mono text-xs font-bold tabular-nums">
                            {prod.isFree ? 'Gratis' : formatIDR(prod.salePrice && prod.salePrice > 0 ? prod.salePrice : prod.regularPrice)}
                          </td>
                          <td className="px-4 py-3">
                            <span className="inline-block px-2 py-0.5 text-[10px] font-bold uppercase border border-[#14141A] rounded-md bg-[#A6EE9D]">
                              {prod.status === 'active' ? 'Aktif' : prod.status === 'draft' ? 'Draf' : 'Arsip'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right space-x-2">
                            <button
                              type="button"
                              onClick={() => setEditingProduct(prod)}
                              className="px-2.5 py-1 text-xs font-bold bg-[#FFFDF8] border border-[#14141A] rounded-md hover:bg-[#27B0DF]"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteDoc(doc(db, 'products', prod.id)).then(loadAll)}
                              aria-label="Hapus produk"
                              className="p-1 text-[#14141A] hover:text-[#F46024] align-middle"
                            >
                              <Trash2 className="w-4 h-4 inline" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {tab === 'orders' && isAdmin && (
              <div className="space-y-4">
                <div className="nb-panel bg-[#A6EE9D] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-[#14141A]">
                    <p className="font-extrabold">Sinkronisasi Otomatis Midtrans Aktif</p>
                    <p className="font-medium text-[#14141A]/85">
                      Pesanan Midtrans yang sudah dibayar otomatis berubah menjadi <strong>Lunas</strong> tanpa perlu klik manual.
                      {lastSyncedAt ? ` Terakhir dicek pukul ${lastSyncedAt}.` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={syncingOrders}
                    onClick={() => void syncMidtransOrders(orders, true)}
                    className="nb-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold bg-[#FFFDF8] text-[#14141A] disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${syncingOrders ? 'animate-spin' : ''}`} />
                    {syncingOrders ? 'Menyinkronkan...' : 'Cek Sekarang'}
                  </button>
                </div>

                <div className="nb-panel bg-[#FFFDF8] overflow-x-auto">
                  <table className="w-full text-sm text-left border-collapse">
                    <thead className="bg-[#27B0DF] border-b-2 border-[#14141A] text-xs font-extrabold text-[#14141A]">
                      <tr>
                        <th className="px-4 py-3">Pesanan</th>
                        <th className="px-4 py-3">Pelanggan</th>
                        <th className="px-4 py-3">Nominal</th>
                        <th className="px-4 py-3">Bukti</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Verifikasi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#14141A]/20">
                      {orders.length === 0 ? (
                        <tr><td colSpan={6} className="px-4 py-8 text-center text-xs text-[#52525B]">Belum ada pesanan masuk.</td></tr>
                      ) : (
                        orders.map((ord) => (
                          <tr key={ord.id} className="hover:bg-[#F5F0E6]/70">
                            <td className="px-4 py-3 font-mono text-xs font-bold">{ord.orderNumber}</td>
                            <td className="px-4 py-3">
                              <p className="font-bold text-xs text-[#14141A]">{ord.customerName}</p>
                              <p className="text-[11px] text-[#52525B]">{ord.productName}</p>
                            </td>
                            <td className="px-4 py-3 font-mono text-xs font-bold tabular-nums">{formatIDR(ord.amount)}</td>
                            <td className="px-4 py-3 text-xs">
                              {ord.paymentMethod === 'midtrans' ? (
                                <span className="inline-block px-2 py-0.5 text-[10px] font-extrabold bg-[#A6EE9D] border border-[#14141A] rounded-md">
                                  Midtrans
                                </span>
                              ) : ord.paymentProofUrl && isSafeUrl(ord.paymentProofUrl) ? (
                                <a href={ord.paymentProofUrl} target="_blank" rel="noopener noreferrer" className="font-bold text-[#4356D6] underline">
                                  Lihat bukti
                                </a>
                              ) : (
                                <span className="text-[#52525B]">Belum ada</span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`inline-block px-2 py-0.5 text-[10px] font-bold uppercase border border-[#14141A] rounded-md ${
                                  ord.status === 'paid'
                                    ? 'bg-[#A6EE9D] text-[#14141A]'
                                    : ord.status === 'rejected' || ord.status === 'cancelled'
                                      ? 'bg-[#F46024] text-white'
                                      : 'bg-[#F7CE38] text-[#14141A]'
                                }`}
                              >
                                {ord.status === 'paid'
                                  ? 'Lunas'
                                  : ord.status === 'payment_submitted'
                                    ? 'Bukti Masuk'
                                    : ord.status === 'awaiting_payment'
                                      ? 'Menunggu Bayar'
                                      : ord.status === 'rejected'
                                        ? 'Ditolak'
                                        : ord.status === 'cancelled'
                                          ? 'Batal / Expired'
                                          : ord.status.replace('_', ' ')}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                              {ord.status === 'paid' ? (
                                <button
                                  type="button"
                                  disabled
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-extrabold bg-[#A6EE9D] text-[#14141A] border border-[#14141A] rounded-md cursor-default"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Lunas
                                </button>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleVerifyOrder(ord, 'paid')}
                                    className="px-2.5 py-1 text-xs font-bold bg-[#A6EE9D] border border-[#14141A] rounded-md"
                                  >
                                    Setujui Lunas
                                  </button>
                                  {ord.status !== 'rejected' && ord.status !== 'cancelled' && (
                                    <button
                                      type="button"
                                      onClick={() => handleVerifyOrder(ord, 'rejected')}
                                      className="px-2.5 py-1 text-xs font-bold bg-[#F46024] text-white border border-[#14141A] rounded-md"
                                    >
                                      Tolak
                                    </button>
                                  )}
                                </>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === 'categories' && isAdmin && (
              <CategoriesManager categories={categories} onReload={loadAll} />
            )}

            {tab === 'pages' && isAdmin && (
              <LegalPagesEditor pages={pages} onReload={loadAll} />
            )}

            {tab === 'users' && isAdmin && (
              <div className="nb-panel bg-[#FFFDF8] overflow-x-auto">
                <table className="w-full text-sm text-left border-collapse">
                  <thead className="bg-[#C7B9EE] border-b-2 border-[#14141A] text-xs font-extrabold text-[#14141A]">
                    <tr>
                      <th className="px-4 py-3">Nama</th>
                      <th className="px-4 py-3">Email</th>
                      <th className="px-4 py-3">Peran</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#14141A]/20">
                    {users.map((u) => (
                      <tr key={u.id} className="hover:bg-[#F5F0E6]/70">
                        <td className="px-4 py-3 font-bold text-[#14141A]">{u.displayName}</td>
                        <td className="px-4 py-3 text-xs font-mono text-[#52525B]">{u.email}</td>
                        <td className="px-4 py-3">
                          <select
                            value={u.role}
                            onChange={(e) => handleUpdateUserRole(u, e.target.value as UserRole)}
                            className="px-2.5 py-1.5 text-xs font-bold border-2 border-[#14141A] rounded-lg bg-[#FFFDF8]"
                          >
                            <option value="customer">Pelanggan</option>
                            <option value="author">Penulis</option>
                            <option value="super_admin">Super Admin</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {tab === 'ads' && isAdmin && (
              <AdsSettingsPanel initial={adsSettings} onSaved={setAdsSettings} />
            )}

            {tab === 'newsletter' && isAdmin && (
              <div className="nb-panel bg-[#FFFDF8] overflow-x-auto">
                <table className="w-full text-sm text-left border-collapse">
                  <thead className="bg-[#F7CE38] border-b-2 border-[#14141A] text-xs font-extrabold text-[#14141A]">
                    <tr>
                      <th className="px-4 py-3">Email</th>
                      <th className="px-4 py-3">Persetujuan</th>
                      <th className="px-4 py-3">Tanggal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#14141A]/20">
                    {subscribers.length === 0 ? (
                      <tr><td colSpan={3} className="px-4 py-8 text-center text-xs text-[#52525B]">Belum ada pelanggan buletin.</td></tr>
                    ) : (
                      subscribers.map((s) => (
                        <tr key={s.id} className="hover:bg-[#F5F0E6]/70">
                          <td className="px-4 py-3 font-mono text-xs font-bold">{s.email}</td>
                          <td className="px-4 py-3 text-xs font-semibold">{s.consent ? 'Dikonfirmasi' : 'Menunggu'}</td>
                          <td className="px-4 py-3 text-xs text-[#52525B]">{formatDate(s.createdAt)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {tab === 'settings' && isAdmin && (
              <GeneralSettingsPanel
                site={siteSettings}
                payment={paymentSettings}
                seo={seoSettings}
                onSaved={({ site, payment, seo }) => {
                  setSiteSettings(site);
                  setPaymentSettings(payment);
                  setSeoSettings(seo);
                }}
              />
            )}

            {tab === 'profile' && (
              <ProfileBrandingPanel
                site={siteSettings}
                onSiteUpdated={(next) => setSiteSettings(next)}
              />
            )}
          </>
        )}
      </main>

      {editingArticle && (
        <ArticleEditorModal
          article={editingArticle === 'new' ? null : editingArticle}
          categories={categories}
          onClose={() => setEditingArticle(null)}
          onSaved={() => {
            setEditingArticle(null);
            void loadAll();
          }}
        />
      )}

      {editingProduct && (
        <ProductEditorModal
          product={editingProduct === 'new' ? null : editingProduct}
          categories={productCats}
          onClose={() => setEditingProduct(null)}
          onSaved={() => {
            setEditingProduct(null);
            void loadAll();
          }}
        />
      )}
    </div>
  );
}
