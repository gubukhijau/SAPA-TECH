import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { DEFAULT_CATEGORIES } from '../lib/seedData';
import { updatePageMeta } from '../lib/utils';
import type { Article, Category } from '../types/models';
import { ArticleCard } from '../components/ArticleCard';

export function CategoryPage({ isSearch = false }: { isSearch?: boolean }) {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const searchQuery = (searchParams.get('q') || '').trim().toLowerCase();

  const [articles, setArticles] = useState<Article[]>([]);
  const [categories, setCategories] = useState<Category[]>(
    DEFAULT_CATEGORIES.map((c) => ({ ...c })),
  );
  const [loading, setLoading] = useState(true);

  const activeCategory = categories.find((c) => c.slug === slug);

  useEffect(() => {
    const pageTitle = isSearch
      ? `Pencarian: ${searchQuery || 'Semua Tutorial'} | SAPA TECH`
      : `${activeCategory?.name || 'Artikel'} | SAPA TECH`;

    updatePageMeta({
      title: pageTitle,
      description:
        activeCategory?.description ||
        'Jelajahi tutorial desain grafis terkurasi, alur kerja Photoshop, dan artikel teknologi kreatif di SAPA TECH.',
      canonical: isSearch ? undefined : `https://sapatech.cloud/category/${slug || ''}`,
      robots: isSearch ? 'noindex, follow' : 'index, follow',
    });

    async function load() {
      setLoading(true);
      try {
        const [artSnap, catSnap] = await Promise.all([
          getDocs(
            query(
              collection(db, 'articles'),
              where('status', '==', 'published'),
              limit(60),
            ),
          ),
          getDocs(query(collection(db, 'categories'), limit(30))),
        ]);

        const loadedCats = catSnap.docs.length
          ? catSnap.docs.map((d) => d.data() as Category).sort((a, b) => a.sortOrder - b.sortOrder)
          : DEFAULT_CATEGORIES.map((c) => ({ ...c }));

        setCategories(loadedCats);

        let list = artSnap.docs.map((d) => d.data() as Article);
        if (isSearch && searchQuery) {
          list = list.filter(
            (a) =>
              a.title.toLowerCase().includes(searchQuery) ||
              a.excerpt.toLowerCase().includes(searchQuery) ||
              (a.tags || '').toLowerCase().includes(searchQuery) ||
              (a.categoryName || '').toLowerCase().includes(searchQuery),
          );
        } else if (slug) {
          const matchedCat = loadedCats.find((c) => c.slug === slug);
          list = list.filter(
            (a) =>
              a.categoryId === matchedCat?.id ||
              (a.categoryName || '').toLowerCase() === (matchedCat?.name || '').toLowerCase(),
          );
        }

        list.sort((a, b) => (b.publishedAt || '').localeCompare(a.publishedAt || ''));
        setArticles(list);
      } catch (err) {
        console.error('Category fetch error:', err);
      } finally {
        setLoading(false);
      }
    }

    void load();
  }, [slug, isSearch, searchQuery]);

  return (
    <div className="bg-[#F5F0E6] min-h-[70vh]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
        <nav aria-label="Breadcrumb" className="text-xs font-bold text-[#52525B] mb-5 flex items-center gap-2">
          <Link to="/" className="hover:text-[#14141A] underline-offset-2 hover:underline">Beranda</Link>
          <span aria-hidden="true">/</span>
          <span className="text-[#14141A]">
            {isSearch ? 'Pencarian' : activeCategory?.name || 'Kategori'}
          </span>
        </nav>

        <header className="nb-panel bg-[#FFFDF8] p-6 sm:p-8 mb-10">
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-[#14141A]">
            {isSearch ? (searchQuery ? `Hasil untuk "${searchQuery}"` : 'Cari di SAPA TECH') : activeCategory?.name || 'Tutorial'}
          </h1>
          <p className="mt-2 text-sm text-[#52525B] font-medium max-w-2xl">
            {isSearch
              ? 'Menampilkan tutorial yang telah diterbitkan sesuai kata kunci pencarian Anda.'
              : activeCategory?.description || 'Jelajahi tutorial dan panduan desain kreatif praktis.'}
          </p>

          <div className="mt-5 flex flex-wrap gap-2">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/category/${cat.slug}`}
                className={`px-3 py-1.5 text-xs font-bold border-[1.5px] border-[#14141A] rounded-lg transition-colors whitespace-nowrap ${
                  !isSearch && cat.slug === slug
                    ? 'bg-[#F7CE38] text-[#14141A] shadow-[2px_2px_0_#14141A]'
                    : 'bg-[#F5F0E6] text-[#14141A] hover:bg-[#A6EE9D]'
                }`}
              >
                {cat.name}
              </Link>
            ))}
          </div>
        </header>

        {loading ? (
          <div className="article-grid">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="nb-card bg-[#FFFDF8] p-3 space-y-3 animate-pulse">
                <div className="aspect-[4/3] bg-[#F5F0E6] rounded-lg" />
                <div className="h-3 w-1/3 bg-[#F5F0E6]" />
                <div className="h-4 w-full bg-[#F5F0E6]" />
              </div>
            ))}
          </div>
        ) : articles.length === 0 ? (
          <div className="nb-panel bg-[#FFFDF8] p-8 sm:p-10 text-center">
            <h2 className="font-display text-lg font-extrabold text-[#14141A]">
              Tidak ada artikel yang ditemukan
            </h2>
            <p className="mt-2 text-sm text-[#52525B] max-w-md mx-auto">
              {isSearch
                ? 'Coba kata kunci lain, atau jelajahi kategori dan template di Toko Digital kami.'
                : 'Artikel draf di kategori ini tetap disembunyikan hingga ditinjau dan diterbitkan di CMS Admin.'}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link to="/" className="nb-btn px-5 py-2.5 text-xs font-bold bg-[#F7CE38] text-[#14141A]">
                Kembali ke Beranda
              </Link>
              <Link to="/store" className="nb-btn px-5 py-2.5 text-xs font-bold bg-[#27B0DF] text-[#14141A]">
                Jelajahi Toko
              </Link>
            </div>
          </div>
        ) : (
          <div className="article-grid">
            {articles.map((article) => (
              <ArticleCard key={article.id} article={article} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
