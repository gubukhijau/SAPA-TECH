import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { DEFAULT_CATEGORIES, DEFAULT_LEGAL_PAGES } from '../lib/seedData';
import { updatePageMeta } from '../lib/utils';
import type { Article, Product } from '../types/models';
import { FlowerOrange, SparkleYellow } from '../components/NeoDecorations';

export function SitemapPage() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [products, setProducts] = useState<Product[]>([]);

  useEffect(() => {
    updatePageMeta({
      title: 'Peta Situs | SAPA TECH',
      description: 'Direktori navigasi lengkap untuk tutorial, kategori, template digital, dan halaman legal SAPA TECH.',
      canonical: 'https://sapatech.cloud/sitemap',
    });

    Promise.all([
      getDocs(query(collection(db, 'articles'), where('status', '==', 'published'), limit(50))),
      getDocs(query(collection(db, 'products'), where('status', '==', 'active'), limit(50))),
    ])
      .then(([artSnap, prodSnap]) => {
        setArticles(artSnap.docs.map((d) => d.data() as Article));
        setProducts(prodSnap.docs.map((d) => d.data() as Product));
      })
      .catch(() => {});
  }, []);

  return (
    <div className="bg-[#F5F0E6] min-h-[70vh] text-[#14141A]">
      <div className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14 space-y-8">
        <header className="nb-panel bg-[#4356D6] text-white p-6 sm:p-8 relative overflow-hidden">
          <SparkleYellow className="hidden sm:block absolute top-5 right-20 w-8 h-8 pointer-events-none" />
          <FlowerOrange className="hidden sm:block absolute -bottom-6 -right-6 w-20 h-20 rotate-12 pointer-events-none opacity-90" />
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="inline-block px-2.5 py-0.5 text-[11px] font-extrabold bg-[#F7CE38] text-[#14141A] border-2 border-[#14141A] rounded-md mb-2">
                Direktori Lengkap
              </span>
              <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
                Peta Situs
              </h1>
              <p className="mt-2 text-sm font-medium text-white/90 max-w-xl">
                Indeks terstruktur seluruh halaman, kategori, tutorial, dan template digital SAPA TECH.
              </p>
            </div>
            <a
              href="/sitemap.xml"
              className="nb-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-mono font-extrabold bg-[#A6EE9D] text-[#14141A] shrink-0 self-start sm:self-auto"
            >
              /sitemap.xml
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="nb-panel bg-[#FFFDF8] p-6 space-y-6">
            <div>
              <h2 className="inline-block px-2.5 py-1 font-display text-sm font-extrabold bg-[#F7CE38] border-2 border-[#14141A] rounded-lg mb-4">
                Bagian Utama
              </h2>
              <ul className="space-y-2.5 text-sm font-bold text-[#14141A]">
                <li><Link to="/" className="hover:text-[#4356D6] hover:underline">Beranda</Link></li>
                <li><Link to="/inspiration" className="hover:text-[#4356D6] hover:underline">Inspirasi Desain</Link></li>
                <li><Link to="/resources" className="hover:text-[#4356D6] hover:underline">Resource Gratis</Link></li>
                <li><Link to="/store" className="hover:text-[#4356D6] hover:underline">Toko Digital</Link></li>
              </ul>
            </div>

            <div className="pt-4 border-t-2 border-dashed border-[#14141A]/20">
              <h2 className="inline-block px-2.5 py-1 font-display text-sm font-extrabold bg-[#C7B9EE] border-2 border-[#14141A] rounded-lg mb-4">
                Legal &amp; Info
              </h2>
              <ul className="space-y-2 text-sm font-semibold text-[#52525B]">
                {DEFAULT_LEGAL_PAGES.map((p) => (
                  <li key={p.id}>
                    <Link to={`/${p.slug}`} className="hover:text-[#14141A] hover:underline">
                      {p.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="nb-panel bg-[#A6EE9D] p-6">
            <h2 className="inline-block px-2.5 py-1 font-display text-sm font-extrabold bg-[#FFFDF8] border-2 border-[#14141A] rounded-lg mb-4">
              Kategori Artikel
            </h2>
            <ul className="space-y-2.5 text-sm font-bold text-[#14141A]">
              {DEFAULT_CATEGORIES.map((c) => (
                <li key={c.id}>
                  <Link
                    to={`/category/${c.slug}`}
                    className="hover:underline inline-flex items-center gap-1.5"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-[#14141A] shrink-0" />
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="nb-panel bg-[#FFFDF8] p-6 space-y-6">
            <div>
              <h2 className="inline-block px-2.5 py-1 font-display text-sm font-extrabold bg-[#27B0DF] border-2 border-[#14141A] rounded-lg mb-4">
                Artikel Terbit
              </h2>
              {articles.length === 0 ? (
                <p className="text-xs font-medium text-[#52525B]">
                  Belum ada artikel yang diterbitkan.
                </p>
              ) : (
                <ul className="space-y-2 text-sm font-semibold text-[#52525B]">
                  {articles.map((a) => (
                    <li key={a.id}>
                      <Link
                        to={`/tutorials/${a.slug}`}
                        className="hover:text-[#4356D6] hover:underline"
                      >
                        {a.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="pt-4 border-t-2 border-dashed border-[#14141A]/20">
              <h2 className="inline-block px-2.5 py-1 font-display text-sm font-extrabold bg-[#F7CE38] border-2 border-[#14141A] rounded-lg mb-4">
                Produk Digital
              </h2>
              {products.length === 0 ? (
                <p className="text-xs font-medium text-[#52525B]">
                  Belum ada produk toko yang aktif.
                </p>
              ) : (
                <ul className="space-y-2 text-sm font-semibold text-[#52525B]">
                  {products.map((p) => (
                    <li key={p.id}>
                      <Link
                        to={`/store/${p.slug}`}
                        className="hover:text-[#4356D6] hover:underline"
                      >
                        {p.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
