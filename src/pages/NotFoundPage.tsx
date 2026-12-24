import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, BookOpen, Home, Layers, Search, ShoppingBag, Sparkles } from 'lucide-react';
import { updatePageMeta } from '../lib/utils';
import {
  BurstLime,
  CloverGreen,
  ExclamationSticker,
  FlowerOrange,
  RingSticker,
  SparkleYellow,
  SquiggleYellow,
} from '../components/NeoDecorations';

const QUICK_LINKS = [
  {
    to: '/category/graphic-design',
    label: 'Desain Grafis',
    desc: 'Prinsip layout & dasar desain modern.',
    icon: Layers,
    bg: 'bg-[#A6EE9D]',
  },
  {
    to: '/category/photoshop-tutorials',
    label: 'Tutorial Photoshop',
    desc: 'Panduan retouching, masking & poster.',
    icon: Sparkles,
    bg: 'bg-[#C7B9EE]',
  },
  {
    to: '/resources',
    label: 'Aset Gratis',
    desc: 'Template & mockup siap unduh.',
    icon: BookOpen,
    bg: 'bg-[#F7CE38]',
  },
  {
    to: '/store',
    label: 'Toko Digital',
    desc: 'Paket template & kit branding premium.',
    icon: ShoppingBag,
    bg: 'bg-[#27B0DF]',
  },
];

export function NotFoundPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  useEffect(() => {
    updatePageMeta({
      title: '404 – Halaman Tidak Ditemukan | SAPA TECH',
      description: 'Halaman yang Anda cari tidak ditemukan atau telah dipindahkan.',
      robots: 'noindex, nofollow',
    });
  }, []);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    navigate(`/search?q=${encodeURIComponent(trimmed)}`);
  };

  return (
    <div className="relative bg-[#F5F0E6] text-[#14141A] overflow-x-clip px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
      {/* Dekorasi geometris latar belakang */}
      <RingSticker
        color="#9B7EDE"
        className="hidden lg:block absolute top-12 left-8 w-12 h-12 -rotate-12 pointer-events-none"
      />
      <CloverGreen className="hidden lg:block absolute bottom-12 right-10 w-16 h-16 rotate-12 pointer-events-none opacity-90" />

      <div className="max-w-[960px] mx-auto relative z-10 space-y-8">
        {/* Panel Hero 404 */}
        <section className="nb-panel bg-[#4356D6] text-white p-6 sm:p-10 lg:p-12 relative overflow-hidden">
          <SparkleYellow className="absolute top-6 right-10 sm:right-20 w-8 h-8 sm:w-10 sm:h-10 pointer-events-none" />
          <FlowerOrange className="hidden sm:block absolute -bottom-6 -right-6 w-28 h-28 rotate-12 pointer-events-none" />

          <div className="relative z-10 flex flex-col items-center text-center">
            <div className="relative inline-flex items-center justify-center mb-4">
              <span className="font-display text-[84px] sm:text-[128px] lg:text-[152px] font-extrabold leading-none tracking-tighter text-[#F7CE38] drop-shadow-[5px_5px_0_#14141A] select-none">
                404
              </span>
              <BurstLime
                labelTop="UPS!"
                labelBottom="NYASAR"
                className="w-24 h-16 sm:w-28 sm:h-20 rotate-6 absolute -top-2 -right-8 sm:-right-14"
              />
              <ExclamationSticker className="hidden sm:block w-8 h-12 -rotate-12 absolute -left-10 bottom-3" />
            </div>

            <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
              Page can’t be found
            </h1>

            <p className="mt-3 text-sm sm:text-base text-white/90 font-medium max-w-lg leading-relaxed">
              Halaman yang Anda tuju tidak ditemukan, sudah dihapus, atau alamat URL-nya keliru.
            </p>

            <div className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 bg-[#FFFDF8] text-[#14141A] border-2 border-[#14141A] rounded-lg shadow-[3px_3px_0_#14141A] max-w-full">
              <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#52525B] shrink-0">
                URL:
              </span>
              <code className="font-mono text-xs font-bold truncate">
                {location.pathname}
              </code>
            </div>

            {/* Pencarian cepat */}
            <form
              onSubmit={handleSearch}
              className="mt-7 w-full max-w-md flex flex-col sm:flex-row gap-2.5"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#52525B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari tutorial atau desain..."
                  aria-label="Cari tutorial atau desain"
                  className="w-full pl-10 pr-4 py-2.5 text-sm font-medium bg-[#FFFDF8] text-[#14141A] border-2 border-[#14141A] rounded-xl focus:outline-none focus:shadow-[3px_3px_0_#F7CE38]"
                />
              </div>
              <button
                type="submit"
                className="nb-btn px-5 py-2.5 text-sm font-extrabold bg-[#A6EE9D] text-[#14141A] whitespace-nowrap"
              >
                Cari
              </button>
            </form>

            {/* Tombol aksi utama */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/"
                className="nb-btn inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-extrabold bg-[#F7CE38] text-[#14141A]"
              >
                <Home className="w-4 h-4" />
                Back to Home
              </Link>
              <button
                type="button"
                onClick={() => navigate(-1)}
                className="nb-btn inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-extrabold bg-[#FFFDF8] text-[#14141A]"
              >
                <ArrowLeft className="w-4 h-4" />
                Halaman Sebelumnya
              </button>
            </div>
          </div>

          <div className="relative z-10 mt-8 pt-4 border-t-2 border-dashed border-white/35 flex items-center justify-between gap-3">
            <span className="font-mono text-[11px] font-semibold text-white/85">
              sapatech.cloud
            </span>
            <SquiggleYellow className="w-16 h-9 shrink-0" />
          </div>
        </section>

        {/* Tautan cepat */}
        <section className="space-y-4">
          <div className="flex items-center gap-3">
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#14141A]">
              Jelajahi Bagian Populer
            </h2>
            <span className="flex-1 nb-dashed-divider" />
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {QUICK_LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className="nb-card bg-[#FFFDF8] p-4 flex flex-col justify-between gap-3"
                >
                  <span
                    className={`w-10 h-10 rounded-xl border-2 border-[#14141A] flex items-center justify-center ${item.bg}`}
                  >
                    <Icon className="w-5 h-5 text-[#14141A]" />
                  </span>
                  <div>
                    <p className="font-display text-sm font-extrabold text-[#14141A]">
                      {item.label}
                    </p>
                    <p className="text-xs text-[#52525B] font-medium mt-1 leading-snug">
                      {item.desc}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
