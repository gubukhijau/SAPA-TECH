import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  Eye,
  EyeOff,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../../lib/firebase';
import { useToast } from '../../context/ToastContext';
import { useSiteBrand } from '../../context/SiteBrandContext';
import { extractAdClientId } from '../../lib/adsense';
import { makeId, slugify } from '../../lib/utils';
import type { AdsSettings, Category, LegalPage, SeoSettings, SiteSettings } from '../../types/models';

const DEFAULT_ADS_SETTINGS: AdsSettings = {
  id: 'config',
  enabled: false,
  publisherId: '',
  adClientId: '',
  slotArticleTop: '',
  slotArticleMiddle: '',
  slotArticleBottom: '',
  slotSidebar: '',
  slotHomepage: '',
  slotStore: '',
  enableArticleTop: false,
  enableArticleMiddle: false,
  enableArticleBottom: false,
  enableSidebar: false,
  enableHomepage: false,
  enableStore: false,
  adsTxtContent: '# Atur ID publisher Google AdSense terverifikasi Anda di sini.',
};

const ADS_PLACEMENTS: {
  key: 'ArticleTop' | 'ArticleMiddle' | 'ArticleBottom' | 'Sidebar' | 'Homepage' | 'Store';
  label: string;
}[] = [
  { key: 'ArticleTop', label: 'Atas Artikel' },
  { key: 'ArticleMiddle', label: 'Tengah Artikel' },
  { key: 'ArticleBottom', label: 'Bawah Artikel' },
  { key: 'Sidebar', label: 'Sidebar' },
  { key: 'Homepage', label: 'Beranda' },
  { key: 'Store', label: 'Toko Digital (/store)' },
];

function normalizeAdsSettings(raw?: Partial<AdsSettings> | null): AdsSettings {
  return {
    id: 'config',
    enabled: Boolean(raw?.enabled),
    publisherId: typeof raw?.publisherId === 'string' ? raw.publisherId : '',
    adClientId: typeof raw?.adClientId === 'string' ? raw.adClientId : '',
    slotArticleTop: typeof raw?.slotArticleTop === 'string' ? raw.slotArticleTop : '',
    slotArticleMiddle: typeof raw?.slotArticleMiddle === 'string' ? raw.slotArticleMiddle : '',
    slotArticleBottom: typeof raw?.slotArticleBottom === 'string' ? raw.slotArticleBottom : '',
    slotSidebar: typeof raw?.slotSidebar === 'string' ? raw.slotSidebar : '',
    slotHomepage: typeof raw?.slotHomepage === 'string' ? raw.slotHomepage : '',
    slotStore: typeof raw?.slotStore === 'string' ? raw.slotStore : '',
    enableArticleTop: Boolean(raw?.enableArticleTop),
    enableArticleMiddle: Boolean(raw?.enableArticleMiddle),
    enableArticleBottom: Boolean(raw?.enableArticleBottom),
    enableSidebar: Boolean(raw?.enableSidebar),
    enableHomepage: Boolean(raw?.enableHomepage),
    enableStore: Boolean(raw?.enableStore),
    adsTxtContent:
      typeof raw?.adsTxtContent === 'string'
        ? raw.adsTxtContent
        : DEFAULT_ADS_SETTINGS.adsTxtContent,
    createdAt: raw?.createdAt,
    updatedAt: raw?.updatedAt,
  };
}

