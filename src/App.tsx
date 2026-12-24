import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { AuthProvider } from './context/AuthContext';
import { SiteBrandProvider } from './context/SiteBrandContext';
import { ToastProvider } from './context/ToastContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { HomePage } from './pages/HomePage';
import { CategoryPage } from './pages/CategoryPage';
import { ArticleDetailPage } from './pages/ArticleDetailPage';
import { InspirationPage } from './pages/InspirationPage';
import { StorePage } from './pages/StorePage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { AccountPage } from './pages/AccountPage';
import { LoginPage } from './pages/LoginPage';
import { LegalPage } from './pages/LegalPage';
import { SitemapPage } from './pages/SitemapPage';
import { AdminPage } from './pages/AdminPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { PaymentFinishPage } from './pages/PaymentFinishPage';
import { PaymentResultPage } from './pages/PaymentResultPage';
import { MidtransEndpointPage } from './pages/MidtransEndpointPage';
import { RuntimeSiteConfigLoader } from './components/RuntimeSiteConfigLoader';
import { normalizeCanonicalUrl } from './lib/utils';

const NON_INDEXABLE_PREFIXES = ['/admin', '/account', '/login', '/checkout', '/payment'];
const KNOWN_STATIC_PATHS = new Set([
  '/',
  '/inspiration',
  '/resources',
  '/store',
  '/about',
  '/contact',
  '/privacy-policy',
  '/terms',
  '/disclaimer',
  '/copyright',
  '/license',
  '/sitemap',
]);

function RouteMetaSync() {
  const { pathname } = useLocation();
  useEffect(() => {
    const clean = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');
    const isPrivate = NON_INDEXABLE_PREFIXES.some((p) => clean === p || clean.startsWith(`${p}/`));
    const isSearch = clean === '/search';
    const isKnownPublic =
      KNOWN_STATIC_PATHS.has(clean) ||
      /^\/category\/[^/]+$/.test(clean) ||
      /^\/tutorials\/[^/]+$/.test(clean) ||
      /^\/store\/[^/]+$/.test(clean);

    let robotsEl = document.querySelector('meta[name="robots"]');
    if (!robotsEl) {
      robotsEl = document.createElement('meta');
      robotsEl.setAttribute('name', 'robots');
      document.head.appendChild(robotsEl);
    }

    if (isPrivate) {
      robotsEl.setAttribute('content', 'noindex, nofollow');
      document.querySelector('link[rel="canonical"]')?.remove();
      document.querySelector('meta[property="og:url"]')?.remove();
      return;
    }
    if (isSearch) {
      robotsEl.setAttribute('content', 'noindex, follow');
      document.querySelector('link[rel="canonical"]')?.remove();
      document.querySelector('meta[property="og:url"]')?.remove();
      return;
    }
    if (isKnownPublic) {
      const canonical = normalizeCanonicalUrl(clean, clean);
      robotsEl.setAttribute('content', 'index, follow');
      let link = document.querySelector('link[rel="canonical"]');
      if (!link) {
        link = document.createElement('link');
        link.setAttribute('rel', 'canonical');
        document.head.appendChild(link);
      }
      link.setAttribute('href', canonical);
      let ogUrl = document.querySelector('meta[property="og:url"]');
      if (!ogUrl) {
        ogUrl = document.createElement('meta');
        ogUrl.setAttribute('property', 'og:url');
        document.head.appendChild(ogUrl);
      }
      ogUrl.setAttribute('content', canonical);
      return;
    }
    // Unknown route (404)
    robotsEl.setAttribute('content', 'noindex, nofollow');
    document.querySelector('link[rel="canonical"]')?.remove();
    document.querySelector('meta[property="og:url"]')?.remove();
  }, [pathname]);
  return null;
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function AppShell() {
  const { pathname } = useLocation();
  const isAdminRoute = pathname.startsWith('/admin');

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F0E6] text-[#14141A]">
      <ScrollToTop />
      <RouteMetaSync />
      <RuntimeSiteConfigLoader />
      {!isAdminRoute && <Header />}
      <main className="flex-1">
        <ErrorBoundary>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/category/:slug" element={<CategoryPage />} />
            <Route path="/search" element={<CategoryPage isSearch />} />
            <Route path="/tutorials/:slug" element={<ArticleDetailPage />} />
            <Route path="/inspiration" element={<InspirationPage />} />
            <Route path="/resources" element={<StorePage mode="free" />} />
            <Route path="/store" element={<StorePage mode="all" />} />
            <Route path="/store/:slug" element={<ProductDetailPage />} />
            <Route path="/checkout/:slug" element={<CheckoutPage />} />
            <Route path="/payment/finish" element={<PaymentFinishPage />} />
            <Route path="/payment/success" element={<PaymentResultPage mode="success" />} />
            <Route path="/payment/failed" element={<PaymentResultPage mode="failed" />} />
            <Route path="/payment/notification" element={<MidtransEndpointPage kind="notification" />} />
            <Route path="/payment/recurring" element={<MidtransEndpointPage kind="recurring" />} />
            <Route path="/payment/account-linking" element={<MidtransEndpointPage kind="account-linking" />} />
            <Route path="/account" element={<AccountPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/about" element={<LegalPage slug="about" />} />
            <Route path="/contact" element={<LegalPage slug="contact" />} />
            <Route path="/privacy-policy" element={<LegalPage slug="privacy-policy" />} />
            <Route path="/terms" element={<LegalPage slug="terms" />} />
            <Route path="/disclaimer" element={<LegalPage slug="disclaimer" />} />
            <Route path="/copyright" element={<LegalPage slug="copyright" />} />
            <Route path="/license" element={<LegalPage slug="license" />} />
            <Route path="/sitemap" element={<SitemapPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </ErrorBoundary>
      </main>
      {!isAdminRoute && <Footer />}
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <SiteBrandProvider>
          <ToastProvider>
            <AppShell />
          </ToastProvider>
        </SiteBrandProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
