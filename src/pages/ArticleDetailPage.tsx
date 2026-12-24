import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Bookmark, Printer, Share2 } from 'lucide-react';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ASSETS, formatDate, normalizeCanonicalUrl, updatePageMeta } from '../lib/utils';
import type { Article } from '../types/models';
import { extractHeadings, RichTextRenderer } from '../components/RichTextRenderer';
import { SafeImage } from '../components/SafeImage';
import { AdSlot } from '../components/AdSlot';
import { ArticleCard } from '../components/ArticleCard';

export function ArticleDetailPage() {
  const { slug } = useParams();
  const { user, isAdmin } = useAuth();
  const { showToast } = useToast();
  const [article, setArticle] = useState<Article | null>(null);
  const [related, setRelated] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingFav, setSavingFav] = useState(false);

  useEffect(() => {
    async function loadArticle() {
      if (!slug) return;
      setLoading(true);
      try {
        const snap = await getDocs(
          query(
            collection(db, 'articles'),
            where('slug', '==', slug),
            where('status', '==', 'published'),
            limit(1),
          ),
        );

        let found: Article | null = snap.docs.length ? (snap.docs[0].data() as Article) : null;

        if (!found && isAdmin) {
          const adminSnap = await getDocs(
            query(collection(db, 'articles'), where('slug', '==', slug), limit(1)),
          );
          if (adminSnap.docs.length) {
            found = adminSnap.docs[0].data() as Article;
          }
        }

        setArticle(found);

        if (found) {
          updatePageMeta({
            title: found.seoTitle || `${found.title} | SAPA TECH`,
            description: found.metaDescription || found.excerpt,
            canonical: normalizeCanonicalUrl(found.canonicalUrl, `/tutorials/${found.slug}`),
            ogType: 'article',
            ogImage: found.featuredImage,
            robots: 'index, follow',
          });

          const relSnap = await getDocs(
            query(
              collection(db, 'articles'),
              where('status', '==', 'published'),
              where('categoryId', '==', found.categoryId),
              limit(5),
            ),
          );
          setRelated(
            relSnap.docs
              .map((d) => d.data() as Article)
              .filter((a) => a.id !== found?.id)
              .slice(0, 4),
          );
        } else {
          updatePageMeta({
            title: 'Artikel Tidak Ditemukan | SAPA TECH',
            description: 'Artikel atau tutorial yang Anda cari tidak tersedia.',
            robots: 'noindex, nofollow',
          });
        }
      } catch (err) {
        console.error('Error loading article:', err);
      } finally {
        setLoading(false);
      }
    }

    void loadArticle();
  }, [slug, isAdmin]);

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('Tautan artikel berhasil disalin.', 'success');
    } catch {
      showToast('Salin URL dari bilah alamat browser untuk membagikan.', 'info');
    }
  };

  const handleFavorite = async () => {
    if (!user || !article) {
      showToast('Masuk untuk menyimpan artikel ke favorit.', 'info');
      return;
    }
    setSavingFav(true);
    try {
      const id = `fav-${user.uid}-${article.id}`.slice(0, 128);
      await setDoc(doc(db, 'favorites', id), {
        id,
        userId: user.uid,
        itemType: 'article',
        itemId: article.id,
        itemTitle: article.title,
        itemSlug: article.slug,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast('Disimpan ke favorit Anda.', 'success');
    } catch (err) {
      console.error(err);
      showToast('Gagal menyimpan ke favorit.', 'error');
    } finally {
      setSavingFav(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-[#F5F0E6] min-h-[70vh]">
        <div className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-6 animate-pulse">
          <div className="h-4 w-48 bg-[#FFFDF8]" />
          <div className="h-12 w-3/4 bg-[#FFFDF8]" />
          <div className="aspect-[16/9] bg-[#FFFDF8] border-2 border-[#14141A] rounded-2xl" />
        </div>
      </div>
    );
  }

  if (!article) {
    return (
      <div className="bg-[#F5F0E6] min-h-[65vh] flex items-center justify-center px-4 py-20">
        <div className="nb-panel bg-[#FFFDF8] max-w-md w-full p-8 text-center">
          <h1 className="font-display text-2xl font-extrabold text-[#14141A]">Artikel tidak ditemukan</h1>
          <p className="mt-2 text-sm text-[#52525B]">
            Tutorial ini mungkin masih dalam peninjauan draf atau alamat URL telah dipindahkan.
          </p>
          <Link to="/" className="nb-btn mt-6 inline-block px-6 py-2.5 text-sm font-bold bg-[#F7CE38] text-[#14141A]">
            Kembali ke Beranda
          </Link>
        </div>
      </div>
    );
  }

  const headings = extractHeadings(article.body);
  const splitIdx = Math.floor(article.body.length / 2);
  const middleBreak = article.body.indexOf('\n\n', splitIdx);
  const bodyPart1 = middleBreak > 0 ? article.body.slice(0, middleBreak) : article.body;
  const bodyPart2 = middleBreak > 0 ? article.body.slice(middleBreak) : '';

  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article',
        headline: article.title,
        description: article.excerpt,
        author: { '@type': 'Person', name: article.authorName },
        publisher: { '@type': 'Organization', name: 'SAPA TECH', url: 'https://sapatech.cloud' },
        datePublished: article.publishedAt || undefined,
        mainEntityOfPage: `https://sapatech.cloud/tutorials/${article.slug}`,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Beranda', item: 'https://sapatech.cloud/' },
          { '@type': 'ListItem', position: 2, name: article.categoryName || 'Tutorial' },
          { '@type': 'ListItem', position: 3, name: article.title },
        ],
      },
    ],
  };

  return (
    <div className="bg-[#F5F0E6]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, '\\u003c'),
        }}
      />

      <article className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
        <nav aria-label="Breadcrumb" className="no-print text-xs font-bold text-[#52525B] mb-5 flex flex-wrap items-center gap-2">
          <Link to="/" className="hover:text-[#14141A] underline-offset-2 hover:underline">Beranda</Link>
          <span aria-hidden="true">/</span>
          <span>{article.categoryName || 'Tutorial'}</span>
          <span aria-hidden="true">/</span>
          <span className="text-[#14141A] truncate max-w-xs">{article.title}</span>
        </nav>

        {article.status !== 'published' && (
          <div className="no-print mb-6 border-2 border-[#14141A] rounded-xl bg-[#F7CE38] px-4 py-3 text-xs font-bold text-[#14141A]">
            Pratinjau Admin: Artikel ini saat ini berstatus <strong>{article.status}</strong> dan belum terlihat oleh publik.
          </div>
        )}

        <header className="nb-panel bg-[#FFFDF8] p-6 sm:p-8 lg:p-10 mb-8">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold mb-4">
            <span className="px-2.5 py-1 bg-[#A6EE9D] border-[1.5px] border-[#14141A] rounded-md">
              {article.categoryName || 'Tutorial'}
            </span>
            <span className="text-[#52525B] font-mono">
              {article.readingTime} menit baca
              {article.publishedAt ? ` · ${formatDate(article.publishedAt)}` : ''}
            </span>
          </div>

          <h1 className="font-display text-2xl sm:text-4xl lg:text-[42px] font-extrabold leading-[1.1] tracking-[-0.03em] text-[#14141A] max-w-4xl">
            {article.title}
          </h1>

          <p className="mt-4 text-sm sm:text-base text-[#52525B] leading-relaxed max-w-3xl font-medium">
            {article.excerpt}
          </p>

          <div className="mt-6 pt-5 border-t-2 border-dashed border-[#14141A]/20 flex flex-wrap items-center justify-between gap-4">
            <div className="text-sm font-medium">
              <span className="text-[#52525B]">Oleh </span>
              <span className="font-extrabold text-[#14141A]">{article.authorName}</span>
            </div>

            <div className="no-print flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleFavorite}
                disabled={savingFav}
                className="nb-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-[#F7CE38] text-[#14141A]"
              >
                <Bookmark className="w-3.5 h-3.5" />
                Simpan
              </button>
              <button
                type="button"
                onClick={handleShare}
                className="nb-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-[#FFFDF8] text-[#14141A]"
              >
                <Share2 className="w-3.5 h-3.5" />
                Bagikan
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="nb-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-[#FFFDF8] text-[#14141A]"
              >
                <Printer className="w-3.5 h-3.5" />
                Cetak
              </button>
            </div>
          </div>
        </header>

        <figure className="mb-8 w-full">
          <SafeImage
            src={article.featuredImage || ASSETS.hero}
            alt={article.featuredImageAlt || article.title}
            className="w-full aspect-[16/9] object-cover border-2 border-[#14141A] rounded-2xl shadow-[4px_4px_0_#14141A]"
          />
          {article.featuredImageAlt && (
            <figcaption className="mt-2.5 text-xs font-medium text-[#52525B]">
              {article.featuredImageAlt}
            </figcaption>
          )}
        </figure>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          <div className="lg:col-span-8 nb-panel bg-[#FFFDF8] p-6 sm:p-8 lg:p-10 min-w-0">
            <AdSlot placement="articleTop" />
            <RichTextRenderer content={bodyPart1} />
            {bodyPart2 && (
              <>
                <AdSlot placement="articleMiddle" />
                <RichTextRenderer content={bodyPart2} />
              </>
            )}
            <AdSlot placement="articleBottom" />

            {article.tags && (
              <div className="mt-8 pt-5 border-t-2 border-dashed border-[#14141A]/20 text-xs font-bold text-[#52525B] flex flex-wrap gap-2">
                <span className="text-[#14141A]">Topik:</span>
                {article.tags.split(',').map((t) => (
                  <span key={t.trim()} className="px-2 py-0.5 bg-[#F5F0E6] border border-[#14141A] rounded-md text-[#14141A]">
                    {t.trim()}
                  </span>
                ))}
              </div>
            )}
          </div>

          <aside className="no-print lg:col-span-4 space-y-6 lg:sticky lg:top-24">
            {headings.length > 0 && (
              <div className="nb-panel bg-[#A6EE9D] p-5">
                <h2 className="font-display text-sm font-extrabold text-[#14141A] mb-3">
                  Daftar Isi
                </h2>
                <nav aria-label="Daftar isi" className="space-y-2">
                  {headings.map((h) => (
                    <a
                      key={h.id}
                      href={`#${h.id}`}
                      className={`block text-xs font-semibold text-[#14141A]/85 hover:text-[#14141A] hover:underline ${
                        h.level > 2 ? 'pl-3' : ''
                      }`}
                    >
                      {h.text}
                    </a>
                  ))}
                </nav>
              </div>
            )}

            <AdSlot placement="sidebar" />

            <div className="nb-panel bg-[#4356D6] text-white p-6">
              <h2 className="font-display text-base font-extrabold">
                Jelajahi Template
              </h2>
              <p className="mt-2 text-xs text-white/85 leading-relaxed">
                Latihan lebih cepat dengan file starter PSD, AI, dan identitas merek modular di toko SAPA TECH.
              </p>
              <Link
                to="/store"
                className="nb-btn mt-4 inline-block px-4 py-2 text-xs font-bold bg-[#F7CE38] text-[#14141A]"
              >
                Kunjungi Toko Digital
              </Link>
            </div>
          </aside>
        </div>

        {/* Related Tutorials — Mandatory .article-grid */}
        {related.length > 0 && (
          <section className="no-print mt-14 pt-10 border-t-2 border-dashed border-[#4356D6]/50">
            <h2 className="font-display text-2xl font-extrabold text-[#14141A] mb-6">
              Tutorial Terkait
            </h2>
            <div className="article-grid">
              {related.map((rel) => (
                <ArticleCard key={rel.id} article={rel} />
              ))}
            </div>
          </section>
        )}
      </article>
    </div>
  );
}
