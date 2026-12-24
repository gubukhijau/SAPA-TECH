import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, CheckCircle2, Download } from 'lucide-react';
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
import { DEFAULT_CATEGORIES } from '../lib/seedData';
import {
  ASSETS,
  formatIDR,
  getEffectivePrice,
  makeId,
  updatePageMeta,
} from '../lib/utils';
import { useToast } from '../context/ToastContext';
import type { Article, Category, Product } from '../types/models';
import { SafeImage } from '../components/SafeImage';
import { AdSlot } from '../components/AdSlot';
import { ArticleCard } from '../components/ArticleCard';
import {
  BurstLime,
  ChevronsYellow,
  ExclamationSticker,
  FlowerOrange,
  RingSticker,
  SparkleYellow,
  SquiggleYellow,
} from '../components/NeoDecorations';

const CAT_ACCENTS = [
  'bg-[#A6EE9D]',
  'bg-[#F7CE38]',
  'bg-[#C7B9EE]',
  'bg-[#FFFDF8]',
  'bg-[#27B0DF]',
];

export function HomePage() {
  const { showToast } = useToast();
  const [articles, setArticles] = useState<Article[]>([]);
  const [categories, setCategories] = useState<Category[]>(
    DEFAULT_CATEGORIES.map((c) => ({ ...c })),
  );
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [subscribed, setSubscribed] = useState(false);

  useEffect(() => {
    updatePageMeta({
      title: 'SAPA TECH – Jelajahi Kreativitas. Kuasai Skill Digital.',
      description:
        'Temukan tutorial desain grafis praktis, panduan Adobe Photoshop, inspirasi kreatif, tools AI, aset gratis, dan template digital premium.',
      canonical: 'https://sapatech.cloud/',
      ogType: 'website',
    });

    async function loadPublic() {
      try {
        const [artSnap, prodSnap, catSnap] = await Promise.all([
          getDocs(
            query(
              collection(db, 'articles'),
              where('status', '==', 'published'),
              limit(32),
            ),
          ),
          getDocs(
            query(
              collection(db, 'products'),
              where('status', '==', 'active'),
              limit(24),
            ),
          ),
          getDocs(query(collection(db, 'categories'), limit(20))),
        ]);

        const loadedArticles = artSnap.docs
          .map((d) => d.data() as Article)
          .sort((a, b) => (b.publishedAt || '').localeCompare(a.publishedAt || ''));

        const loadedProducts = prodSnap.docs.map((d) => d.data() as Product);

        if (catSnap.docs.length > 0) {
          setCategories(
            catSnap.docs
              .map((d) => d.data() as Category)
              .sort((a, b) => a.sortOrder - b.sortOrder),
          );
        }

        setArticles(loadedArticles);
        setProducts(loadedProducts);
      } catch (err) {
        console.error('Error loading homepage content:', err);
      } finally {
        setLoading(false);
      }
    }

    void loadPublic();
  }, []);

  const featuredArticle = articles.find((a) => a.featured) || articles[0] || null;
  const latestArticles = articles.slice(0, 8);
  const popularArticles = [...articles]
    .sort((a, b) => (b.viewCount || 0) - (a.viewCount || 0))
    .slice(0, 4);
  const aiArticles = articles
    .filter(
      (a) =>
        a.categoryId === 'cat-ai-creative-tools' ||
        a.categoryName?.toLowerCase().includes('ai') ||
        (a.tags || '').toLowerCase().includes('ai'),
    )
    .slice(0, 4);

  const freeProducts = products.filter((p) => p.isFree).slice(0, 4);
  const premiumProducts = products.filter((p) => !p.isFree).slice(0, 4);

  const handleNewsletterSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = email.trim().toLowerCase();
    if (!cleaned || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      showToast('Masukkan alamat email yang valid.', 'error');
      return;
    }
    if (!consent) {
      showToast('Harap centang persetujuan untuk menerima email editorial.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const id = makeId('sub');
      await setDoc(doc(db, 'newsletters', id), {
        id,
        email: cleaned,
        consent: true,
        source: 'homepage',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setSubscribed(true);
      setEmail('');
      setConsent(false);
      showToast('Berhasil berlangganan pembaruan editorial SAPA TECH.', 'success');
    } catch (err) {
      console.error('Newsletter subscribe error:', err);
      showToast('Gagal menyelesaikan langganan saat ini. Silakan coba lagi.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#F5F0E6] text-[#14141A] overflow-x-clip">
      {/* 2. Hero Section (Neo-Brutalism Editorial) */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-12 lg:pt-16 lg:pb-16 relative">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-7 relative">
            <div className="flex items-start gap-3">
              <h1 className="font-display text-[clamp(2.25rem,5.2vw,4rem)] font-extrabold leading-[1.03] tracking-[-0.04em] text-[#14141A] uppercase">
                Jelajahi Kreativitas. Kuasai Skill Digital.
              </h1>
              <ExclamationSticker className="hidden sm:block w-8 h-12 shrink-0 rotate-12 mt-1" />
            </div>

            <p className="mt-5 text-sm sm:text-base text-[#14141A]/85 leading-relaxed max-w-xl font-medium">
              Temukan tutorial desain grafis praktis, panduan Adobe Photoshop, inspirasi kreatif, tools AI, serta template digital pilihan dari platform media teknologi kreatif Indonesia.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                to="/category/photoshop-tutorials"
                className="nb-btn inline-flex items-center gap-2 px-5 sm:px-6 py-3 text-sm font-bold bg-[#27B0DF] text-[#14141A] whitespace-nowrap"
              >
                Jelajahi Tutorial
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/resources"
                className="nb-btn inline-flex items-center gap-2 px-5 sm:px-6 py-3 text-sm font-bold bg-[#F7CE38] text-[#14141A] whitespace-nowrap"
              >
                Lihat Resource Gratis
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 relative flex flex-col items-center lg:items-end gap-4">
            <div className="w-full flex items-center justify-between lg:justify-end gap-4">
              <SquiggleYellow className="w-24 sm:w-28 h-14 -rotate-6" />
              <BurstLime
                labelTop="sapatech.cloud"
                labelBottom="Desain · Tools"
                className="w-40 h-28 sm:w-44 sm:h-30 rotate-3 shrink-0"
              />
            </div>

            <div className="w-full flex items-center justify-between lg:justify-end gap-6 pr-2">
              <SparkleYellow className="w-8 h-8" />
              <RingSticker color="#9B7EDE" className="w-12 h-12" />
              <FlowerOrange className="w-14 h-14 rotate-12" />
            </div>
          </div>
        </div>

        <div className="nb-dashed-divider mt-12" />
      </section>

      {/* 3. Featured Article (Signature Lime Green Neo-Brutalist Panel) */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pb-14">
        <div className="flex items-center gap-3 mb-5">
          <ChevronsYellow className="w-14 h-8 shrink-0" />
          <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[#14141A]">
            Artikel Unggulan
          </h2>
        </div>

        <div className="nb-panel bg-[#A6EE9D] p-5 sm:p-8 lg:p-10">
          {featuredArticle ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center">
              <div className="lg:col-span-6 space-y-4">
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                  <span className="px-2.5 py-1 bg-[#F7CE38] border-[1.5px] border-[#14141A] rounded-md">
                    {featuredArticle.categoryName || 'Unggulan'}
                  </span>
                  <span className="font-mono text-[#14141A]/80">
                    {featuredArticle.readingTime} menit baca · {featuredArticle.authorName}
                  </span>
                </div>
                <h3 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold leading-[1.1] tracking-tight text-[#14141A]">
                  <Link to={`/tutorials/${featuredArticle.slug}`} className="hover:underline underline-offset-4">
                    {featuredArticle.title}
                  </Link>
                </h3>
                <p className="text-sm sm:text-base text-[#14141A]/85 leading-relaxed">
                  {featuredArticle.excerpt}
                </p>
                <div className="pt-2">
                  <Link
                    to={`/tutorials/${featuredArticle.slug}`}
                    className="nb-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold bg-[#FFFDF8] text-[#14141A]"
                  >
                    Baca Tutorial Lengkap
                    <ArrowUpRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-6">
                <Link
                  to={`/tutorials/${featuredArticle.slug}`}
                  className="block border-2 border-[#14141A] rounded-xl overflow-hidden shadow-[4px_4px_0_#14141A] bg-[#FFFDF8]"
                >
                  <SafeImage
                    src={featuredArticle.featuredImage || ASSETS.hero}
                    alt={featuredArticle.featuredImageAlt || featuredArticle.title}
                    className="w-full aspect-[16/10] object-cover"
                  />
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center">
              <div className="lg:col-span-7 space-y-3">
                <span className="inline-block px-2.5 py-1 text-xs font-bold bg-[#F7CE38] border-[1.5px] border-[#14141A] rounded-md">
                  Antrean Editorial
                </span>
                <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#14141A]">
                  Draf tutorial siap ditinjau &amp; diterbitkan oleh admin.
                </h3>
                <p className="text-sm text-[#14141A]/85 leading-relaxed max-w-xl">
                  Sesuai aturan editorial, artikel berstatus draf tidak akan muncul di halaman publik. Masuk sebagai Super Admin untuk meninjau, mengedit, dan menerbitkan 15 draf awal dari CMS.
                </p>
                <div className="pt-2">
                  <Link
                    to="/admin"
                    rel="nofollow"
                    className="nb-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold bg-[#FFFDF8] text-[#14141A]"
                  >
                    Buka CMS Admin
                    <ArrowUpRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
              <div className="lg:col-span-5">
                <div className="border-2 border-[#14141A] rounded-xl overflow-hidden shadow-[4px_4px_0_#14141A] bg-[#FFFDF8]">
                  <SafeImage
                    src={ASSETS.hero}
                    alt="Meja studio kreatif editorial"
                    className="w-full aspect-[4/3] object-cover"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 4. Latest Articles (Mandatory CSS Grid: 2 mobile / 3 tablet / 4 desktop) */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#14141A]">
              Artikel Terbaru
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#52525B] font-medium">
              Tutorial terbaru yang diterbitkan dari CMS SAPA TECH.
            </p>
          </div>
          <Link
            to="/category/graphic-design"
            className="nb-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-[#FFFDF8] text-[#14141A] whitespace-nowrap"
          >
            Semua Artikel
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="article-grid">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="nb-card bg-[#FFFDF8] p-3 space-y-3 animate-pulse">
                <div className="aspect-[4/3] bg-[#F5F0E6] border border-[#14141A]/20 rounded-lg" />
                <div className="h-3 w-16 bg-[#F5F0E6]" />
                <div className="h-4 w-full bg-[#F5F0E6]" />
                <div className="h-3 w-2/3 bg-[#F5F0E6]" />
              </div>
            ))}
          </div>
        ) : latestArticles.length === 0 ? (
          <div className="nb-panel bg-[#FFFDF8] p-6 sm:p-8 text-center">
            <p className="font-display text-base font-bold text-[#14141A]">
              Belum ada artikel yang diterbitkan
            </p>
            <p className="mt-1.5 text-xs sm:text-sm text-[#52525B]">
              Terbitkan artikel dari Dasbor Admin → Artikel CMS untuk menampilkan grid responsif ini.
            </p>
          </div>
        ) : (
          <div className="article-grid">
            {latestArticles.map((article) => (
              <ArticleCard key={article.id} article={article} />
            ))}
          </div>
        )}
      </section>

      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pb-8">
        <AdSlot placement="homepage" />
      </div>

      {/* 5. Popular Articles (Electric Blue Section Band from reference!) */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <div className="nb-panel bg-[#4356D6] p-5 sm:p-8 lg:p-10 relative overflow-hidden">
          <div className="flex items-start justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                Artikel Populer
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-white/85 font-medium">
                Tutorial yang paling banyak dibaca berdasarkan interaksi pembaca.
              </p>
            </div>
            <div className="hidden sm:flex items-center gap-3 shrink-0">
              <SparkleYellow className="w-8 h-8" />
              <FlowerOrange className="w-11 h-11 rotate-6" />
            </div>
          </div>

          {popularArticles.length === 0 ? (
            <div className="border-2 border-[#14141A] rounded-xl bg-[#FFFDF8] p-6 text-center text-sm text-[#52525B] font-medium">
              Peringkat populer akan muncul otomatis setelah tutorial diterbitkan dan dibaca.
            </div>
          ) : (
            <div className="article-grid">
              {popularArticles.map((article) => (
                <ArticleCard key={article.id} article={article} onDarkBand />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 6. Kategori Artikel */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <div className="flex items-center justify-between gap-4 mb-6">
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#14141A]">
            Kategori Artikel
          </h2>
          <FlowerOrange className="w-9 h-9 shrink-0 hidden sm:block" />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          {categories.map((cat, idx) => (
            <Link
              key={cat.id}
              to={`/category/${cat.slug}`}
              className={`nb-card p-3.5 sm:p-4 flex flex-col justify-between gap-2 min-h-[96px] ${
                CAT_ACCENTS[idx % CAT_ACCENTS.length]
              }`}
            >
              <span className="font-mono text-[11px] font-bold text-[#14141A]/70 tabular-nums">
                {String(idx + 1).padStart(2, '0')}
              </span>
              <span className="font-display text-xs sm:text-sm font-extrabold leading-snug text-[#14141A]">
                {cat.name}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* 7. AI & Creative Tools (Mandatory CSS Grid) */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#14141A]">
              AI &amp; Tools Kreatif
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#52525B] font-medium">
              Alur kerja modern, panduan software, dan wawasan teknologi kreatif.
            </p>
          </div>
          <Link
            to="/category/ai-creative-tools"
            className="nb-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-[#C7B9EE] text-[#14141A] whitespace-nowrap"
          >
            Lihat Topik
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {aiArticles.length > 0 ? (
          <div className="article-grid">
            {aiArticles.map((article) => (
              <ArticleCard key={article.id} article={article} />
            ))}
          </div>
        ) : (
          <div className="nb-panel bg-[#FFFDF8] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-xs sm:text-sm text-[#52525B] font-medium max-w-xl">
              Artikel dalam kategori <strong>AI &amp; Tools Kreatif</strong> akan muncul otomatis di sini dalam grid responsif 2/3/4 kolom segera setelah diterbitkan.
            </p>
            <Link to="/inspiration" className="nb-btn px-4 py-2 text-xs font-bold bg-[#F7CE38] text-[#14141A] whitespace-nowrap self-start sm:self-auto">
              Lihat Inspirasi
            </Link>
          </div>
        )}
      </section>

      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pb-14">
        <div className="nb-dashed-divider" />
      </div>

      {/* 8. Free Resources */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#14141A]">
              Resource Gratis
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#52525B] font-medium">
              Mockup PSD pemula, grid editorial, dan aset kreatif gratis siap pakai.
            </p>
          </div>
          <Link
            to="/resources"
            className="nb-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-[#A6EE9D] text-[#14141A] whitespace-nowrap"
          >
            Lihat Pustaka
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {freeProducts.length > 0 ? (
          <div className="article-grid">
            {freeProducts.map((prod) => (
              <Link
                key={prod.id}
                to={`/store/${prod.slug}`}
                className="nb-card bg-[#FFFDF8] flex flex-col overflow-hidden min-w-0"
              >
                <div className="border-b-2 border-[#14141A] bg-[#F5F0E6] overflow-hidden">
                  <SafeImage
                    src={prod.previewImage || ASSETS.social}
                    alt={prod.name}
                    className="w-full aspect-[4/3] object-cover"
                  />
                </div>
                <div className="p-3 sm:p-4 flex flex-col flex-1 gap-2">
                  <span className="inline-block self-start px-2 py-0.5 text-[10px] font-bold bg-[#A6EE9D] border border-[#14141A] rounded-md">
                    GRATIS · {prod.fileFormat}
                  </span>
                  <h3 className="font-display text-xs sm:text-sm font-extrabold text-[#14141A] line-clamp-2">
                    {prod.name}
                  </h3>
                  <span className="mt-auto pt-2 inline-flex items-center gap-1 text-[11px] font-bold text-[#4356D6]">
                    <Download className="w-3.5 h-3.5" />
                    Unduh
                  </span>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="nb-panel bg-[#FFFDF8] p-6 text-sm text-[#52525B] font-medium">
            Aset gratis siap unduh akan tampil di sini setelah diaktifkan di Dasbor Admin → Toko Digital.
          </div>
        )}
      </section>

      {/* 9. Digital Store */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#14141A]">
              Toko Digital
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#52525B] font-medium">
              Template siap komersial, branding kit, dan sistem poster premium.
            </p>
          </div>
          <Link
            to="/store"
            className="nb-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-[#F7CE38] text-[#14141A] whitespace-nowrap"
          >
            Buka Toko
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {premiumProducts.length > 0 ? (
          <div className="article-grid">
            {premiumProducts.map((prod) => {
              const price = getEffectivePrice(prod.regularPrice, prod.salePrice);
              return (
                <Link
                  key={prod.id}
                  to={`/store/${prod.slug}`}
                  className="nb-card bg-[#FFFDF8] flex flex-col overflow-hidden min-w-0"
                >
                  <div className="border-b-2 border-[#14141A] bg-[#F5F0E6] overflow-hidden">
                    <SafeImage
                      src={prod.previewImage || ASSETS.branding}
                      alt={prod.name}
                      className="w-full aspect-[4/3] object-cover"
                    />
                  </div>
                  <div className="p-3 sm:p-4 flex flex-col flex-1 gap-2">
                    <span className="inline-block self-start px-2 py-0.5 text-[10px] font-bold bg-[#F7CE38] border border-[#14141A] rounded-md truncate max-w-full">
                      {prod.categoryName || 'Template'}
                    </span>
                    <h3 className="font-display text-xs sm:text-sm font-extrabold text-[#14141A] line-clamp-2">
                      {prod.name}
                    </h3>
                    <div className="mt-auto pt-2 flex flex-wrap items-baseline gap-2 font-mono tabular-nums">
                      <span className="text-xs sm:text-sm font-extrabold text-[#14141A]">
                        {formatIDR(price)}
                      </span>
                      {prod.salePrice && prod.salePrice > 0 && prod.salePrice < prod.regularPrice && (
                        <span className="text-[10px] text-[#52525B] line-through">
                          {formatIDR(prod.regularPrice)}
                        </span>
                      )}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="nb-panel bg-[#FFFDF8] p-6 text-sm text-[#52525B] font-medium">
            Template premium akan tampil di sini setelah diaktifkan di Dasbor Admin → Toko Digital.
          </div>
        )}
      </section>

      {/* 10. Newsletter Subscription */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <div className="nb-panel bg-[#F7CE38] p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative">
          <div className="lg:col-span-6 space-y-2">
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#14141A]">
              Dapatkan catatan desain terbaru setiap minggu
            </h2>
            <p className="text-sm text-[#14141A]/85 font-medium max-w-md">
              Tutorial Photoshop terbaru, inspirasi kreatif, dan rilis template langsung ke kotak masuk Anda.
            </p>
          </div>

          <div className="lg:col-span-6">
            {subscribed ? (
              <div className="border-2 border-[#14141A] rounded-xl bg-[#A6EE9D] p-5 flex items-center gap-3 text-sm font-bold text-[#14141A]">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span>Terima kasih telah berlangganan pembaruan SAPA TECH.</span>
              </div>
            ) : (
              <form onSubmit={handleNewsletterSubmit} className="space-y-3">
                <div className="flex flex-col sm:flex-row gap-3">
                  <label htmlFor="newsletter-email" className="sr-only">
                    Alamat email
                  </label>
                  <input
                    id="newsletter-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@domain.com"
                    className="flex-1 min-w-0 px-4 py-3 text-sm bg-[#FFFDF8] border-2 border-[#14141A] rounded-xl text-[#14141A] placeholder:text-[#52525B] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="nb-btn px-6 py-3 text-sm font-bold bg-[#27B0DF] text-[#14141A] whitespace-nowrap disabled:opacity-60"
                  >
                    {submitting ? 'Memproses...' : 'Berlangganan'}
                  </button>
                </div>
                <label className="flex items-start gap-2.5 text-xs font-medium text-[#14141A]/85 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="mt-0.5 accent-[#14141A]"
                  />
                  <span>
                    Saya setuju menerima pembaruan editorial dan rilis resource dari SAPA TECH sesuai dengan{' '}
                    <Link to="/privacy-policy" className="underline font-bold">
                      Kebijakan Privasi
                    </Link>
                    .
                  </span>
                </label>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
