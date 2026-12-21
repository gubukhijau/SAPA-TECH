import { useEffect, useState } from 'react';
import { ASSETS, updatePageMeta } from '../lib/utils';
import { SafeImage } from '../components/SafeImage';

const GALLERY = [
  { id: 'g1', title: 'Seri Grid Geometris Swiss', discipline: 'Poster', specs: 'Cetak A2 · Grid 12 Kolom', image: ASSETS.posters },
  { id: 'g2', title: 'Sistem Alat Tulis Elara Studio', discipline: 'Branding', specs: 'Kertas Katun · Blind Deboss', image: ASSETS.branding },
  { id: 'g3', title: 'Kemasan Apotek Botani', discipline: 'Kemasan', specs: 'Kertas Matte · Botol Amber', image: ASSETS.packaging },
  { id: 'g4', title: 'Tipografi Carousel Modular', discipline: 'Media Sosial', specs: '1080 × 1080 px · Editorial', image: ASSETS.social },
  { id: 'g5', title: 'Arahan Ruang Kerja Editorial', discipline: 'Editorial', specs: 'Cahaya Alami · Palet Minimalis', image: ASSETS.hero },
  { id: 'g6', title: 'Latihan Color Grading Studio', discipline: 'Photoshop', specs: 'Kurva RGB · Non-Destruktif', image: ASSETS.photoshop },
];

const FILTERS = ['Semua', 'Poster', 'Branding', 'Kemasan', 'Media Sosial', 'Editorial', 'Photoshop'];

export function InspirationPage() {
  const [filter, setFilter] = useState('Semua');

  useEffect(() => {
    updatePageMeta({
      title: 'Galeri Inspirasi Desain | SAPA TECH',
      description: 'Inspirasi visual terkurasi seputar desain grafis, poster Swiss, branding kit, kemasan, grid media sosial, dan estetika Photoshop.',
      canonical: 'https://sapatech.cloud/inspiration',
    });
  }, []);

  const visible = filter === 'Semua' ? GALLERY : GALLERY.filter((g) => g.discipline === filter);

  return (
    <div className="bg-[#F5F0E6] min-h-[70vh]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
        <header className="nb-panel bg-[#A6EE9D] p-6 sm:p-8 mb-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div>
            <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-[#14141A]">
              Inspirasi Desain
            </h1>
            <p className="mt-2 text-sm text-[#14141A]/85 font-medium max-w-2xl">
              Galeri visual terkurasi yang menyoroti disiplin tata letak, referensi cetak taktil, dan sistem tipografi ekspresif.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {FILTERS.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilter(cat)}
                className={`px-3 py-1.5 text-xs font-bold border-[1.5px] border-[#14141A] rounded-lg transition-colors whitespace-nowrap ${
                  filter === cat
                    ? 'bg-[#F7CE38] text-[#14141A] shadow-[2px_2px_0_#14141A]'
                    : 'bg-[#FFFDF8] text-[#14141A] hover:bg-[#27B0DF]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </header>

        <div className="article-grid">
          {visible.map((item) => (
            <figure key={item.id} className="nb-card bg-[#FFFDF8] overflow-hidden flex flex-col">
              <div className="border-b-2 border-[#14141A] bg-[#F5F0E6] overflow-hidden">
                <SafeImage
                  src={item.image}
                  alt={item.title}
                  className="w-full aspect-[4/3] object-cover transition-transform duration-300 hover:scale-[1.04]"
                />
              </div>
              <figcaption className="p-3 sm:p-4 flex flex-col gap-1.5">
                <span className="inline-block self-start px-2 py-0.5 text-[10px] font-bold bg-[#C7B9EE] border border-[#14141A] rounded-md">
                  {item.discipline}
                </span>
                <h2 className="font-display text-xs sm:text-sm font-extrabold text-[#14141A]">
                  {item.title}
                </h2>
                <p className="text-[11px] font-medium text-[#52525B]">{item.specs}</p>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </div>
  );
}
