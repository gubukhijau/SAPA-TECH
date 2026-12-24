import { useState, type FormEvent } from 'react';
import { Eye, PenLine, X } from 'lucide-react';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { calculateReadingTime, makeId, normalizeCanonicalUrl, slugify } from '../../lib/utils';
import type { Article, ArticleStatus, Category } from '../../types/models';
import { RichTextRenderer } from '../RichTextRenderer';

interface Props {
  article: Article | null;
  categories: Category[];
  onClose: () => void;
  onSaved: () => void;
}

const SNIPPETS: { label: string; text: string }[] = [
  { label: 'H2', text: '\n## Judul Bagian\n' },
  { label: 'H3', text: '\n### Subjudul\n' },
  { label: 'Tebal', text: '**teks penting**' },
  { label: 'Miring', text: '*teks miring*' },
  { label: 'Daftar', text: '\n- Poin pertama\n- Poin kedua\n' },
  { label: 'Kutipan', text: '\n> Catatan editorial atau kutipan.\n' },
  { label: 'Tautan', text: '[Label tautan](https://sapatech.cloud)' },
  { label: 'Gambar', text: '\n![Deskripsi teks alt](/src/assets/images/hero_editorial_studio_1797872964007.jpg "Keterangan gambar")\n' },
  { label: 'Tabel', text: '\n| Kolom A | Kolom B |\n| --- | --- |\n| Nilai 1 | Nilai 2 |\n' },
  { label: 'Kode', text: '\n```text\nPintasan Photoshop atau cuplikan CSS\n```\n' },
  { label: 'YouTube', text: '\n[youtube](https://www.youtube.com/watch?v=VIDEO_ID)\n' },
];

