import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Search } from 'lucide-react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { DEFAULT_PRODUCT_CATEGORIES } from '../lib/seedData';
import { ASSETS, formatIDR, getEffectivePrice, updatePageMeta } from '../lib/utils';
import type { Product, ProductCategory } from '../types/models';
import { SafeImage } from '../components/SafeImage';
import { AdSlot } from '../components/AdSlot';

export function StorePage({ mode = 'all' }: { mode?: 'all' | 'free' }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<ProductCategory[]>(
    DEFAULT_PRODUCT_CATEGORIES.map((c) => ({ ...c })),
  );
  const [selectedCat, setSelectedCat] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    updatePageMeta({
      title:
        mode === 'free'
          ? 'Resource Desain Gratis | SAPA TECH'
          : 'Toko Digital – Template & Aset Premium | SAPA TECH',
      description:
        mode === 'free'
          ? 'Unduh template desain grafis gratis, mockup Photoshop, dan starter kit kreatif dari SAPA TECH.'
          : 'Jelajahi template digital premium PSD, AI, EPS, SVG, dan PDF termasuk branding kit, poster, dan carousel media sosial.',
      canonical: mode === 'free' ? 'https://sapatech.cloud/resources' : 'https://sapatech.cloud/store',
    });

    async function loadStore() {
      setLoading(true);
      try {
        const [prodSnap, catSnap] = await Promise.all([
          getDocs(
            query(
              collection(db, 'products'),
              where('status', '==', 'active'),
              limit(60),
            ),
          ),
          getDocs(query(collection(db, 'productCategories'), limit(30))),
        ]);

        const loadedProds = prodSnap.docs.map((d) => d.data() as Product);
        const loadedCats = catSnap.docs.length
          ? catSnap.docs.map((d) => d.data() as ProductCategory).sort((a, b) => a.sortOrder - b.sortOrder)
          : DEFAULT_PRODUCT_CATEGORIES.map((c) => ({ ...c }));

        setProducts(loadedProds);
        setCategories(loadedCats);
      } catch (err) {
        console.error('Store fetch error:', err);
      } finally {
        setLoading(false);
      }
    }

    void loadStore();
  }, [mode]);

  const filtered = products.filter((p) => {
    if (mode === 'free' && !p.isFree) return false;
    if (selectedCat !== 'all' && p.categoryId !== selectedCat) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.fileFormat.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="bg-[#F5F0E6] min-h-[70vh]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
        <header className="nb-panel bg-[#FFFDF8] p-6 sm:p-8 mb-10">
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-[#14141A]">
            {mode === 'free' ? 'Resource Gratis' : 'Toko Digital'}
          </h1>
          <p className="mt-2 text-sm text-[#52525B] font-medium max-w-2xl">
            {mode === 'free'
              ? 'Mockup PSD gratis pilihan, starter carousel editorial, dan elemen desain siap unduh.'
              : 'Template siap produksi, branding kit, set media sosial, dan aset Photoshop.'}
          </p>

          <div className="mt-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedCat('all')}
                className={`px-3 py-1.5 text-xs font-bold border-[1.5px] border-[#14141A] rounded-lg transition-colors ${
                  selectedCat === 'all'
                    ? 'bg-[#F7CE38] text-[#14141A] shadow-[2px_2px_0_#14141A]'
                    : 'bg-[#F5F0E6] text-[#14141A] hover:bg-[#A6EE9D]'
                }`}
              >
                Semua
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCat(cat.id)}
                  className={`px-3 py-1.5 text-xs font-bold border-[1.5px] border-[#14141A] rounded-lg transition-colors whitespace-nowrap ${
                    selectedCat === cat.id
                      ? 'bg-[#F7CE38] text-[#14141A] shadow-[2px_2px_0_#14141A]'
                      : 'bg-[#F5F0E6] text-[#14141A] hover:bg-[#A6EE9D]'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>

            <div className="relative w-full lg:w-72 shrink-0">
              <Search className="w-4 h-4 text-[#52525B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari format atau judul..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-[#F5F0E6] border-2 border-[#14141A] rounded-lg focus:outline-none focus:bg-white"
              />
            </div>
          </div>
        </header>

        {mode === 'all' && <AdSlot placement="store" />}

        {loading ? (
          <div className="article-grid">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="nb-card bg-[#FFFDF8] p-3 space-y-3 animate-pulse">
                <div className="aspect-[4/3] bg-[#F5F0E6] rounded-lg" />
                <div className="h-4 w-28 bg-[#F5F0E6]" />
                <div className="h-4 w-full bg-[#F5F0E6]" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="nb-panel bg-[#FFFDF8] p-8 sm:p-10 text-center">
            <h2 className="font-display text-lg font-extrabold text-[#14141A]">
              Belum ada {mode === 'free' ? 'resource gratis' : 'produk'} yang cocok
            </h2>
            <p className="mt-2 text-sm text-[#52525B] max-w-md mx-auto">
              {products.length === 0
                ? 'Masuk sebagai Admin lalu klik Inisialisasi Data Awal di Dasbor Admin → Ringkasan untuk mengisi template awal.'
                : 'Coba hapus filter atau cari format file lainnya.'}
            </p>
          </div>
        ) : (
          <div className="article-grid">
            {filtered.map((prod) => {
              const effective = getEffectivePrice(prod.regularPrice, prod.salePrice);
              return (
                <Link
                  key={prod.id}
                  to={`/store/${prod.slug}`}
                  className="nb-card bg-[#FFFDF8] flex flex-col overflow-hidden min-w-0"
                >
                  <div className="border-b-2 border-[#14141A] overflow-hidden bg-[#F5F0E6]">
                    <SafeImage
                      src={prod.previewImage || ASSETS.branding}
                      alt={prod.name}
                      className="w-full aspect-[4/3] object-cover"
                    />
                  </div>
                  <div className="p-3 sm:p-4 flex-1 flex flex-col gap-2 min-w-0">
                    <span
                      className={`inline-block self-start max-w-full truncate px-2 py-0.5 text-[10px] font-bold border border-[#14141A] rounded-md ${
                        prod.isFree ? 'bg-[#A6EE9D]' : 'bg-[#F7CE38]'
                      }`}
                    >
                      {prod.isFree ? `GRATIS · ${prod.fileFormat}` : prod.categoryName || 'Template'}
                    </span>
                    <h2 className="font-display text-xs sm:text-sm font-extrabold text-[#14141A] line-clamp-2">
                      {prod.name}
                    </h2>
                    <p className="text-[11px] text-[#52525B] leading-relaxed line-clamp-2 flex-1">
                      {prod.description}
                    </p>
                    <div className="pt-2 border-t border-dashed border-[#14141A]/25 flex flex-wrap items-center justify-between gap-2 mt-auto">
                      <div className="flex flex-wrap items-baseline gap-1.5 font-mono tabular-nums">
                        <span className="text-xs sm:text-sm font-extrabold text-[#14141A]">
                          {prod.isFree ? 'Gratis' : formatIDR(effective)}
                        </span>
                        {!prod.isFree && prod.salePrice && prod.salePrice > 0 && prod.salePrice < prod.regularPrice && (
                          <span className="text-[10px] text-[#52525B] line-through">
                            {formatIDR(prod.regularPrice)}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] font-bold text-[#4356D6] inline-flex items-center gap-1">
                        {prod.isFree && <Download className="w-3 h-3" />}
                        {prod.isFree ? 'Ambil' : 'Detail'}
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