export function CategoriesManager({
  categories,
  onReload,
}: {
  categories: Category[];
  onReload: () => void;
}) {
  const { showToast } = useToast();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [sortOrder, setSortOrder] = useState(String(categories.length + 1));

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      const id = makeId('cat');
      await setDoc(doc(db, 'categories', id), {
        id,
        name: name.trim().slice(0, 100),
        slug: slugify(name),
        description: description.trim().slice(0, 400),
        sortOrder: Number(sortOrder) || categories.length + 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setName('');
      setDescription('');
      showToast('Kategori ditambahkan.', 'success');
      onReload();
    } catch {
      showToast('Gagal menambahkan kategori.', 'error');
    }
  };

  const handleOrderChange = async (cat: Category, nextOrder: number) => {
    try {
      await updateDoc(doc(db, 'categories', cat.id), {
        sortOrder: Math.max(0, nextOrder),
        updatedAt: serverTimestamp(),
      });
      onReload();
    } catch {
      showToast('Gagal memperbarui urutan.', 'error');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'categories', id));
      showToast('Kategori dihapus.', 'success');
      onReload();
    } catch {
      showToast('Gagal menghapus kategori.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleAdd} className="nb-panel bg-[#A6EE9D] p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
        <div className="md:col-span-4">
          <label className="block text-xs font-extrabold mb-1 text-[#14141A]">Nama Kategori</label>
          <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 text-sm border-2 border-[#14141A] rounded-lg bg-[#FFFDF8]" />
        </div>
        <div className="md:col-span-5">
          <label className="block text-xs font-extrabold mb-1 text-[#14141A]">Deskripsi</label>
          <input value={description} onChange={(e) => setDescription(e.target.value)} className="w-full px-3 py-2 text-sm border-2 border-[#14141A] rounded-lg bg-[#FFFDF8]" />
        </div>
        <div className="md:col-span-1">
          <label className="block text-xs font-extrabold mb-1 text-[#14141A]">Urutan</label>
          <input type="number" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} className="w-full px-2 py-2 text-sm font-mono border-2 border-[#14141A] rounded-lg bg-[#FFFDF8]" />
        </div>
        <button type="submit" className="nb-btn md:col-span-2 py-2.5 text-xs font-bold bg-[#F7CE38] text-[#14141A]">
          Tambah Kategori
        </button>
      </form>

      <div className="nb-panel overflow-x-auto bg-[#FFFDF8]">
        <table className="w-full text-sm text-left border-collapse">
          <thead className="bg-[#C7B9EE] border-b-2 border-[#14141A] text-xs font-extrabold text-[#14141A]">
            <tr>
              <th className="px-4 py-3">Urutan</th>
              <th className="px-4 py-3">Nama</th>
              <th className="px-4 py-3">Slug</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#14141A]/20">
            {categories.map((cat) => (
              <tr key={cat.id} className="hover:bg-[#F5F0E6]/70">
                <td className="px-4 py-2.5">
                  <input
                    type="number"
                    defaultValue={cat.sortOrder}
                    onBlur={(e) => handleOrderChange(cat, Number(e.target.value))}
                    className="w-16 px-2 py-1 text-xs font-mono font-bold border-2 border-[#14141A] rounded-md bg-white"
                  />
                </td>
                <td className="px-4 py-2.5 font-bold text-[#14141A]">{cat.name}</td>
                <td className="px-4 py-2.5 font-mono text-xs text-[#52525B]">{cat.slug}</td>
                <td className="px-4 py-2.5 text-right">
                  <button type="button" onClick={() => handleDelete(cat.id)} aria-label="Hapus kategori" className="text-[#14141A] hover:text-[#F46024]">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function LegalPagesEditor({
  pages,
  onReload,
}: {
  pages: LegalPage[];
  onReload: () => void;
}) {
  const { showToast } = useToast();
  const [selected, setSelected] = useState<LegalPage | null>(pages[0] || null);
  const [content, setContent] = useState(pages[0]?.content || '');
  const [seoDesc, setSeoDesc] = useState(pages[0]?.seoDescription || '');
  const [saving, setSaving] = useState(false);

  const pick = (page: LegalPage) => {
    setSelected(page);
    setContent(page.content);
    setSeoDesc(page.seoDescription || '');
  };

  const handleSave = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      await setDoc(
        doc(db, 'pages', selected.id),
        {
          id: selected.id,
          title: selected.title,
          slug: selected.slug,
          content,
          seoDescription: seoDesc,
          ...(selected.createdAt ? {} : { createdAt: serverTimestamp() }),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
      showToast(`${selected.title} berhasil disimpan.`, 'success');
      onReload();
    } catch {
      showToast('Gagal menyimpan halaman legal.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-3 nb-panel overflow-hidden divide-y-2 divide-[#14141A] bg-[#FFFDF8]">
        {pages.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => pick(p)}
            className={`w-full text-left px-4 py-3 text-sm font-bold transition-colors ${
              selected?.id === p.id ? 'bg-[#F7CE38] text-[#14141A]' : 'hover:bg-[#A6EE9D] text-[#14141A]'
            }`}
          >
            {p.title}
          </button>
        ))}
      </div>

      <div className="lg:col-span-9 nb-panel bg-[#FFFDF8] p-6 space-y-4">
        {selected ? (
          <>
            <h3 className="font-display text-lg font-extrabold text-[#14141A]">{selected.title}</h3>
            <div>
              <label className="block text-xs font-extrabold mb-1">Deskripsi Meta SEO</label>
              <input value={seoDesc} onChange={(e) => setSeoDesc(e.target.value)} className="w-full px-3 py-2 text-xs border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]" />
            </div>
            <div>
              <label className="block text-xs font-extrabold mb-1">Konten Markdown</label>
              <textarea rows={14} value={content} onChange={(e) => setContent(e.target.value)} className="w-full px-3 py-2 text-sm font-mono border-2 border-[#14141A] rounded-xl bg-[#F5F0E6]" />
            </div>
            <button type="button" onClick={handleSave} disabled={saving} className="nb-btn px-5 py-2.5 text-xs font-bold bg-[#27B0DF] text-[#14141A] disabled:opacity-60">
              {saving ? 'Menyimpan...' : 'Simpan Halaman'}
            </button>
          </>
        ) : (
          <p className="text-sm font-medium text-[#52525B]">Inisialisasi data awal terlebih dahulu untuk mengedit halaman legal.</p>
        )}
      </div>
    </div>
  );
}

export function AdsSettingsPanel({
  initial,
  onSaved,
}: {
  initial: AdsSettings | null;
  onSaved?: (next: AdsSettings) => void;
}) {
  const { showToast } = useToast();
  const [form, setForm] = useState<AdsSettings>(() => normalizeAdsSettings(initial));
  const [savedConfig, setSavedConfig] = useState<AdsSettings | null>(
    initial ? normalizeAdsSettings(initial) : null,
  );
  const [loadingLatest, setLoadingLatest] = useState(false);
  const [saving, setSaving] = useState(false);

  // Sinkronkan jika prop initial diperbarui dari AdminPage
  useEffect(() => {
    if (!initial) return;
    const normalized = normalizeAdsSettings(initial);
    setForm(normalized);
    setSavedConfig(normalized);
  }, [initial]);

  const fetchLatestConfig = async (showNotice = false) => {
    setLoadingLatest(true);
    try {
      const snap = await getDoc(doc(db, 'adsSettings', 'config'));
      if (snap.exists()) {
        const normalized = normalizeAdsSettings(snap.data() as AdsSettings);
        setForm(normalized);
        setSavedConfig(normalized);
        onSaved?.(normalized);
        if (showNotice) {
          showToast('Konfigurasi AdSense terbaru berhasil dimuat dari Firestore.', 'success');
        }
      } else if (showNotice) {
        showToast('Belum ada konfigurasi AdSense tersimpan di Firestore.', 'info');
      }
    } catch (err) {
      console.error('Gagal memuat adsSettings/config:', err);
      if (showNotice) {
        showToast('Gagal memuat ulang konfigurasi AdSense.', 'error');
      }
    } finally {
      setLoadingLatest(false);
    }
  };

  // Selalu ambil data terbaru langsung dari adsSettings/config saat tab dibuka
  useEffect(() => {
    void fetchLatestConfig(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const adsTxt = (form.adsTxtContent || '').trim();
    if (adsTxt.length > 2000) {
      showToast('Konten ads.txt maksimal 2.000 karakter.', 'error');
      return;
    }

    setSaving(true);
    try {
      const docRef = doc(db, 'adsSettings', 'config');
      const extractedGlobalClient = extractAdClientId(form.adClientId);
      const cleanAdClientId = (extractedGlobalClient || form.adClientId || '').trim().slice(0, 80);

      const sanitizedFields = {
        id: 'config',
        enabled: Boolean(form.enabled),
        publisherId: (form.publisherId || '').trim().slice(0, 80),
        adClientId: cleanAdClientId,
        slotArticleTop: (form.slotArticleTop || '').trim().slice(0, 80),
        slotArticleMiddle: (form.slotArticleMiddle || '').trim().slice(0, 80),
        slotArticleBottom: (form.slotArticleBottom || '').trim().slice(0, 80),
        slotSidebar: (form.slotSidebar || '').trim().slice(0, 80),
        slotHomepage: (form.slotHomepage || '').trim().slice(0, 80),
        slotStore: (form.slotStore || '').trim().slice(0, 80),
        enableArticleTop: Boolean(form.enableArticleTop),
        enableArticleMiddle: Boolean(form.enableArticleMiddle),
        enableArticleBottom: Boolean(form.enableArticleBottom),
        enableSidebar: Boolean(form.enableSidebar),
        enableHomepage: Boolean(form.enableHomepage),
        enableStore: Boolean(form.enableStore),
        adsTxtContent: adsTxt,
      };

      await setDoc(docRef, {
        ...sanitizedFields,
        createdAt: savedConfig?.createdAt || serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // Sinkronkan pratinjau /ads.txt (termasuk saat dikosongkan agar langsung terhapus)
      try {
        await fetch('/api/seo/ads-txt-preview', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ content: sanitizedFields.adsTxtContent }),
        });
      } catch (previewErr) {
        console.warn('Gagal menyinkronkan pratinjau /ads.txt:', previewErr);
      }

      // Ambil ulang dokumen dari Firestore untuk memastikan data yang tampil 100% sesuai tersimpan
      const freshSnap = await getDoc(docRef);
      const nextSaved = freshSnap.exists()
        ? normalizeAdsSettings(freshSnap.data() as AdsSettings)
        : normalizeAdsSettings({ ...sanitizedFields, updatedAt: new Date().toISOString() });

      setForm(nextSaved);
      setSavedConfig(nextSaved);
      onSaved?.(nextSaved);
      showToast('Konfigurasi Google AdSense berhasil disimpan dan dimuat ulang.', 'success');
    } catch (err) {
      console.error('Gagal menyimpan adsSettings/config:', err);
      const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code: unknown }).code) : '';
      showToast(
        code === 'permission-denied'
          ? 'Akses ditolak saat menyimpan. Pastikan akun Super Admin sudah terverifikasi.'
          : 'Gagal menyimpan pengaturan AdSense. Periksa kembali isian form.',
        'error',
      );
    } finally {
      setSaving(false);
    }
  };

  const activePlacements = savedConfig
    ? ADS_PLACEMENTS.filter((item) => Boolean(savedConfig[`enable${item.key}` as keyof AdsSettings]))
    : [];

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Ringkasan Konfigurasi Tersimpan */}
      <div className={`nb-panel p-5 sm:p-6 ${savedConfig ? 'bg-[#A6EE9D]' : 'bg-[#F7CE38]'}`}>
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-[#14141A] shrink-0 mt-0.5" />
            <div>
              <h3 className="font-display text-base font-extrabold text-[#14141A]">
                {savedConfig ? 'Konfigurasi Tersimpan di Firestore' : 'Belum Ada Konfigurasi Tersimpan'}
              </h3>
              <p className="text-xs font-medium text-[#14141A]/80 mt-0.5">
                {savedConfig
                  ? 'Data di bawah dibaca langsung dari dokumen adsSettings/config.'
                  : 'Isi formulir di bawah lalu klik Simpan Pengaturan AdSense.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void fetchLatestConfig(true)}
            disabled={loadingLatest}
            className="nb-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-[#FFFDF8] text-[#14141A] disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingLatest ? 'animate-spin' : ''}`} />
            {loadingLatest ? 'Memuat...' : 'Muat Ulang'}
          </button>
        </div>

        {savedConfig && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-[#FFFDF8] border-2 border-[#14141A] rounded-xl p-4">
            <div>
              <span className="font-bold text-[#52525B] block">Status Iklan Global</span>
              <span className={`inline-block mt-1 px-2 py-0.5 font-extrabold border border-[#14141A] rounded-md ${savedConfig.enabled ? 'bg-[#A6EE9D]' : 'bg-[#F5F0E6]'}`}>
                {savedConfig.enabled ? 'AKTIF' : 'NONAKTIF'}
              </span>
            </div>
            <div>
              <span className="font-bold text-[#52525B] block">Slot Aktif</span>
              <span className="font-bold text-[#14141A] mt-1 block">
                {activePlacements.length > 0
                  ? activePlacements.map((p) => p.label).join(', ')
                  : 'Belum ada penempatan diaktifkan'}
              </span>
            </div>
            <div>
              <span className="font-bold text-[#52525B] block">ID Publisher</span>
              <span className="font-mono font-bold text-[#14141A] mt-0.5 block break-all">
                {savedConfig.publisherId || '-'}
              </span>
            </div>
            <div>
              <span className="font-bold text-[#52525B] block">ID Klien Iklan</span>
              <span className="font-mono font-bold text-[#14141A] mt-0.5 block break-all">
                {savedConfig.adClientId || '-'}
              </span>
            </div>
            <div className="sm:col-span-2 pt-2 border-t border-dashed border-[#14141A]/20 flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] text-[#52525B] truncate max-w-full">
                ads.txt: {savedConfig.adsTxtContent ? savedConfig.adsTxtContent.split('\n')[0] : '(kosong)'}
              </span>
              <a
                href="/ads.txt"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-bold text-[#4356D6] hover:underline shrink-0"
              >
                Buka /ads.txt
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        )}
      </div>

      <form onSubmit={handleSave} className="nb-panel bg-[#FFFDF8] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b-2 border-dashed border-[#14141A]/25">
          <div>
            <h3 className="font-display text-lg font-extrabold text-[#14141A]">Konfigurasi Google AdSense</h3>
            <p className="text-xs font-medium text-[#52525B] mt-0.5">Iklan tidak pernah ditampilkan di dalam /admin atau disimulasikan.</p>
          </div>
          <label className="flex items-center gap-2 text-xs font-extrabold px-3 py-1.5 bg-[#F7CE38] border-2 border-[#14141A] rounded-lg cursor-pointer">
            <input type="checkbox" checked={form.enabled} onChange={(e) => setForm({ ...form, enabled: e.target.checked })} className="accent-[#14141A]" />
            Aktifkan Iklan
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-extrabold mb-1">ID Publisher (pub-...)</label>
            <input maxLength={80} value={form.publisherId || ''} onChange={(e) => setForm({ ...form, publisherId: e.target.value })} placeholder="pub-0000000000000000" className="w-full px-3 py-2 text-sm font-mono border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]" />
          </div>
          <div>
            <label className="block text-xs font-extrabold mb-1">ID Klien Iklan (ca-pub-...)</label>
            <input
              maxLength={80}
              value={form.adClientId || ''}
              onChange={(e) => {
                const raw = e.target.value;
                const auto = extractAdClientId(raw);
                setForm({ ...form, adClientId: raw.length > 80 && auto ? auto : raw });
              }}
              placeholder="ca-pub-0000000000000000"
              className="w-full px-3 py-2 text-sm font-mono border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]"
            />
          </div>
        </div>

        <div className="space-y-3 pt-2 border-t-2 border-dashed border-[#14141A]/25">
          <p className="text-xs font-extrabold text-[#14141A]">Penempatan &amp; ID Slot</p>
          {ADS_PLACEMENTS.map((item) => {
            const enableField = `enable${item.key}` as keyof AdsSettings;
            const slotField = `slot${item.key}` as keyof AdsSettings;
            return (
              <div key={item.key} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                <label className="sm:col-span-4 flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(form[enableField])}
                    onChange={(e) => setForm({ ...form, [enableField]: e.target.checked })}
                    className="accent-[#14141A]"
                  />
                  {item.label}
                </label>
                <input
                  maxLength={80}
                  value={String(form[slotField] || '')}
                  onChange={(e) => setForm({ ...form, [slotField]: e.target.value })}
                  placeholder={`ID Slot untuk ${item.label}`}
                  className="sm:col-span-8 px-3 py-1.5 text-xs font-mono border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]"
                />
              </div>
            );
          })}
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
            <label className="block text-xs font-extrabold">Konten ads.txt (disajikan di /ads.txt)</label>
            <div className="flex items-center gap-2">
              {(form.adsTxtContent || '').trim().length > 0 && (
                <button
                  type="button"
                  onClick={() => setForm({ ...form, adsTxtContent: '' })}
                  className="text-[11px] font-bold text-[#F46024] hover:underline"
                >
                  Kosongkan
                </button>
              )}
              <span className="text-[11px] font-mono text-[#52525B]">{(form.adsTxtContent || '').length}/2000</span>
            </div>
          </div>
          <textarea maxLength={2000} rows={3} value={form.adsTxtContent || ''} onChange={(e) => setForm({ ...form, adsTxtContent: e.target.value })} placeholder="Kosongkan lalu simpan untuk menghapus /ads.txt" className="w-full px-3 py-2 text-xs font-mono border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]" />
          <p className="text-[11px] font-medium text-[#52525B] mt-1">
            Jika kolom ini dikosongkan lalu disimpan, halaman <span className="font-mono">/ads.txt</span> otomatis ikut terhapus (404).
          </p>
        </div>

        <button type="submit" disabled={saving} className="nb-btn px-5 py-2.5 text-xs font-bold bg-[#27B0DF] text-[#14141A] disabled:opacity-60">
          {saving ? 'Menyimpan...' : 'Simpan Pengaturan AdSense'}
        </button>
      </form>
    </div>
  );
}

export function GeneralSettingsPanel({
  site,
  payment,
  seo,
  onSaved,
}: {
  site: SiteSettings | null;
  payment: SiteSettings | null;
  seo: SeoSettings | null;
  onSaved?: (next: { site: SiteSettings; payment: SiteSettings; seo: SeoSettings }) => void;
}) {
  const { showToast } = useToast();
  const { updateBrand } = useSiteBrand();
  const [general, setGeneral] = useState<SiteSettings>(
    site || {
      id: 'general',
      siteName: 'SAPA TECH',
      tagline: 'Jelajahi Kreativitas. Kuasai Skill Digital.',
      domain: 'https://sapatech.cloud',
      contactEmail: '',
      instagramUrl: '',
      youtubeUrl: '',
      requireLoginForFreeDownloads: false,
      gaMeasurementId: '',
      searchConsoleVerification: '',
    },
  );

  const [pay, setPay] = useState<SiteSettings>(
    payment || {
      id: 'payment',
      siteName: 'SAPA TECH',
      tagline: 'Pengaturan Payment Gateway Midtrans',
      domain: 'https://sapatech.cloud',
      midtransEnabled: false,
      midtransIsProduction: false,
      midtransMerchantId: '',
      midtransClientKey: '',
      midtransServerKey: '',
    },
  );

  const [seoForm, setSeoForm] = useState<SeoSettings>(
    seo || {
      id: 'config',
      defaultTitle: 'SAPA TECH – Jelajahi Kreativitas. Kuasai Skill Digital.',
      defaultDescription:
        'Temukan tutorial desain grafis praktis, panduan Adobe Photoshop, inspirasi kreatif, tools AI, aset gratis, dan template digital premium.',
      defaultOgImage: '',
      twitterHandle: '',
      robotsAllowAll: true,
    },
  );
  const [saving, setSaving] = useState(false);
  const [showServerKey, setShowServerKey] = useState(false);
  const [midtransRuntime, setMidtransRuntime] = useState<{
    enabled: boolean;
    isProduction: boolean;
    serverKeyConfigured: boolean;
    serverKeyMode?: string;
    keyIssue?: string | null;
    keyIssueMessage?: string | null;
    source: 'env' | 'settings' | 'none';
  } | null>(null);

  const baseDomain = (general.domain || 'https://sapatech.cloud').trim().replace(/\/+$/, '');
  const effectiveFinishUrl = (pay.midtransFinishUrl || '').trim() || `${baseDomain}/payment/finish`;
  const effectiveNotificationUrl = (pay.midtransNotificationUrl || '').trim() || `${baseDomain}/api/midtrans/webhook`;
  const effectiveRecurringUrl = (pay.midtransRecurringUrl || '').trim() || `${baseDomain}/api/midtrans/recurring`;
  const effectiveAccountLinkingUrl = (pay.midtransAccountLinkingUrl || '').trim() || `${baseDomain}/api/midtrans/account-linking`;

  const syncMidtransToServer = async (cfg: SiteSettings, appUrl?: string) => {
    const token = await auth.currentUser?.getIdToken();
    if (!token) return null;
    const resolvedBase = (appUrl || cfg.domain || 'https://sapatech.cloud').trim().replace(/\/+$/, '');
    const resp = await fetch('/api/midtrans/sync-config', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        appUrl: resolvedBase,
        enabled: Boolean(cfg.midtransEnabled),
        isProduction: Boolean(cfg.midtransIsProduction),
        merchantId: (cfg.midtransMerchantId || '').trim(),
        clientKey: (cfg.midtransClientKey || '').trim(),
        serverKey: (cfg.midtransServerKey || '').trim(),
        finishUrl: (cfg.midtransFinishUrl || '').trim() || `${resolvedBase}/payment/finish`,
        notificationUrl: (cfg.midtransNotificationUrl || '').trim() || `${resolvedBase}/api/midtrans/webhook`,
        recurringUrl: (cfg.midtransRecurringUrl || '').trim() || `${resolvedBase}/api/midtrans/recurring`,
        accountLinkingUrl: (cfg.midtransAccountLinkingUrl || '').trim() || `${resolvedBase}/api/midtrans/account-linking`,
      }),
    });
    if (!resp.ok) {
      const errData = await resp.json().catch(() => ({}));
      throw new Error(errData?.error || 'Gagal menyinkronkan konfigurasi Midtrans ke server.');
    }
    const data = await resp.json();
    if (data?.config) {
      setMidtransRuntime(data.config);
    }
    return data?.config || null;
  };

  useEffect(() => {
    if (site) setGeneral(site);
  }, [site]);

  useEffect(() => {
    if (payment) setPay(payment);
  }, [payment]);

  useEffect(() => {
    if (seo) setSeoForm(seo);
  }, [seo]);

  useEffect(() => {
    let active = true;
    async function checkRuntime() {
      try {
        const resp = await fetch('/api/midtrans/config');
        if (!resp.ok) return;
        const data = await resp.json();
        if (!active) return;
        setMidtransRuntime(data);
        if (
          data?.source === 'none' &&
          payment?.midtransClientKey &&
          payment?.midtransServerKey
        ) {
          await syncMidtransToServer(payment, general.domain).catch(() => null);
        }
      } catch {
        // Ignore silent status check errors
      }
    }
    void checkRuntime();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payment?.midtransClientKey, payment?.midtransServerKey, payment?.midtransEnabled, payment?.midtransIsProduction]);

  const handleCopyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      showToast(`${label} berhasil disalin.`, 'success');
    } catch {
      showToast(`Gagal menyalin ${label}.`, 'error');
    }
  };

  const handleCopyEnvTemplate = async () => {
    const lines = [
      `APP_URL="${baseDomain}"`,
      `MIDTRANS_ENABLED=${Boolean(pay.midtransEnabled)}`,
      `MIDTRANS_IS_PRODUCTION=${Boolean(pay.midtransIsProduction)}`,
      `MIDTRANS_MERCHANT_ID=${(pay.midtransMerchantId || '').trim()}`,
      `MIDTRANS_CLIENT_KEY=${(pay.midtransClientKey || '').trim()}`,
      `MIDTRANS_SERVER_KEY=${(pay.midtransServerKey || '').trim()}`,
      `MIDTRANS_FINISH_URL="${effectiveFinishUrl}"`,
      `MIDTRANS_NOTIFICATION_URL="${effectiveNotificationUrl}"`,
      `MIDTRANS_RECURRING_URL="${effectiveRecurringUrl}"`,
      `MIDTRANS_ACCOUNT_LINKING_URL="${effectiveAccountLinkingUrl}"`,
    ].join('\n');
    await handleCopyText(lines, 'Format .env');
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const existingGeneralSnap = await getDoc(doc(db, 'siteSettings', 'general'));
      const existingGeneral = existingGeneralSnap.exists()
        ? (existingGeneralSnap.data() as SiteSettings)
        : site;

      const cleanGeneral: SiteSettings = {
        ...(existingGeneral || {}),
        id: 'general',
        siteName: (general.siteName || existingGeneral?.siteName || 'SAPA TECH').trim().slice(0, 80),
        tagline: (
          general.tagline ||
          existingGeneral?.tagline ||
          'Jelajahi Kreativitas. Kuasai Skill Digital.'
        )
          .trim()
          .slice(0, 180),
        domain: (general.domain || existingGeneral?.domain || 'https://sapatech.cloud')
          .trim()
          .replace(/\/+$/, '')
          .slice(0, 160),
        logoUrl: (existingGeneral?.logoUrl || general.logoUrl || '').trim().slice(0, 500),
        faviconUrl: (existingGeneral?.faviconUrl || general.faviconUrl || '').trim().slice(0, 500),
        footerDescription: (
          existingGeneral?.footerDescription ||
          general.footerDescription ||
          ''
        )
          .trim()
          .slice(0, 320),
        whatsappNumber: (existingGeneral?.whatsappNumber || general.whatsappNumber || '')
          .trim()
          .slice(0, 40),
        location: (existingGeneral?.location || general.location || '').trim().slice(0, 160),
        contactEmail: (general.contactEmail || '').trim().slice(0, 200),
        instagramUrl: (general.instagramUrl || '').trim().slice(0, 300),
        youtubeUrl: (general.youtubeUrl || existingGeneral?.youtubeUrl || '').trim().slice(0, 300),
        requireLoginForFreeDownloads: Boolean(general.requireLoginForFreeDownloads),
        gaMeasurementId: (general.gaMeasurementId || '').trim().slice(0, 60),
        searchConsoleVerification: (general.searchConsoleVerification || '').trim().slice(0, 120),
      };

      const cleanBase = cleanGeneral.domain || 'https://sapatech.cloud';
      const cleanPay: SiteSettings = {
        id: 'payment',
        siteName: (pay.siteName || 'SAPA TECH').trim().slice(0, 80),
        tagline: 'Pengaturan Payment Gateway Midtrans',
        domain: cleanBase.slice(0, 160),
        midtransEnabled: Boolean(pay.midtransEnabled),
        midtransIsProduction: Boolean(pay.midtransIsProduction),
        midtransMerchantId: (pay.midtransMerchantId || '').trim().slice(0, 100),
        midtransClientKey: (pay.midtransClientKey || '').trim().slice(0, 160),
        midtransServerKey: (pay.midtransServerKey || '').trim().slice(0, 160),
        midtransFinishUrl: (pay.midtransFinishUrl || '').trim().slice(0, 300) || `${cleanBase}/payment/finish`,
        midtransNotificationUrl: (pay.midtransNotificationUrl || '').trim().slice(0, 300) || `${cleanBase}/api/midtrans/webhook`,
        midtransRecurringUrl: (pay.midtransRecurringUrl || '').trim().slice(0, 300) || `${cleanBase}/api/midtrans/recurring`,
        midtransAccountLinkingUrl: (pay.midtransAccountLinkingUrl || '').trim().slice(0, 300) || `${cleanBase}/api/midtrans/account-linking`,
      };

      const cleanSeo: SeoSettings = {
        id: 'config',
        defaultTitle: (seoForm.defaultTitle || '').trim().slice(0, 160),
        defaultDescription: (seoForm.defaultDescription || '').trim().slice(0, 320),
        defaultOgImage: (seoForm.defaultOgImage || '').trim().slice(0, 500),
        twitterHandle: (seoForm.twitterHandle || '').trim().slice(0, 80),
        robotsAllowAll: seoForm.robotsAllowAll !== false,
      };

      await Promise.all([
        setDoc(doc(db, 'siteSettings', 'general'), {
          ...cleanGeneral,
          createdAt: existingGeneral?.createdAt || serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
        setDoc(doc(db, 'siteSettings', 'payment'), {
          ...cleanPay,
          createdAt: payment?.createdAt || serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
        setDoc(doc(db, 'seoSettings', 'config'), {
          ...cleanSeo,
          createdAt: seo?.createdAt || serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      ]);

      try {
        await syncMidtransToServer(cleanPay, cleanGeneral.domain);
      } catch (syncErr) {
        console.warn('Sinkronisasi Midtrans runtime gagal:', syncErr);
      }

      setGeneral(cleanGeneral);
      setPay(cleanPay);
      setSeoForm(cleanSeo);
      updateBrand(cleanGeneral);
      onSaved?.({ site: cleanGeneral, payment: cleanPay, seo: cleanSeo });
      showToast('Semua environment variable, API Midtrans, dan pengaturan SEO berhasil disimpan.', 'success');
    } catch (err) {
      console.error('Gagal menyimpan pengaturan:', err);
      showToast('Gagal menyimpan pengaturan.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const runtimeLabel =
    midtransRuntime?.source === 'env'
      ? `Aktif dari Env (${midtransRuntime.isProduction ? 'Production' : 'Sandbox'})`
      : midtransRuntime?.enabled
        ? `Aktif (${midtransRuntime.isProduction ? 'Production' : 'Sandbox'})`
        : midtransRuntime?.serverKeyConfigured
          ? 'Tersimpan (Nonaktif)'
          : 'Belum Dikonfigurasi';

  const midtransUrlFields: {
    key: 'midtransFinishUrl' | 'midtransNotificationUrl' | 'midtransRecurringUrl' | 'midtransAccountLinkingUrl';
    label: string;
    envName: string;
    value: string;
    placeholder: string;
    pagePath: string;
  }[] = [
    {
      key: 'midtransFinishUrl',
      label: 'Finish Redirect URL',
      envName: 'MIDTRANS_FINISH_URL',
      value: pay.midtransFinishUrl || '',
      placeholder: `${baseDomain}/payment/finish`,
      pagePath: '/payment/finish',
    },
    {
      key: 'midtransNotificationUrl',
      label: 'Payment Notification URL Endpoint',
      envName: 'MIDTRANS_NOTIFICATION_URL',
      value: pay.midtransNotificationUrl || '',
      placeholder: `${baseDomain}/api/midtrans/webhook`,
      pagePath: '/payment/notification',
    },
    {
      key: 'midtransRecurringUrl',
      label: 'Recurring Payment Notification URL',
      envName: 'MIDTRANS_RECURRING_URL',
      value: pay.midtransRecurringUrl || '',
      placeholder: `${baseDomain}/api/midtrans/recurring`,
      pagePath: '/payment/recurring',
    },
    {
      key: 'midtransAccountLinkingUrl',
      label: 'Account Linking Notification URL',
      envName: 'MIDTRANS_ACCOUNT_LINKING_URL',
      value: pay.midtransAccountLinkingUrl || '',
      placeholder: `${baseDomain}/api/midtrans/account-linking`,
      pagePath: '/payment/account-linking',
    },
  ];

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-3xl">
      <div className="nb-panel bg-[#FFFDF8] p-6 space-y-4">
        <h3 className="font-display text-base font-extrabold text-[#14141A]">Umum &amp; Analitik</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <input value={general.contactEmail || ''} onChange={(e) => setGeneral({ ...general, contactEmail: e.target.value })} placeholder="Email Kontak Resmi" className="px-3 py-2 text-sm border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]" />
          <input value={general.gaMeasurementId || ''} onChange={(e) => setGeneral({ ...general, gaMeasurementId: e.target.value })} placeholder="ID Pengukuran GA4 (G-...)" className="px-3 py-2 text-sm font-mono border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]" />
          <input value={general.searchConsoleVerification || ''} onChange={(e) => setGeneral({ ...general, searchConsoleVerification: e.target.value })} placeholder="Token Verifikasi Search Console" className="px-3 py-2 text-sm font-mono border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]" />
          <input value={general.instagramUrl || ''} onChange={(e) => setGeneral({ ...general, instagramUrl: e.target.value })} placeholder="URL Instagram" className="px-3 py-2 text-sm border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]" />
        </div>
        <label className="flex items-center gap-2 text-xs font-bold text-[#14141A] cursor-pointer">
          <input type="checkbox" checked={Boolean(general.requireLoginForFreeDownloads)} onChange={(e) => setGeneral({ ...general, requireLoginForFreeDownloads: e.target.checked })} className="accent-[#14141A]" />
          Wajibkan login untuk mengunduh Resource Gratis
        </label>
      </div>

      {/* All Environment Variables & Midtrans Snap API Configuration */}
      <div className="nb-panel bg-[#A6EE9D] p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b-2 border-dashed border-[#14141A]/25">
          <div className="flex items-start gap-2.5">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#F7CE38] border-2 border-[#14141A] shadow-[2px_2px_0_#14141A] shrink-0">
              <CreditCard className="w-5 h-5 text-[#14141A]" />
            </span>
            <div>
              <h3 className="font-display text-base font-extrabold text-[#14141A]">
                Environment Variable &amp; API Midtrans
              </h3>
              <p className="text-xs font-medium text-[#14141A]/80 mt-0.5">
                Semua variabel lingkungan aplikasi dan konfigurasi pembayaran Midtrans dikelola dari sini.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-block px-2.5 py-1 text-[11px] font-extrabold border-2 border-[#14141A] rounded-lg ${
                midtransRuntime?.enabled ? 'bg-[#FFFDF8] text-[#14141A]' : 'bg-[#F7CE38] text-[#14141A]'
              }`}
            >
              {runtimeLabel}
            </span>
            <button
              type="button"
              onClick={() => void handleCopyEnvTemplate()}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-extrabold bg-[#FFFDF8] border-2 border-[#14141A] rounded-lg hover:bg-[#27B0DF]"
            >
              <Copy className="w-3 h-3" />
              Salin .env
            </button>
          </div>
        </div>

        {midtransRuntime?.keyIssueMessage && (
          <div className="bg-[#F46024] text-white border-2 border-[#14141A] rounded-xl p-4 shadow-[3px_3px_0_#14141A] flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs">
              <p className="font-extrabold text-sm">Peringatan Konfigurasi Midtrans</p>
              <p className="font-medium leading-relaxed">{midtransRuntime.keyIssueMessage}</p>
              {midtransRuntime.source === 'env' && (
                <p className="font-bold opacity-95">
                  Catatan: Nilai saat ini berasal dari Environment Variable (Env/Secret) server, sehingga perubahan dari formulir ini tidak menimpa Env. Perbarui variabel tersebut di pengaturan Environment Variable/Secret platform Anda.
                </p>
              )}
            </div>
          </div>
        )}

        {!midtransRuntime?.keyIssueMessage && midtransRuntime?.source === 'env' && (
          <div className="bg-[#FFFDF8] border-2 border-[#14141A] rounded-xl p-3.5 text-xs font-medium text-[#14141A]">
            <strong>Prioritas aktif:</strong> Server saat ini membaca kunci Midtrans dari <strong>Environment Variable</strong>. Untuk mengganti kunci yang sedang dipakai, perbarui <code className="font-mono font-bold">MIDTRANS_CLIENT_KEY</code>, <code className="font-mono font-bold">MIDTRANS_SERVER_KEY</code>, atau <code className="font-mono font-bold">MIDTRANS_IS_PRODUCTION</code> di pengaturan Env/Secret platform Anda.
          </div>
        )}

        {/* APP_URL */}
        <div className="bg-[#FFFDF8] border-2 border-[#14141A] rounded-xl p-4 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-extrabold text-[#14141A]">
              URL Utama Website (<code className="font-mono text-[#4356D6]">APP_URL</code>)
            </label>
          </div>
          <input
            type="url"
            maxLength={160}
            value={general.domain || ''}
            onChange={(e) => setGeneral({ ...general, domain: e.target.value })}
            placeholder="https://sapatech.cloud"
            className="w-full px-3 py-2 text-sm font-mono border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]"
          />
          <p className="text-[11px] font-medium text-[#52525B]">
            Digunakan sebagai basis otomatis untuk URL redirect, webhook, sitemap, dan robots.txt.
          </p>
        </div>

        {/* MIDTRANS_ENABLED & MIDTRANS_IS_PRODUCTION */}
        <div className="flex flex-wrap items-center justify-between gap-4 bg-[#FFFDF8] border-2 border-[#14141A] rounded-xl p-4">
          <label className="flex items-center gap-2.5 text-xs font-extrabold text-[#14141A] cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(pay.midtransEnabled)}
              onChange={(e) => setPay({ ...pay, midtransEnabled: e.target.checked })}
              className="w-4 h-4 accent-[#14141A]"
            />
            Aktifkan Midtrans (<code className="font-mono text-[#4356D6]">MIDTRANS_ENABLED</code>)
          </label>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono font-bold text-[#52525B]">MIDTRANS_IS_PRODUCTION</span>
            <div className="inline-flex items-center gap-1 p-1 bg-[#F5F0E6] border-2 border-[#14141A] rounded-lg">
              <button
                type="button"
                onClick={() => setPay({ ...pay, midtransIsProduction: false })}
                className={`px-3 py-1 text-xs font-extrabold rounded-md transition-colors ${
                  !pay.midtransIsProduction
                    ? 'bg-[#F7CE38] text-[#14141A] border border-[#14141A]'
                    : 'text-[#52525B] hover:text-[#14141A]'
                }`}
              >
                Sandbox
              </button>
              <button
                type="button"
                onClick={() => setPay({ ...pay, midtransIsProduction: true })}
                className={`px-3 py-1 text-xs font-extrabold rounded-md transition-colors ${
                  pay.midtransIsProduction
                    ? 'bg-[#F46024] text-white border border-[#14141A]'
                    : 'text-[#52525B] hover:text-[#14141A]'
                }`}
              >
                Production
              </button>
            </div>
          </div>
        </div>

        {/* MIDTRANS Keys */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-extrabold text-[#14141A] mb-1">
              Merchant ID (<code className="font-mono text-[#4356D6]">MIDTRANS_MERCHANT_ID</code>)
            </label>
            <input
              maxLength={100}
              value={pay.midtransMerchantId || ''}
              onChange={(e) => setPay({ ...pay, midtransMerchantId: e.target.value })}
              placeholder="G123456789"
              className="w-full px-3 py-2 text-sm font-mono border-2 border-[#14141A] rounded-lg bg-[#FFFDF8]"
            />
          </div>
          <div>
            <label className="block text-xs font-extrabold text-[#14141A] mb-1">
              Client Key (<code className="font-mono text-[#4356D6]">MIDTRANS_CLIENT_KEY</code>)
            </label>
            <input
              maxLength={160}
              value={pay.midtransClientKey || ''}
              onChange={(e) => setPay({ ...pay, midtransClientKey: e.target.value })}
              placeholder={pay.midtransIsProduction ? 'Mid-client-...' : 'SB-Mid-client-...'}
              className="w-full px-3 py-2 text-sm font-mono border-2 border-[#14141A] rounded-lg bg-[#FFFDF8]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-extrabold text-[#14141A] mb-1">
              Server Key (<code className="font-mono text-[#4356D6]">MIDTRANS_SERVER_KEY</code>) — Rahasia (Khusus Admin)
            </label>
            <div className="relative">
              <input
                type={showServerKey ? 'text' : 'password'}
                maxLength={160}
                autoComplete="new-password"
                value={pay.midtransServerKey || ''}
                onChange={(e) => setPay({ ...pay, midtransServerKey: e.target.value })}
                placeholder={pay.midtransIsProduction ? 'Mid-server-...' : 'SB-Mid-server-...'}
                className="w-full pl-3 pr-10 py-2 text-sm font-mono border-2 border-[#14141A] rounded-lg bg-[#FFFDF8]"
              />
              <button
                type="button"
                onClick={() => setShowServerKey((v) => !v)}
                aria-label={showServerKey ? 'Sembunyikan Server Key' : 'Tampilkan Server Key'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#52525B] hover:text-[#14141A]"
              >
                {showServerKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>

        {/* All 4 Midtrans Redirect & Notification URLs */}
        <div className="bg-[#FFFDF8] border-2 border-[#14141A] rounded-xl p-4 sm:p-5 space-y-4">
          <p className="text-xs font-extrabold text-[#14141A] uppercase tracking-wide">
            Redirect &amp; Notification URL Endpoints
          </p>

          {midtransUrlFields.map((field) => {
            const copyTarget = (field.value || '').trim() || field.placeholder;
            return (
              <div key={field.key} className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-extrabold text-[#14141A]">
                    {field.label} (<code className="font-mono text-[#4356D6]">{field.envName}</code>)
                  </label>
                  <div className="flex items-center gap-1.5">
                    <a
                      href={field.pagePath}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold bg-[#F5F0E6] border border-[#14141A] rounded-md hover:bg-[#27B0DF]"
                    >
                      Buka
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <button
                      type="button"
                      onClick={() => void handleCopyText(copyTarget, field.label)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold bg-[#F7CE38] border border-[#14141A] rounded-md hover:bg-[#A6EE9D]"
                    >
                      <Copy className="w-3 h-3" />
                      Salin
                    </button>
                  </div>
                </div>
                <input
                  type="url"
                  maxLength={300}
                  value={field.value}
                  onChange={(e) => setPay({ ...pay, [field.key]: e.target.value })}
                  placeholder={field.placeholder}
                  className="w-full px-3 py-2 text-xs font-mono border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]"
                />
              </div>
            );
          })}

          <div className="flex items-start gap-2 text-[11px] font-medium text-[#52525B] pt-2 border-t border-dashed border-[#14141A]/20">
            <ShieldCheck className="w-4 h-4 text-[#4356D6] shrink-0 mt-0.5" />
            <span>
              Tempel URL di atas ke <strong>Dashboard Midtrans &gt; Settings &gt; Configuration</strong> (Finish Redirect URL, Payment Notification URL, Recurring Notification URL, dan Account Linking Notification URL). Server Key tidak pernah dikirim ke browser pembeli. Jika dikosongkan, setiap URL otomatis mengikuti <code className="font-mono font-bold text-[#14141A]">APP_URL</code>.
            </span>
          </div>
        </div>
      </div>

      <div className="nb-panel bg-[#FFFDF8] p-6 space-y-4">
        <h3 className="font-display text-base font-extrabold text-[#14141A]">SEO Global Bawaan</h3>
        <input value={seoForm.defaultTitle} onChange={(e) => setSeoForm({ ...seoForm, defaultTitle: e.target.value })} placeholder="Judul Situs Bawaan" className="w-full px-3 py-2 text-sm border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]" />
        <textarea rows={2} value={seoForm.defaultDescription} onChange={(e) => setSeoForm({ ...seoForm, defaultDescription: e.target.value })} placeholder="Deskripsi Meta Bawaan" className="w-full px-3 py-2 text-sm border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]" />
      </div>

      <button type="submit" disabled={saving} className="nb-btn px-6 py-3 text-xs font-bold bg-[#F7CE38] text-[#14141A] disabled:opacity-60">
        {saving ? 'Menyimpan...' : 'Simpan Semua Pengaturan'}
      </button>
    </form>
  );
}
