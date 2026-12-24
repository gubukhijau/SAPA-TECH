import { Link } from 'react-router-dom';
import { Instagram, Mail, MapPin, Youtube } from 'lucide-react';
import { BrandMark } from './BrandMark';
import { CloverGreen, FlowerOrange, RingSticker } from './NeoDecorations';
import { useSiteBrand } from '../context/SiteBrandContext';
import { isSafeUrl } from '../lib/utils';

export function Footer() {
  const { brand } = useSiteBrand();
  const displayDomain = (brand.domain || 'https://sapatech.cloud')
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '');
  const description =
    brand.footerDescription ||
    `${brand.tagline} Edukasi desain grafis praktis, panduan Photoshop, inspirasi, dan template digital.`;
  const hasInstagram = Boolean(brand.instagramUrl && isSafeUrl(brand.instagramUrl));
  const hasYouTube = Boolean(brand.youtubeUrl && isSafeUrl(brand.youtubeUrl));

  return (
    <footer className="no-print relative overflow-hidden border-t-2 border-[#14141A] bg-gradient-to-b from-[#D7CEF3] via-[#B4A0E5] to-[#8C70CC] text-[#14141A]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 relative z-10">
        <div className="flex items-start justify-between gap-6 pb-8 border-b-2 border-[#14141A]/30">
          <div>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] text-[#14141A] inline-flex items-center gap-3">
              Sampai jumpa
              <span className="inline-block w-3 h-3 rounded-full bg-[#F46024] border-2 border-[#14141A]" />
            </h2>
            <p className="mt-2 text-sm font-medium text-[#14141A]/85 max-w-md">{description}</p>
          </div>
          <div className="hidden sm:flex items-center gap-3 shrink-0">
            <FlowerOrange className="w-11 h-11 rotate-12" />
            <CloverGreen className="w-14 h-14 -rotate-6" />
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 py-10">
          <div className="col-span-2 lg:col-span-1 space-y-3">
            <BrandMark />
            <p className="text-xs font-mono font-semibold text-[#14141A]/80">{displayDomain}</p>

            {(brand.location || brand.contactEmail || hasInstagram || hasYouTube) && (
              <div className="space-y-1.5 pt-1 text-xs font-semibold text-[#14141A]/85">
                {brand.location && (
                  <p className="inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span>{brand.location}</span>
                  </p>
                )}
                {brand.contactEmail && (
                  <p>
                    <a
                      href={`mailto:${brand.contactEmail}`}
                      className="inline-flex items-center gap-1.5 hover:underline break-all"
                    >
                      <Mail className="w-3.5 h-3.5 shrink-0" />
                      <span>{brand.contactEmail}</span>
                    </a>
                  </p>
                )}
                {(hasInstagram || hasYouTube) && (
                  <div className="flex items-center gap-2 pt-1">
                    {hasInstagram && (
                      <a
                        href={brand.instagramUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="Instagram"
                        className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#FFFDF8] border-2 border-[#14141A] shadow-[2px_2px_0_#14141A] hover:bg-[#F7CE38]"
                      >
                        <Instagram className="w-4 h-4" />
                      </a>
                    )}
                    {hasYouTube && (
                      <a
                        href={brand.youtubeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="YouTube"
                        className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#FFFDF8] border-2 border-[#14141A] shadow-[2px_2px_0_#14141A] hover:bg-[#F46024] hover:text-white"
                      >
                        <Youtube className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="pt-1 hidden lg:block">
              <RingSticker color="#4356D6" className="w-9 h-9" />
            </div>
          </div>

          <div>
            <h3 className="font-display text-sm font-extrabold mb-3">Editorial</h3>
            <ul className="space-y-2 text-xs sm:text-sm font-medium">
              <li><Link to="/category/graphic-design" className="hover:underline">Desain Grafis</Link></li>
              <li><Link to="/category/photoshop-tutorials" className="hover:underline">Tutorial Photoshop</Link></li>
              <li><Link to="/category/logo-branding" className="hover:underline">Logo &amp; Branding</Link></li>
              <li><Link to="/category/ai-creative-tools" className="hover:underline">AI &amp; Tools Kreatif</Link></li>
              <li><Link to="/inspiration" className="hover:underline">Inspirasi Desain</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-sm font-extrabold mb-3">Resource &amp; Toko</h3>
            <ul className="space-y-2 text-xs sm:text-sm font-medium">
              <li><Link to="/resources" className="hover:underline">Resource Gratis</Link></li>
              <li><Link to="/store" className="hover:underline">Toko Digital</Link></li>
              <li><Link to="/account" rel="nofollow" className="hover:underline">Pesanan &amp; Unduhan Saya</Link></li>
              <li><Link to="/sitemap" className="hover:underline">Peta Situs</Link></li>
              <li><a href="/sitemap.xml" className="hover:underline">XML Sitemap</a></li>
            </ul>
          </div>

          <div className="col-span-2 sm:col-span-1">
            <h3 className="font-display text-sm font-extrabold mb-3">Platform &amp; Legal</h3>
            <ul className="grid grid-cols-2 sm:grid-cols-1 gap-x-4 gap-y-2 text-xs sm:text-sm font-medium">
              <li><Link to="/about" className="hover:underline">Tentang Kami</Link></li>
              <li><Link to="/contact" className="hover:underline">Hubungi Kami</Link></li>
              <li><Link to="/privacy-policy" className="hover:underline">Kebijakan Privasi</Link></li>
              <li><Link to="/terms" className="hover:underline">Syarat &amp; Ketentuan</Link></li>
              <li><Link to="/disclaimer" className="hover:underline">Disclaimer</Link></li>
              <li><Link to="/copyright" className="hover:underline">Kebijakan Hak Cipta</Link></li>
              <li><Link to="/license" className="hover:underline">Lisensi Produk Digital</Link></li>
            </ul>
          </div>
        </div>

        <div className="pt-6 border-t-2 border-[#14141A]/25 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs font-semibold">
          <p>
            © {new Date().getFullYear()} {brand.siteName} ({displayDomain}). Hak cipta dilindungi.
          </p>
          <div className="flex items-center gap-5">
            <a href="/robots.txt" className="hover:underline">robots.txt</a>
            <a href="/ads.txt" className="hover:underline">ads.txt</a>
            <Link to="/contact" className="hover:underline">Dukungan Redaksi</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
