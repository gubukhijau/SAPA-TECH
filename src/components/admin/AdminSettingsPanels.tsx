import { useState, type FormEvent } from 'react';
import { Trash2 } from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useToast } from '../../context/ToastContext';
import { makeId, slugify } from '../../lib/utils';
import type { AdsSettings, Category, LegalPage, SeoSettings, SiteSettings } from '../../types/models';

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
          createdAt: serverTimestamp(),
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

export function AdsSettingsPanel({ initial }: { initial: AdsSettings | null }) {
  const { showToast } = useToast();
  const [form, setForm] = useState<AdsSettings>(
    initial || {
      id: 'config',
      enabled: false,
      publisherId: '',
      adClientId: '',
      slotArticleTop: '',
      slotArticleMiddle: '',
      slotArticleBottom: '',
      slotSidebar: '',
      slotHomepage: '',
      enableArticleTop: false,
      enableArticleMiddle: false,
      enableArticleBottom: false,
      enableSidebar: false,
      enableHomepage: false,
      adsTxtContent: '# Atur ID publisher Google AdSense terverifikasi Anda di sini.',
    },
  );
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await setDoc(doc(db, 'adsSettings', 'config'), {
        ...form,
        id: 'config',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await fetch('/api/seo/ads-txt-preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: form.adsTxtContent || '# SAPA TECH ads.txt' }),
      });
      showToast('Pengaturan AdSense disimpan dan pratinjau /ads.txt diperbarui.', 'success');
    } catch {
      showToast('Gagal menyimpan pengaturan AdSense.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="nb-panel bg-[#FFFDF8] p-6 space-y-5 max-w-3xl">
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
          <input value={form.publisherId || ''} onChange={(e) => setForm({ ...form, publisherId: e.target.value })} placeholder="pub-0000000000000000" className="w-full px-3 py-2 text-sm font-mono border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]" />
        </div>
        <div>
          <label className="block text-xs font-extrabold mb-1">ID Klien Iklan (ca-pub-...)</label>
          <input value={form.adClientId || ''} onChange={(e) => setForm({ ...form, adClientId: e.target.value })} placeholder="ca-pub-0000000000000000" className="w-full px-3 py-2 text-sm font-mono border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]" />
        </div>
      </div>

      <div className="space-y-3 pt-2 border-t-2 border-dashed border-[#14141A]/25">
        <p className="text-xs font-extrabold text-[#14141A]">Penempatan &amp; ID Slot</p>
        {[
          { key: 'ArticleTop', label: 'Atas Artikel' },
          { key: 'ArticleMiddle', label: 'Tengah Artikel' },
          { key: 'ArticleBottom', label: 'Bawah Artikel' },
          { key: 'Sidebar', label: 'Sidebar' },
          { key: 'Homepage', label: 'Beranda' },
        ].map((item) => {
          const enableField = `enable${item.key}` as keyof AdsSettings;
          const slotField = `slot${item.key}` as keyof AdsSettings;
          return (
            <div key={item.key} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
              <label className="sm:col-span-4 flex items-center gap-2 text-xs font-bold">
                <input
                  type="checkbox"
                  checked={Boolean(form[enableField])}
                  onChange={(e) => setForm({ ...form, [enableField]: e.target.checked })}
                  className="accent-[#14141A]"
                />
                {item.label}
              </label>
              <input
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
        <label className="block text-xs font-extrabold mb-1">Konten ads.txt (disajikan di /ads.txt)</label>
        <textarea rows={3} value={form.adsTxtContent || ''} onChange={(e) => setForm({ ...form, adsTxtContent: e.target.value })} className="w-full px-3 py-2 text-xs font-mono border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]" />
      </div>

      <button type="submit" disabled={saving} className="nb-btn px-5 py-2.5 text-xs font-bold bg-[#27B0DF] text-[#14141A] disabled:opacity-60">
        {saving ? 'Menyimpan...' : 'Simpan Pengaturan AdSense'}
      </button>
    </form>
  );
}

export function GeneralSettingsPanel({
  site,
  payment,
  seo,
}: {
  site: SiteSettings | null;
  payment: SiteSettings | null;
  seo: SeoSettings | null;
}) {
  const { showToast } = useToast();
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
      tagline: 'Pengaturan Pembayaran Manual',
      domain: 'https://sapatech.cloud',
      bankName: '',
      bankAccountNumber: '',
      bankAccountHolder: '',
      qrisImageUrl: '',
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

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await Promise.all([
        setDoc(doc(db, 'siteSettings', 'general'), {
          ...general,
          id: 'general',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
        setDoc(doc(db, 'siteSettings', 'payment'), {
          ...pay,
          id: 'payment',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
        setDoc(doc(db, 'seoSettings', 'config'), {
          ...seoForm,
          id: 'config',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      ]);
      showToast('Pengaturan situs, pembayaran, dan SEO berhasil disimpan.', 'success');
    } catch {
      showToast('Gagal menyimpan pengaturan.', 'error');
    } finally {
      setSaving(false);
    }
  };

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

      <div className="nb-panel bg-[#A6EE9D] p-6 space-y-4">
        <h3 className="font-display text-base font-extrabold text-[#14141A]">Instruksi Pembayaran Manual</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <input value={pay.bankName || ''} onChange={(e) => setPay({ ...pay, bankName: e.target.value })} placeholder="Nama Bank (mis. BCA / Mandiri)" className="px-3 py-2 text-sm border-2 border-[#14141A] rounded-lg bg-[#FFFDF8]" />
          <input value={pay.bankAccountNumber || ''} onChange={(e) => setPay({ ...pay, bankAccountNumber: e.target.value })} placeholder="Nomor Rekening" className="px-3 py-2 text-sm font-mono border-2 border-[#14141A] rounded-lg bg-[#FFFDF8]" />
          <input value={pay.bankAccountHolder || ''} onChange={(e) => setPay({ ...pay, bankAccountHolder: e.target.value })} placeholder="Nama Pemilik Rekening" className="px-3 py-2 text-sm border-2 border-[#14141A] rounded-lg bg-[#FFFDF8]" />
          <input value={pay.qrisImageUrl || ''} onChange={(e) => setPay({ ...pay, qrisImageUrl: e.target.value })} placeholder="URL Gambar QRIS Valid (https://...)" className="px-3 py-2 text-sm border-2 border-[#14141A] rounded-lg bg-[#FFFDF8]" />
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