export function ArticleEditorModal({ article, categories, onClose, onSaved }: Props) {
  const { user, profile, isAdmin } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'write' | 'preview'>('write');
  const [title, setTitle] = useState(article?.title || '');
  const [slug, setSlug] = useState(article?.slug || '');
  const [excerpt, setExcerpt] = useState(article?.excerpt || '');
  const [body, setBody] = useState(article?.body || '');
  const [categoryId, setCategoryId] = useState(article?.categoryId || categories[0]?.id || 'cat-graphic-design');
  const [tags, setTags] = useState(article?.tags || '');
  const [featuredImage, setFeaturedImage] = useState(article?.featuredImage || '');
  const [featuredImageAlt, setFeaturedImageAlt] = useState(article?.featuredImageAlt || '');
  const [status, setStatus] = useState<ArticleStatus>(article?.status || 'draft');
  const [featured, setFeatured] = useState(Boolean(article?.featured));
  const [scheduledFor, setScheduledFor] = useState(article?.scheduledFor || '');
  const [seoTitle, setSeoTitle] = useState(article?.seoTitle || '');
  const [metaDescription, setMetaDescription] = useState(article?.metaDescription || '');
  const [focusKeyword, setFocusKeyword] = useState(article?.focusKeyword || '');
  const [canonicalUrl, setCanonicalUrl] = useState(article?.canonicalUrl || '');
  const [saving, setSaving] = useState(false);

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (!article) {
      const autoSlug = slugify(val);
      setSlug(autoSlug);
      setCanonicalUrl(autoSlug ? `https://sapatech.cloud/tutorials/${autoSlug}` : '');
    }
  };

  const insertSnippet = (snippet: string) => {
    setBody((prev) => `${prev}${snippet}`);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const finalSlug = slugify(slug || title);
    if (!finalSlug || title.trim().length < 3) {
      showToast('Masukkan judul yang valid (minimal 3 karakter).', 'error');
      return;
    }

    setSaving(true);
    try {
      const selectedCat = categories.find((c) => c.id === categoryId);
      const readingTime = calculateReadingTime(body);
      const finalStatus: ArticleStatus = isAdmin ? status : status === 'archived' ? 'archived' : 'draft';
      const id = article?.id || makeId('art');

      const baseData = {
        id,
        title: title.trim().slice(0, 200),
        slug: finalSlug.slice(0, 200),
        excerpt: excerpt.trim().slice(0, 500),
        body: body.slice(0, 120000),
        categoryId,
        categoryName: selectedCat?.name || 'Tutorial',
        tags: tags.trim().slice(0, 500),
        featuredImage: featuredImage.trim().slice(0, 600),
        featuredImageAlt: featuredImageAlt.trim().slice(0, 240),
        authorUid: article?.authorUid || user.uid,
        authorName: article?.authorName || profile?.displayName || user.displayName || 'SAPA TECH Editorial',
        status: finalStatus,
        featured: isAdmin ? featured : false,
        seoTitle: (seoTitle.trim() || `${title.trim()} | SAPA TECH`).slice(0, 200),
        metaDescription: (metaDescription.trim() || excerpt.trim()).slice(0, 360),
        focusKeyword: focusKeyword.trim().slice(0, 120),
        canonicalUrl: normalizeCanonicalUrl(canonicalUrl, `/tutorials/${finalSlug}`).slice(0, 400),
        readingTime,
        scheduledFor: scheduledFor.trim().slice(0, 64),
        publishedAt:
          finalStatus === 'published'
            ? article?.publishedAt || new Date().toISOString()
            : article?.publishedAt || '',
      };

      if (article) {
        if (isAdmin) {
          await updateDoc(doc(db, 'articles', id), {
            ...baseData,
            updatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(doc(db, 'articles', id), {
            title: baseData.title,
            slug: baseData.slug,
            excerpt: baseData.excerpt,
            featuredImage: baseData.featuredImage,
            featuredImageAlt: baseData.featuredImageAlt,
            body: baseData.body,
            categoryId: baseData.categoryId,
            categoryName: baseData.categoryName,
            tags: baseData.tags,
            seoTitle: baseData.seoTitle,
            metaDescription: baseData.metaDescription,
            focusKeyword: baseData.focusKeyword,
            canonicalUrl: baseData.canonicalUrl,
            readingTime: baseData.readingTime,
            status: finalStatus,
            updatedAt: serverTimestamp(),
          });
        }
      } else {
        await setDoc(doc(db, 'articles', id), {
          ...baseData,
          viewCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      showToast(
        article ? 'Artikel diperbarui.' : finalStatus === 'published' ? 'Artikel diterbitkan.' : 'Draf disimpan.',
        'success',
      );
      onSaved();
    } catch (err) {
      handleFirestoreError(err, article ? OperationType.UPDATE : OperationType.CREATE, 'articles');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#14141A]/60 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="nb-panel bg-[#FFFDF8] w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 bg-[#A6EE9D] border-b-2 border-[#14141A] flex items-center justify-between gap-4 shrink-0">
          <h2 className="font-display text-lg font-extrabold text-[#14141A]">
            {article ? 'Edit Artikel' : 'Artikel Baru'}
          </h2>
          <div className="flex items-center gap-2">
            <div className="flex border-2 border-[#14141A] rounded-lg bg-[#FFFDF8] p-0.5">
              <button
                type="button"
                onClick={() => setTab('write')}
                className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold rounded-md ${
                  tab === 'write' ? 'bg-[#F7CE38] text-[#14141A]' : 'text-[#52525B]'
                }`}
              >
                <PenLine className="w-3.5 h-3.5" />
                Tulis
              </button>
              <button
                type="button"
                onClick={() => setTab('preview')}
                className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold rounded-md ${
                  tab === 'preview' ? 'bg-[#F7CE38] text-[#14141A]' : 'text-[#52525B]'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                Pratinjau
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup editor"
              className="p-1.5 rounded-lg border-2 border-[#14141A] bg-[#FFFDF8] text-[#14141A] hover:bg-[#F46024] hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 sm:p-6 space-y-6 flex-1">
          {tab === 'preview' ? (
            <div className="max-w-[70ch] mx-auto py-4">
              <span className="inline-block px-2 py-0.5 text-xs font-bold bg-[#F7CE38] border border-[#14141A] rounded-md mb-2">
                {calculateReadingTime(body)} menit baca · {status === 'published' ? 'Terbit' : status === 'draft' ? 'Draf' : status === 'scheduled' ? 'Terjadwal' : 'Arsip'}
              </span>
              <h1 className="font-display text-3xl font-extrabold text-[#14141A]">{title || 'Artikel Tanpa Judul'}</h1>
              <p className="mt-3 text-base text-[#52525B]">{excerpt}</p>
              <div className="mt-6 pt-6 border-t-2 border-dashed border-[#14141A]/25">
                <RichTextRenderer content={body || '*Belum ada isi artikel.*'} />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-8 space-y-4">
                <div>
                  <label className="block text-xs font-extrabold text-[#14141A] mb-1">Judul Artikel</label>
                  <input
                    required
                    value={title}
                    onChange={(e) => handleTitleChange(e.target.value)}
                    placeholder="Cara Membuat Poster Profesional Menggunakan Photoshop"
                    className="w-full px-3.5 py-2.5 text-sm border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-[#14141A] mb-1">Slug URL (/tutorials/slug)</label>
                  <input
                    required
                    value={slug}
                    onChange={(e) => setSlug(slugify(e.target.value))}
                    className="w-full px-3.5 py-2 text-xs font-mono border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-[#14141A] mb-1">Ringkasan</label>
                  <textarea
                    rows={2}
                    required
                    value={excerpt}
                    onChange={(e) => setExcerpt(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]"
                  />
                </div>

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <label className="text-xs font-extrabold text-[#14141A]">Isi Artikel (Markdown &amp; Blok Kaya)</label>
                    <span className="text-[11px] font-mono font-bold text-[#52525B] tabular-nums">{calculateReadingTime(body)} menit baca</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 p-2 border-2 border-b-0 border-[#14141A] rounded-t-xl bg-[#F7CE38]">
                    {SNIPPETS.map((s) => (
                      <button
                        key={s.label}
                        type="button"
                        onClick={() => insertSnippet(s.text)}
                        className="px-2 py-1 text-[11px] font-bold border-[1.5px] border-[#14141A] rounded-md bg-[#FFFDF8] hover:bg-[#A6EE9D]"
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={14}
                    required
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    className="w-full px-3.5 py-3 text-sm font-mono border-2 border-[#14141A] rounded-b-xl bg-[#F5F0E6] focus:outline-none focus:bg-white"
                  />
                </div>
              </div>

              <div className="lg:col-span-4 space-y-4 lg:border-l-2 lg:border-dashed lg:border-[#14141A]/25 lg:pl-6">
                <div>
                  <label className="block text-xs font-extrabold text-[#14141A] mb-1">Status Publikasi</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as ArticleStatus)}
                    className="w-full px-3 py-2 text-sm font-bold border-2 border-[#14141A] rounded-lg bg-[#FFFDF8]"
                  >
                    <option value="draft">Draf</option>
                    {isAdmin && <option value="scheduled">Terjadwal</option>}
                    {isAdmin && <option value="published">Terbit</option>}
                    <option value="archived">Arsip</option>
                  </select>
                  {!isAdmin && (
                    <p className="mt-1 text-[11px] font-medium text-[#52525B]">
                      Penulis menyimpan draf untuk ditinjau Super Admin sebelum diterbitkan.
                    </p>
                  )}
                </div>

                {status === 'scheduled' && isAdmin && (
                  <div>
                    <label className="block text-xs font-extrabold text-[#14141A] mb-1">Jadwal Tayang</label>
                    <input
                      type="datetime-local"
                      value={scheduledFor}
                      onChange={(e) => setScheduledFor(e.target.value)}
                      className="w-full px-3 py-2 text-xs border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-extrabold text-[#14141A] mb-1">Kategori</label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-bold border-2 border-[#14141A] rounded-lg bg-[#FFFDF8]"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-[#14141A] mb-1">Tag (pisahkan dengan koma)</label>
                  <input
                    value={tags}
                    onChange={(e) => setTags(e.target.value)}
                    placeholder="photoshop, poster, layout"
                    className="w-full px-3 py-2 text-xs border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-[#14141A] mb-1">URL Gambar Utama</label>
                  <input
                    value={featuredImage}
                    onChange={(e) => setFeaturedImage(e.target.value)}
                    placeholder="/src/assets/images/..."
                    className="w-full px-3 py-2 text-xs border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-[#14141A] mb-1">Teks Alt Gambar</label>
                  <input
                    value={featuredImageAlt}
                    onChange={(e) => setFeaturedImageAlt(e.target.value)}
                    className="w-full px-3 py-2 text-xs border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]"
                  />
                </div>

                {isAdmin && (
                  <label className="flex items-center gap-2 text-xs font-bold text-[#14141A] cursor-pointer px-3 py-2 bg-[#A6EE9D] border-2 border-[#14141A] rounded-lg">
                    <input
                      type="checkbox"
                      checked={featured}
                      onChange={(e) => setFeatured(e.target.checked)}
                      className="accent-[#14141A]"
                    />
                    Tampilkan sebagai Artikel Unggulan di beranda
                  </label>
                )}

                <div className="pt-4 border-t-2 border-dashed border-[#14141A]/25 space-y-3">
                  <h3 className="font-display text-xs font-extrabold text-[#14141A]">Pengaturan SEO</h3>
                  <input
                    value={seoTitle}
                    onChange={(e) => setSeoTitle(e.target.value)}
                    placeholder="Judul SEO"
                    className="w-full px-3 py-2 text-xs border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]"
                  />
                  <textarea
                    rows={2}
                    value={metaDescription}
                    onChange={(e) => setMetaDescription(e.target.value)}
                    placeholder="Deskripsi Meta (120–160 karakter)"
                    className="w-full px-3 py-2 text-xs border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]"
                  />
                  <input
                    value={focusKeyword}
                    onChange={(e) => setFocusKeyword(e.target.value)}
                    placeholder="Kata Kunci Fokus"
                    className="w-full px-3 py-2 text-xs border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]"
                  />
                  <input
                    value={canonicalUrl}
                    onChange={(e) => setCanonicalUrl(e.target.value)}
                    placeholder="URL Kanonikal"
                    className="w-full px-3 py-2 text-xs border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="pt-4 border-t-2 border-dashed border-[#14141A]/25 flex items-center justify-end gap-3">
            <button type="button" onClick={onClose} className="nb-btn px-4 py-2 text-xs font-bold bg-[#FFFDF8] text-[#14141A]">
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="nb-btn px-5 py-2 text-xs font-bold bg-[#27B0DF] text-[#14141A] disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : 'Simpan Artikel'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
