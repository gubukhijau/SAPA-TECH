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
      <div className="max-w-[1200px] mx-auto px-5 lg:px-8 py-16 animate-pulse">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-7 aspect-[4/3] bg-[#F5F6FA]" />
          <div className="lg:col-span-5 space-y-4">
            <div className="h-8 bg-[#F5F6FA]" />
            <div className="h-24 bg-[#F5F6FA]" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-[720px] mx-auto px-5 py-24 text-center">
        <h1 className="font-display text-3xl font-bold text-[#171923]">Produk tidak ditemukan</h1>
        <p className="mt-2 text-sm text-[#71717A]">Item ini mungkin diarsipkan atau sedang tidak tersedia.</p>
        <Link to="/store" className="mt-6 inline-block px-6 py-2.5 text-sm font-medium bg-[#171923] text-white">
          Jelajahi Toko
        </Link>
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
    <div className="max-w-[1280px] mx-auto px-5 lg:px-8 py-10 lg:py-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(productJsonLd).replace(/</g, '\\u003c'),
        }}
      />

      <nav aria-label="Breadcrumb" className="text-xs text-[#71717A] mb-8 flex items-center gap-2">
        <Link to="/" className="hover:text-[#171923]">Beranda</Link>
        <span aria-hidden="true">/</span>
        <Link to={product.isFree ? '/resources' : '/store'} className="hover:text-[#171923]">
          {product.isFree ? 'Resource Gratis' : 'Toko Digital'}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-[#171923] truncate">{product.name}</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        {/* Left: Preview Gallery */}
        <div className="lg:col-span-7 space-y-4">
          <div className="border border-[#E5E7EB] bg-[#F5F6FA] overflow-hidden">
            <SafeImage
              src={activeImage || product.previewImage || ASSETS.branding}
              alt={product.name}
              className="w-full aspect-[4/3] object-cover"
            />
          </div>
          {gallery.length > 1 && (
            <div className="flex flex-wrap gap-3">
              {gallery.map((img, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setActiveImage(img)}
                  className={`border transition-colors ${
                    activeImage === img ? 'border-[#6366F1]' : 'border-[#E5E7EB]'
                  }`}
                >
                  <SafeImage src={img} alt={`${product.name} view ${i + 1}`} className="w-24 h-18 object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Contiguous Purchase Module */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 border border-[#E5E7EB] bg-white p-7 space-y-6">
          <div>
            <p className="text-xs text-[#71717A] mb-2">
              {product.categoryName || 'Template'} · {product.fileFormat}
            </p>
            <h1 className="font-display text-2xl lg:text-3xl font-bold tracking-[-0.02em] text-[#171923]">
              {product.name}
            </h1>
          </div>

          <div className="flex items-baseline gap-3 pb-6 border-b border-[#E5E7EB] font-mono tabular-nums">
            <span className="text-2xl font-bold text-[#171923]">
              {product.isFree ? 'Gratis' : formatIDR(price)}
            </span>
            {!product.isFree && product.salePrice && product.salePrice > 0 && product.salePrice < product.regularPrice && (
              <span className="text-sm text-[#71717A] line-through">
                {formatIDR(product.regularPrice)}
              </span>
            )}
          </div>

          <p className="text-sm text-[#71717A] leading-relaxed">{product.description}</p>

          {featureLines.length > 0 && (
            <div>
              <h2 className="font-display text-sm font-semibold text-[#171923] mb-3">Yang Anda dapatkan</h2>
              <ul className="space-y-2 text-sm text-[#171923]">
                {featureLines.map((line, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#6366F1] shrink-0 mt-0.5" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <dl className="divide-y divide-[#E5E7EB] border-y border-[#E5E7EB] text-xs">
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#71717A]">Format File</dt>
              <dd className="font-medium text-[#171923] text-right">{product.fileFormat}</dd>
            </div>
            {product.compatibility && (
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-[#71717A]">Kompatibilitas</dt>
                <dd className="font-medium text-[#171923] text-right">{product.compatibility}</dd>
              </div>
            )}
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#71717A]">Lisensi</dt>
              <dd className="font-medium text-[#171923] text-right">
                <Link to="/license" className="underline hover:text-[#6366F1]">
                  {product.license || 'Lisensi Standar'}
                </Link>
              </dd>
            </div>
          </dl>

          <div className="flex flex-col sm:flex-row gap-3">
            {product.isFree ? (
              <button
                type="button"
                onClick={handleFreeDownload}
                disabled={downloading}
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium bg-[#171923] text-white hover:bg-[#2a2d3d] disabled:opacity-60"
              >
                <Download className="w-4 h-4" />
                {downloading ? 'Menyiapkan...' : 'Unduh Resource Gratis'}
              </button>
            ) : (
              <Link
                to={`/checkout/${product.slug}`}
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium bg-[#6366F1] text-white hover:bg-[#4F46E5]"
              >
                <ShoppingBag className="w-4 h-4" />
                Beli Template
              </Link>
            )}
            <button
              type="button"
              onClick={handleFavorite}
              aria-label="Simpan ke favorit"
              className="px-4 py-3 border border-[#E5E7EB] text-[#171923] hover:bg-[#F5F6FA] inline-flex items-center justify-center"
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
              <Link key={item.id} to={`/store/${item.slug}`} className="nb-card bg-[#FFFDF8] overflow-hidden flex flex-col min-w-0">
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
                    {item.isFree ? 'Gratis' : formatIDR(getEffectivePrice(item.regularPrice, item.salePrice))}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
