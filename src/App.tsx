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
