import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { DEFAULT_CATEGORIES, DEFAULT_LEGAL_PAGES } from '../lib/seedData';
import { updatePageMeta } from '../lib/utils';
import type { Article, Product } from '../types/models';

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
    <div className="max-w-[1040px] mx-auto px-5 lg:px-8 py-12 lg:py-16 space-y-12">
      <header className="pb-6 border-b border-[#E5E7EB]">
        <h1 className="font-display text-3xl font-bold text-[#171923]">Peta Situs</h1>
        <p className="mt-2 text-sm text-[#71717A]">
          Indeks terstruktur halaman SAPA TECH. Feed yang dapat dibaca mesin:{' '}
          <a href="/sitemap.xml" className="text-[#6366F1] underline">/sitemap.xml</a>.
        </p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
        <div>
          <h2 className="font-display text-base font-semibold text-[#171923] mb-4">Bagian Utama</h2>
          <ul className="space-y-2 text-sm text-[#71717A]">
            <li><Link to="/" className="hover:text-[#171923]">Beranda</Link></li>
            <li><Link to="/inspiration" className="hover:text-[#171923]">Inspirasi Desain</Link></li>
            <li><Link to="/resources" className="hover:text-[#171923]">Resource Gratis</Link></li>
            <li><Link to="/store" className="hover:text-[#171923]">Toko Digital</Link></li>
          </ul>

          <h2 className="font-display text-base font-semibold text-[#171923] mt-8 mb-4">Legal &amp; Info</h2>
          <ul className="space-y-2 text-sm text-[#71717A]">
            {DEFAULT_LEGAL_PAGES.map((p) => (
              <li key={p.id}><Link to={`/${p.slug}`} className="hover:text-[#171923]">{p.title}</Link></li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="font-display text-base font-semibold text-[#171923] mb-4">Kategori Artikel</h2>
          <ul className="space-y-2 text-sm text-[#71717A]">
            {DEFAULT_CATEGORIES.map((c) => (
              <li key={c.id}><Link to={`/category/${c.slug}`} className="hover:text-[#171923]">{c.name}</Link></li>
            ))}
          </ul>
        </div>

        <div className="space-y-8">
          <div>
            <h2 className="font-display text-base font-semibold text-[#171923] mb-4">Artikel Terbit</h2>
            {articles.length === 0 ? (
              <p className="text-xs text-[#71717A]">Belum ada artikel yang diterbitkan.</p>
            ) : (
              <ul className="space-y-2 text-sm text-[#71717A]">
                {articles.map((a) => (
                  <li key={a.id}><Link to={`/tutorials/${a.slug}`} className="hover:text-[#171923]">{a.title}</Link></li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <h2 className="font-display text-base font-semibold text-[#171923] mb-4">Produk Digital</h2>
            {products.length === 0 ? (
              <p className="text-xs text-[#71717A]">Belum ada produk toko yang aktif.</p>
            ) : (
              <ul className="space-y-2 text-sm text-[#71717A]">
                {products.map((p) => (
                  <li key={p.id}><Link to={`/store/${p.slug}`} className="hover:text-[#171923]">{p.name}</Link></li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
