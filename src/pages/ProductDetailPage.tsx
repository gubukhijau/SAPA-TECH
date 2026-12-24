import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Bookmark, Check, Download, ShoppingBag } from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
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
import {
  ASSETS,
  formatIDR,
  getEffectivePrice,
  isSafeUrl,
  makeId,
  updatePageMeta,
} from '../lib/utils';
import type { Product, SiteSettings } from '../types/models';
import { SafeImage } from '../components/SafeImage';
import {
  BurstLime,
  FlowerOrange,
  RingSticker,
  SparkleYellow,
} from '../components/NeoDecorations';

export function ProductDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [product, setProduct] = useState<Product | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [activeImage, setActiveImage] = useState<string>('');
  const [siteSettings, setSiteSettings] = useState<SiteSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    async function load() {
      if (!slug) return;
      setLoading(true);
      try {
        const [prodSnap, setSnap] = await Promise.all([
          getDocs(
            query(
              collection(db, 'products'),
              where('slug', '==', slug),
              where('status', '==', 'active'),
              limit(1),
            ),
          ),
          getDoc(doc(db, 'siteSettings', 'general')),
        ]);

        if (setSnap.exists()) {
          setSiteSettings(setSnap.data() as SiteSettings);
        }

        const found = prodSnap.docs.length ? (prodSnap.docs[0].data() as Product) : null;
        setProduct(found);
        if (found) {
          setActiveImage(found.previewImage || ASSETS.branding);
          updatePageMeta({
            title: `${found.name} | Toko SAPA TECH`,
            description: found.description.slice(0, 155),
            canonical: `https://sapatech.cloud/store/${found.slug}`,
            robots: 'index, follow',
          });

          const relSnap = await getDocs(
            query(collection(db, 'products'), where('status', '==', 'active'), limit(6)),
          );
          setRelated(
            relSnap.docs
              .map((d) => d.data() as Product)
              .filter((p) => p.id !== found.id)
              .slice(0, 3),
          );
        } else {
          updatePageMeta({
            title: 'Produk Tidak Ditemukan | SAPA TECH',
            description: 'Produk digital yang Anda cari tidak tersedia.',
            robots: 'noindex, nofollow',
          });
        }
      } catch (err) {
        console.error('Product load error:', err);
      } finally {
        setLoading(false);
      }
    }

    void load();
  }, [slug]);

  const handleFreeDownload = async () => {
    if (!product) return;
    const mustLogin = Boolean(siteSettings?.requireLoginForFreeDownloads || product.requireLoginForFree);
    if (mustLogin && !user) {
      showToast('Silakan masuk untuk mengunduh resource gratis ini.', 'info');
      navigate('/login');
      return;
    }

    setDownloading(true);
    try {
      if (user) {
        const dlId = makeId('dl');
        await setDoc(doc(db, 'downloads', dlId), {
          id: dlId,
          userId: user.uid,
          productId: product.id,
          productName: product.name,
          isFree: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const res = await fetch('/api/downloads/authorize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: product.id,
          productName: product.name,
          isFree: true,
        }),
      });
      const data = await res.json();

      if (product.downloadFileRef && isSafeUrl(product.downloadFileRef)) {
        window.open(product.downloadFileRef, '_blank', 'noopener,noreferrer');
        showToast('Unduhan dimulai.', 'success');
      } else {
        showToast(data.message || 'Unduhan tercatat. Lampirkan URL file aktif di menu Admin > Produk.', 'info');
      }
    } catch (err) {
      console.error(err);
      showToast('Gagal memulai unduhan. Silakan coba lagi.', 'error');
    } finally {
      setDownloading(false);
    }
  };

  const handleFavorite = async () => {
    if (!user || !product) {
      showToast('Masuk untuk menyimpan item ke favorit Anda.', 'info');
      return;
    }
    try {
      const id = `fav-${user.uid}-${product.id}`.slice(0, 128);
      await setDoc(doc(db, 'favorites', id), {
        id,
        userId: user.uid,
        itemType: 'product',
        itemId: product.id,
        itemTitle: product.name,
        itemSlug: product.slug,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast('Ditambahkan ke favorit.', 'success');
    } catch {
      showToast('Gagal menyimpan favorit.', 'error');
    }
  };

  if (loading) {
    return (
      <div className="bg-[#F5F0E6] min-h-[70vh]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 animate-pulse">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
            <div className="lg:col-span-7 aspect-[4/3] nb-panel bg-[#FFFDF8]" />
            <div className="lg:col-span-5 nb-panel bg-[#FFFDF8] p-7 space-y-4">
              <div className="h-6 w-28 bg-[#F5F0E6] rounded-md" />
              <div className="h-9 bg-[#F5F0E6] rounded-lg" />
              <div className="h-24 bg-[#F5F0E6] rounded-xl" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="bg-[#F5F0E6] min-h-[70vh] flex items-center justify-center px-4 py-20">
        <div className="nb-panel max-w-lg w-full bg-[#FFFDF8] p-8 sm:p-10 text-center space-y-4">
          <h1 className="font-display text-3xl font-extrabold text-[#14141A]">
            Produk tidak ditemukan
          </h1>
          <p className="text-sm font-medium text-[#52525B]">
            Item ini mungkin diarsipkan atau sedang tidak tersedia.
          </p>
          <Link
            to="/store"
            className="nb-btn mt-2 inline-block px-6 py-2.5 text-sm font-bold bg-[#F7CE38] text-[#14141A]"
          >
            Jelajahi Toko
          </Link>
        </div>
      </div>
    );
  }

  const gallery = (product.gallery || product.previewImage || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const price = getEffectivePrice(product.regularPrice, product.salePrice);
  const featureLines = (product.features || '')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
  const hasDiscount =
    !product.isFree &&
    Boolean(product.salePrice && product.salePrice > 0 && product.salePrice < product.regularPrice);

  const productJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description,
    offers: {
      '@type': 'Offer',
      price: product.isFree ? '0' : String(price),
      priceCurrency: 'IDR',
      availability: 'https://schema.org/InStock',
      url: `https://sapatech.cloud/store/${product.slug}`,
    },
  };

  return (
    <div className="relative bg-[#F5F0E6] text-[#14141A] overflow-x-clip">
      <RingSticker
        color="#9B7EDE"
        className="hidden xl:block absolute top-14 right-8 w-12 h-12 rotate-12 pointer-events-none"
      />
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14 relative z-10">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(productJsonLd).replace(/</g, '\\u003c'),
          }}
        />

        <nav
          aria-label="Breadcrumb"
          className="text-xs font-bold text-[#52525B] mb-6 flex flex-wrap items-center gap-2"
        >
          <Link to="/" className="hover:text-[#4356D6] hover:underline">
            Beranda
          </Link>
          <span aria-hidden="true">/</span>
          <Link
            to={product.isFree ? '/resources' : '/store'}
            className="hover:text-[#4356D6] hover:underline"
          >
            {product.isFree ? 'Resource Gratis' : 'Toko Digital'}
          </Link>
          <span aria-hidden="true">/</span>
          <span className="text-[#14141A] truncate max-w-[260px] sm:max-w-md">{product.name}</span>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Left: Preview Gallery */}
          <div className="lg:col-span-7 space-y-4">
            <div className="nb-panel bg-[#FFFDF8] p-2.5 sm:p-3 overflow-hidden relative">
              <SparkleYellow className="hidden sm:block absolute top-5 left-5 w-8 h-8 z-10 pointer-events-none drop-shadow-[1px_1px_0_#14141A]" />
              <div className="border-2 border-[#14141A] rounded-xl overflow-hidden bg-[#F5F0E6]">
                <SafeImage
                  src={activeImage || product.previewImage || ASSETS.branding}
                  alt={product.name}
                  className="w-full aspect-[4/3] object-cover"
                />
              </div>
            </div>
            {gallery.length > 1 && (
              <div className="flex flex-wrap gap-3">
                {gallery.map((img, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setActiveImage(img)}
                    className={`rounded-xl overflow-hidden border-2 transition-all ${
                      activeImage === img
                        ? 'border-[#14141A] bg-[#F7CE38] p-1 shadow-[3px_3px_0_#14141A]'
                        : 'border-[#14141A]/60 bg-[#FFFDF8] hover:border-[#14141A]'
                    }`}
                  >
                    <SafeImage
                      src={img}
                      alt={`${product.name} view ${i + 1}`}
                      className="w-20 h-16 sm:w-24 sm:h-18 object-cover rounded-lg"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Neo-Brutalism Purchase Module */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 nb-panel bg-[#FFFDF8] p-6 sm:p-7 space-y-5 relative overflow-hidden">
            <FlowerOrange className="hidden sm:block absolute -top-5 -right-5 w-16 h-16 rotate-12 pointer-events-none opacity-90" />

            <div className="relative z-10 space-y-3">
              <div className="flex flex-wrap items-center gap-2 pr-8">
                <span className="inline-block px-2.5 py-1 text-[11px] font-extrabold bg-[#C7B9EE] text-[#14141A] border-2 border-[#14141A] rounded-md">
                  {product.categoryName || 'Template'}
                </span>
                <span className="inline-block px-2.5 py-1 text-[11px] font-mono font-bold bg-[#F5F0E6] text-[#14141A] border-2 border-[#14141A] rounded-md">
                  {product.fileFormat}
                </span>
              </div>
              <h1 className="font-display text-2xl lg:text-3xl font-extrabold tracking-[-0.02em] leading-tight text-[#14141A]">
                {product.name}
              </h1>
            </div>

            <div className="flex items-center justify-between gap-3 p-4 rounded-xl border-2 border-[#14141A] bg-[#F7CE38] shadow-[3px_3px_0_#14141A]">
              <div className="flex items-baseline gap-2.5 font-mono tabular-nums flex-wrap">
                <span className="text-2xl sm:text-[26px] font-extrabold text-[#14141A]">
                  {product.isFree ? 'Gratis' : formatIDR(price)}
                </span>
                {hasDiscount && (
                  <span className="text-xs font-bold text-[#14141A]/70 line-through">
                    {formatIDR(product.regularPrice)}
                  </span>
                )}
              </div>
              {product.isFree ? (
                <BurstLime labelTop="FREE" labelBottom="ASET" className="w-20 h-14 -rotate-3 shrink-0" />
              ) : hasDiscount ? (
                <span className="px-2.5 py-1 text-[10px] font-extrabold uppercase bg-[#F46024] text-white border-2 border-[#14141A] rounded-md shrink-0">
                  Promo
                </span>
              ) : null}
            </div>

            <p className="text-sm font-medium text-[#52525B] leading-relaxed">
              {product.description}
            </p>

            {featureLines.length > 0 && (
              <div className="pt-4 border-t-2 border-dashed border-[#14141A]/20">
                <h2 className="font-display text-sm font-extrabold text-[#14141A] mb-3">
                  Yang Anda dapatkan
                </h2>
                <ul className="space-y-2.5 text-sm font-medium text-[#14141A]">
                  {featureLines.map((line, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <span className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-[#A6EE9D] border-[1.5px] border-[#14141A] shrink-0 mt-0.5">
                        <Check className="w-3 h-3 text-[#14141A]" strokeWidth={3} />
                      </span>
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <dl className="divide-y-2 divide-[#14141A]/15 border-2 border-[#14141A] rounded-xl bg-[#F5F0E6] px-4 text-xs">
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="font-bold text-[#52525B]">Format File</dt>
                <dd className="font-mono font-bold text-[#14141A] text-right">
                  {product.fileFormat}
                </dd>
              </div>
              {product.compatibility && (
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="font-bold text-[#52525B]">Kompatibilitas</dt>
                  <dd className="font-bold text-[#14141A] text-right">{product.compatibility}</dd>
                </div>
              )}
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="font-bold text-[#52525B]">Lisensi</dt>
                <dd className="font-bold text-[#14141A] text-right">
                  <Link to="/license" className="underline text-[#4356D6] hover:text-[#14141A]">
                    {product.license || 'Lisensi Standar'}
                  </Link>
                </dd>
              </div>
            </dl>

            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              {product.isFree ? (
                <button
                  type="button"
                  onClick={handleFreeDownload}
                  disabled={downloading}
                  className="nb-btn flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-extrabold bg-[#A6EE9D] text-[#14141A] disabled:opacity-60"
                >
                  <Download className="w-4 h-4" />
                  {downloading ? 'Menyiapkan...' : 'Unduh Resource Gratis'}
                </button>
              ) : (
                <Link
                  to={`/checkout/${product.slug}`}
                  rel="nofollow"
                  className="nb-btn flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-extrabold bg-[#27B0DF] text-[#14141A]"
                >
                  <ShoppingBag className="w-4 h-4" />
                  Beli Template
                </Link>
              )}
              <button
                type="button"
                onClick={handleFavorite}
                aria-label="Simpan ke favorit"
                className="nb-btn px-4 py-3 bg-[#FFFDF8] text-[#14141A] hover:bg-[#F7CE38] inline-flex items-center justify-center"
              >
                <Bookmark className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Related Products */}
        {related.length > 0 && (
          <section className="mt-14 pt-10 border-t-2 border-dashed border-[#4356D6]/50">
            <h2 className="font-display text-2xl font-extrabold text-[#14141A] mb-6">
              Resource Terkait
            </h2>
            <div className="article-grid">
              {related.map((item) => (
                <Link
                  key={item.id}
                  to={`/store/${item.slug}`}
                  className="nb-card bg-[#FFFDF8] overflow-hidden flex flex-col min-w-0"
                >
                  <SafeImage
                    src={item.previewImage || ASSETS.branding}
                    alt={item.name}
                    className="w-full aspect-[4/3] object-cover border-b-2 border-[#14141A]"
                  />
                  <div className="p-3 sm:p-4 flex-1 flex flex-col gap-1.5">
                    <p className="text-[10px] font-bold text-[#52525B]">{item.fileFormat}</p>
                    <h3 className="font-display text-xs sm:text-sm font-extrabold text-[#14141A] line-clamp-2">
                      {item.name}
                    </h3>
                    <p className="mt-auto pt-1 font-mono text-xs font-extrabold text-[#14141A] tabular-nums">
                      {item.isFree
                        ? 'Gratis'
                        : formatIDR(getEffectivePrice(item.regularPrice, item.salePrice))}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
