import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Send } from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { DEFAULT_LEGAL_PAGES } from '../lib/seedData';
import { updatePageMeta } from '../lib/utils';
import { useToast } from '../context/ToastContext';
import type { LegalPage as LegalPageModel } from '../types/models';
import { RichTextRenderer } from '../components/RichTextRenderer';
import { FlowerOrange, RingSticker, SparkleYellow } from '../components/NeoDecorations';

export function LegalPage({ slug }: { slug: string }) {
  const { showToast } = useToast();
  const fallback = DEFAULT_LEGAL_PAGES.find((p) => p.slug === slug);
  const [page, setPage] = useState<LegalPageModel | null>(fallback || null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const idMap: Record<string, string> = {
      about: 'page-about',
      contact: 'page-contact',
      'privacy-policy': 'page-privacy',
      terms: 'page-terms',
      disclaimer: 'page-disclaimer',
      copyright: 'page-copyright',
      license: 'page-license',
    };

    const currentFallback = DEFAULT_LEGAL_PAGES.find((p) => p.slug === slug) || null;
    setPage(currentFallback);

    updatePageMeta({
      title: `${currentFallback?.title || 'Informasi'} | SAPA TECH`,
      description: currentFallback?.seoDescription || 'Informasi platform dan kebijakan SAPA TECH.',
      canonical: `https://sapatech.cloud/${slug}`,
    });

    const docId = idMap[slug];
    if (docId) {
      getDoc(doc(db, 'pages', docId))
        .then((snap) => {
          if (snap.exists()) {
            setPage(snap.data() as LegalPageModel);
          }
        })
        .catch(() => {
          // Keep clean fallback text
        });
    }
  }, [slug]);

  const handleContactSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, subject, message }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Gagal mengirim pesan.', 'error');
      } else {
        showToast(data.message || 'Pesan berhasil diterima.', 'success');
        setName('');
        setEmail('');
        setSubject('');
        setMessage('');
      }
    } catch {
      showToast('Terjadi kesalahan jaringan saat mengirim pesan.', 'error');
    } finally {
      setSending(false);
    }
  };

  if (!page) {
    return (
      <div className="bg-[#F5F0E6] min-h-[70vh] flex items-center justify-center px-4 py-20">
        <div className="nb-panel max-w-md w-full bg-[#FFFDF8] p-8 text-center space-y-4">
          <h1 className="font-display text-2xl font-extrabold text-[#14141A]">
            Halaman tidak ditemukan
          </h1>
          <Link
            to="/"
            className="nb-btn inline-block px-5 py-2.5 text-sm font-extrabold bg-[#F7CE38] text-[#14141A]"
          >
            Kembali ke beranda
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="relative bg-[#F5F0E6] min-h-[75vh] text-[#14141A] overflow-x-clip">
      <RingSticker
        color="#9B7EDE"
        className="hidden xl:block absolute top-16 right-8 w-11 h-11 rotate-12 pointer-events-none"
      />

      <div className="max-w-[900px] mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14 relative z-10 space-y-8">
        <nav
          aria-label="Breadcrumb"
          className="text-xs font-bold text-[#52525B] flex flex-wrap items-center gap-2"
        >
          <Link to="/" className="hover:text-[#4356D6] hover:underline">
            Beranda
          </Link>
          <span aria-hidden="true">/</span>
          <span className="text-[#14141A]">{page.title}</span>
        </nav>

        <header className="nb-panel bg-[#4356D6] text-white p-6 sm:p-8 relative overflow-hidden">
          <SparkleYellow className="hidden sm:block absolute top-5 right-20 w-8 h-8 pointer-events-none" />
          <FlowerOrange className="hidden sm:block absolute -bottom-6 -right-6 w-20 h-20 rotate-12 pointer-events-none opacity-90" />
          <div className="relative z-10">
            <span className="inline-block px-2.5 py-0.5 text-[11px] font-extrabold bg-[#A6EE9D] text-[#14141A] border-2 border-[#14141A] rounded-md mb-2">
              {slug === 'contact' ? 'Hubungi Redaksi' : slug === 'about' ? 'Profil Platform' : 'Dokumen Resmi'}
            </span>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
              {page.title}
            </h1>
            {page.seoDescription && (
              <p className="mt-2 text-sm font-medium text-white/90 max-w-2xl">
                {page.seoDescription}
              </p>
            )}
          </div>
        </header>

        <article className="nb-panel bg-[#FFFDF8] p-6 sm:p-8 lg:p-10">
          <RichTextRenderer content={page.content} />
        </article>

        {slug === 'contact' && (
          <form onSubmit={handleContactSubmit} className="nb-panel bg-[#F7CE38] p-6 sm:p-8 space-y-4">
            <h2 className="font-display text-xl font-extrabold text-[#14141A]">
              Kirim Pertanyaan
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="ct-name" className="block text-xs font-extrabold text-[#14141A] mb-1.5">
                  Nama
                </label>
                <input
                  id="ct-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-medium border-2 border-[#14141A] rounded-xl bg-[#FFFDF8] focus:outline-none focus:shadow-[3px_3px_0_#14141A]"
                />
              </div>
              <div>
                <label htmlFor="ct-email" className="block text-xs font-extrabold text-[#14141A] mb-1.5">
                  Email
                </label>
                <input
                  id="ct-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono border-2 border-[#14141A] rounded-xl bg-[#FFFDF8] focus:outline-none focus:shadow-[3px_3px_0_#14141A]"
                />
              </div>
            </div>
            <div>
              <label htmlFor="ct-subject" className="block text-xs font-extrabold text-[#14141A] mb-1.5">
                Subjek
              </label>
              <input
                id="ct-subject"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-medium border-2 border-[#14141A] rounded-xl bg-[#FFFDF8] focus:outline-none focus:shadow-[3px_3px_0_#14141A]"
              />
            </div>
            <div>
              <label htmlFor="ct-msg" className="block text-xs font-extrabold text-[#14141A] mb-1.5">
                Pesan
              </label>
              <textarea
                id="ct-msg"
                rows={5}
                required
                minLength={10}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-medium border-2 border-[#14141A] rounded-xl bg-[#FFFDF8] focus:outline-none focus:shadow-[3px_3px_0_#14141A]"
              />
            </div>
            <button
              type="submit"
              disabled={sending}
              className="nb-btn inline-flex items-center gap-2 px-6 py-3 text-sm font-extrabold bg-[#27B0DF] text-[#14141A] disabled:opacity-60"
            >
              <Send className="w-4 h-4" />
              {sending ? 'Mengirim...' : 'Kirim Pesan'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
