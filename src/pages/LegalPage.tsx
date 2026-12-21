import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { DEFAULT_LEGAL_PAGES } from '../lib/seedData';
import { updatePageMeta } from '../lib/utils';
import { useToast } from '../context/ToastContext';
import type { LegalPage as LegalPageModel } from '../types/models';
import { RichTextRenderer } from '../components/RichTextRenderer';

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
      <div className="max-w-[720px] mx-auto px-5 py-20 text-center">
        <h1 className="font-display text-2xl font-bold text-[#171923]">Halaman tidak ditemukan</h1>
        <Link to="/" className="mt-6 inline-block text-sm text-[#6366F1] underline">Kembali ke beranda</Link>
      </div>
    );
  }

  return (
    <div className="max-w-[820px] mx-auto px-5 lg:px-8 py-12 lg:py-16">
      <nav aria-label="Breadcrumb" className="text-xs text-[#71717A] mb-6 flex items-center gap-2">
        <Link to="/" className="hover:text-[#171923]">Beranda</Link>
        <span aria-hidden="true">/</span>
        <span className="text-[#171923]">{page.title}</span>
      </nav>

      <RichTextRenderer content={page.content} />

      {slug === 'contact' && (
        <form onSubmit={handleContactSubmit} className="mt-10 border border-[#E5E7EB] bg-[#F5F6FA] p-7 space-y-4">
          <h2 className="font-display text-lg font-semibold text-[#171923]">Kirim Pertanyaan</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="ct-name" className="block text-xs font-medium text-[#171923] mb-1">Nama</label>
              <input
                id="ct-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#E5E7EB] bg-white"
              />
            </div>
            <div>
              <label htmlFor="ct-email" className="block text-xs font-medium text-[#171923] mb-1">Email</label>
              <input
                id="ct-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#E5E7EB] bg-white"
              />
            </div>
          </div>
          <div>
            <label htmlFor="ct-subject" className="block text-xs font-medium text-[#171923] mb-1">Subjek</label>
            <input
              id="ct-subject"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-[#E5E7EB] bg-white"
            />
          </div>
          <div>
            <label htmlFor="ct-msg" className="block text-xs font-medium text-[#171923] mb-1">Pesan</label>
            <textarea
              id="ct-msg"
              rows={5}
              required
              minLength={10}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-[#E5E7EB] bg-white"
            />
          </div>
          <button
            type="submit"
            disabled={sending}
            className="px-6 py-2.5 text-sm font-medium bg-[#171923] text-white hover:bg-[#2a2d3d] disabled:opacity-60"
          >
            {sending ? 'Mengirim...' : 'Kirim Pesan'}
          </button>
        </form>
      )}
    </div>
  );
}
