import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, Search, User, X } from 'lucide-react';
import { BrandMark } from './BrandMark';
import { useAuth } from '../context/AuthContext';

const NAV_LINKS = [
  { label: 'Beranda', to: '/' },
  { label: 'Desain Grafis', to: '/category/graphic-design' },
  { label: 'Photoshop', to: '/category/photoshop-tutorials' },
  { label: 'AI & Tools', to: '/category/ai-creative-tools' },
  { label: 'Inspirasi', to: '/inspiration' },
  { label: 'Resource Gratis', to: '/resources' },
  { label: 'Toko Digital', to: '/store' },
];

export function Header() {
  const { user, isAdmin, isAuthor } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const location = useLocation();
  const navigate = useNavigate();

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    setSearchOpen(false);
    setMobileOpen(false);
    navigate(`/search?q=${encodeURIComponent(q)}`);
  };

  return (
    <header className="no-print sticky top-0 z-40 bg-[#F5F0E6] border-b-2 border-[#14141A]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <Link to="/" className="whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4356D6]">
          <BrandMark />
        </Link>

        <nav
          aria-label="Navigasi utama"
          className="hidden xl:flex items-center gap-4 text-[13px] font-bold text-[#14141A]"
        >
          {NAV_LINKS.map((item) => {
            const active =
              item.to === '/'
                ? location.pathname === '/'
                : location.pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`whitespace-nowrap shrink-0 px-2.5 py-1.5 rounded-lg border-[1.5px] transition-colors ${
                  active
                    ? 'bg-[#F7CE38] border-[#14141A] shadow-[2px_2px_0_#14141A]'
                    : 'border-transparent hover:border-[#14141A] hover:bg-[#FFFDF8]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            aria-label="Buka pencarian"
            className="p-2 rounded-lg border-[1.5px] border-[#14141A] bg-[#FFFDF8] text-[#14141A] shadow-[2px_2px_0_#14141A] hover:bg-[#F7CE38] transition-colors"
          >
            <Search className="w-4 h-4" />
          </button>

          {user ? (
            <Link
              to={isAdmin || isAuthor ? '/admin' : '/account'}
              rel="nofollow"
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 text-[13px] font-bold bg-[#27B0DF] text-[#14141A] border-2 border-[#14141A] rounded-lg shadow-[2px_2px_0_#14141A] hover:bg-[#1fa0cd] transition-colors whitespace-nowrap shrink-0"
            >
              <User className="w-3.5 h-3.5" />
              {isAdmin ? 'Admin' : isAuthor ? 'Studio' : 'Akun'}
            </Link>
          ) : (
            <Link
              to="/login"
              rel="nofollow"
              className="hidden sm:inline-flex items-center px-4 py-2 text-[13px] font-bold bg-[#27B0DF] text-[#14141A] border-2 border-[#14141A] rounded-lg shadow-[2px_2px_0_#14141A] hover:bg-[#1fa0cd] transition-colors whitespace-nowrap shrink-0"
            >
              Masuk
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Buka menu"
            className="xl:hidden p-2 rounded-lg border-[1.5px] border-[#14141A] bg-[#FFFDF8] text-[#14141A] shadow-[2px_2px_0_#14141A]"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {searchOpen && (
        <div className="border-t-2 border-[#14141A] bg-[#A6EE9D]">
          <form onSubmit={handleSearch} className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center gap-2.5">
            <input
              type="search"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari tutorial, panduan Photoshop, inspirasi, atau template..."
              className="flex-1 min-w-0 px-3.5 py-2 text-sm bg-[#FFFDF8] border-2 border-[#14141A] rounded-lg text-[#14141A] placeholder:text-[#52525B] focus:outline-none"
            />
            <button
              type="submit"
              className="nb-btn px-4 py-2 text-xs font-bold bg-[#F7CE38] text-[#14141A] whitespace-nowrap shrink-0"
            >
              Cari
            </button>
            <button
              type="button"
              onClick={() => setSearchOpen(false)}
              className="p-2 rounded-lg border-2 border-[#14141A] bg-[#FFFDF8] text-[#14141A]"
              aria-label="Tutup pencarian"
            >
              <X className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {mobileOpen && (
        <div className="xl:hidden border-t-2 border-[#14141A] bg-[#F5F0E6]">
          <nav className="max-w-[1280px] mx-auto px-4 py-4 grid grid-cols-2 gap-2">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="py-2.5 px-3 text-xs font-bold text-[#14141A] bg-[#FFFDF8] border-2 border-[#14141A] rounded-lg shadow-[2px_2px_0_#14141A] text-center"
              >
                {item.label}
              </Link>
            ))}
            <Link
              to={user ? (isAdmin || isAuthor ? '/admin' : '/account') : '/login'}
              rel="nofollow"
              onClick={() => setMobileOpen(false)}
              className="col-span-2 mt-1 text-center py-2.5 text-sm font-bold bg-[#27B0DF] text-[#14141A] border-2 border-[#14141A] rounded-lg shadow-[2px_2px_0_#14141A]"
            >
              {user ? (isAdmin ? 'Dasbor Admin' : isAuthor ? 'Studio Penulis' : 'Akun Saya') : 'Masuk'}
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
