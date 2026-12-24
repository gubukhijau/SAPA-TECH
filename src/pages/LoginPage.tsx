import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Bookmark, Download, Lock, PenSquare } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { updatePageMeta } from '../lib/utils';
import { BrandMark } from '../components/BrandMark';
import {
  BurstLime,
  CloverGreen,
  ExclamationSticker,
  FlowerOrange,
  RingSticker,
  SparkleYellow,
  SquiggleYellow,
} from '../components/NeoDecorations';

export function LoginPage() {
  const { user, isAdmin, isAuthor, signInWithGoogle, signInWithEmail, signUpWithEmail } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    updatePageMeta({
      title: 'Masuk | SAPA TECH',
      description: 'Masuk ke SAPA TECH untuk mengelola pesanan, mengunduh template yang dibeli, menyimpan favorit, atau mengakses studio editorial.',
      robots: 'noindex, nofollow',
    });
  }, []);

  useEffect(() => {
    if (user) {
      navigate(isAdmin || isAuthor ? '/admin' : '/account', { replace: true });
    }
  }, [user, isAdmin, isAuthor, navigate]);

  const handleGoogle = async () => {
    setBusy(true);
    setErrorMsg('');
    try {
      await signInWithGoogle();
      showToast('Berhasil masuk.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk dengan Google.';
      setErrorMsg(msg);
      showToast('Tidak dapat masuk dengan Google.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleEmailAuth = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg('');
    try {
      if (mode === 'signin') {
        await signInWithEmail(email, password);
        showToast('Berhasil masuk.', 'success');
      } else {
        await signUpWithEmail(name, email, password);
        showToast('Akun berhasil dibuat. Periksa email Anda jika verifikasi diperlukan.', 'success');
      }
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      if (raw.includes('operation-not-allowed')) {
        setErrorMsg(
          'Autentikasi Email/Password belum diaktifkan di Firebase Console Anda. Aktifkan di menu Authentication > Sign-in method, atau gunakan Masuk dengan Google di atas.',
        );
      } else if (raw.includes('invalid-credential') || raw.includes('wrong-password')) {
        setErrorMsg('Email atau kata sandi tidak valid.');
      } else {
        setErrorMsg(raw || 'Autentikasi gagal. Periksa kembali kredensial Anda.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative min-h-[calc(100vh-140px)] bg-[#F5F0E6] text-[#14141A] overflow-x-clip px-4 sm:px-6 lg:px-8 py-10 sm:py-14 lg:py-16">
      {/* Elemen dekoratif latar belakang */}
      <RingSticker
        color="#9B7EDE"
        className="hidden lg:block absolute top-10 left-8 w-12 h-12 -rotate-12 pointer-events-none"
      />
      <CloverGreen className="hidden lg:block absolute bottom-10 right-10 w-16 h-16 rotate-12 pointer-events-none opacity-90" />

      <div className="max-w-[1080px] mx-auto relative z-10">
        <div className="mb-6">
          <Link
            to="/"
            className="nb-btn inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold bg-[#FFFDF8] text-[#14141A]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Kembali ke Beranda
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* Panel Editorial Kiri (Biru Elektrik + Stiker Playful) */}
          <section className="lg:col-span-6 nb-panel bg-[#4356D6] text-white p-6 sm:p-8 lg:p-10 relative flex flex-col justify-between overflow-hidden">
            <SparkleYellow className="absolute top-6 right-16 w-8 h-8 sm:w-10 sm:h-10 pointer-events-none" />
            <FlowerOrange className="hidden sm:block absolute -bottom-5 -right-5 w-24 h-24 rotate-12 pointer-events-none" />

            <div className="relative z-10">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-7">
                <BrandMark inverse />
                <BurstLime
                  labelTop="AKSES"
                  labelBottom="KREATOR"
                  className="w-28 h-20 -rotate-3 shrink-0"
                />
              </div>

              <div className="flex items-start gap-2">
                <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight leading-[1.05] text-white">
                  Masuk, Belajar,
                  <br />
                  &amp; Berkarya.
                </h1>
                <ExclamationSticker className="w-8 h-12 sm:w-9 sm:h-14 shrink-0 rotate-6 -mt-1" />
              </div>

              <p className="mt-4 text-sm sm:text-[15px] leading-relaxed text-white/90 font-medium max-w-md">
                Satu akun SAPA TECH untuk menyimpan artikel favorit, melacak pesanan template digital, mengunduh aset, hingga mengelola ruang kerja editorial.
              </p>

              <div className="mt-7 space-y-3">
                {[
                  {
                    icon: Bookmark,
                    color: 'bg-[#F7CE38]',
                    title: 'Simpan Tutorial Favorit',
                    desc: 'Tandai panduan Photoshop & desain untuk dibaca kapan saja.',
                  },
                  {
                    icon: Download,
                    color: 'bg-[#A6EE9D]',
                    title: 'Akses Unduhan & Pesanan',
                    desc: 'Pantau status verifikasi pembayaran dan unduh template resmi.',
                  },
                  {
                    icon: PenSquare,
                    color: 'bg-[#C7B9EE]',
                    title: 'Ruang Kerja Editorial',
                    desc: 'Penulis dan Super Admin langsung masuk ke dasbor CMS.',
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="flex items-start gap-3 bg-[#FFFDF8] text-[#14141A] border-2 border-[#14141A] rounded-xl p-3.5 shadow-[3px_3px_0_#14141A]"
                    >
                      <span
                        className={`w-9 h-9 rounded-lg border-2 border-[#14141A] flex items-center justify-center shrink-0 ${item.color}`}
                      >
                        <Icon className="w-4 h-4 text-[#14141A]" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-display text-sm font-extrabold leading-tight">
                          {item.title}
                        </p>
                        <p className="text-xs text-[#52525B] font-medium mt-0.5 leading-snug">
                          {item.desc}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="relative z-10 mt-8 pt-4 border-t-2 border-dashed border-white/35 flex items-center justify-between gap-3">
              <p className="font-mono text-[11px] font-semibold text-white/85">
                sapatech.cloud
              </p>
              <SquiggleYellow className="w-16 h-9 shrink-0" />
            </div>
          </section>

          {/* Panel Formulir Login / Daftar (Paper White Neo-Brutalism) */}
          <section className="lg:col-span-6 nb-panel bg-[#FFFDF8] p-6 sm:p-8 lg:p-10 flex flex-col justify-center relative">
            <div className="flex items-start justify-between gap-3 mb-6">
              <div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-extrabold bg-[#C7B9EE] text-[#14141A] border-2 border-[#14141A] rounded-md">
                  <Lock className="w-3 h-3" />
                  {mode === 'signin' ? 'Autentikasi Akun' : 'Registrasi Baru'}
                </span>
                <h2 className="mt-3 font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#14141A]">
                  {mode === 'signin' ? 'Masuk ke SAPA TECH' : 'Buat Akun Baru'}
                </h2>
                <p className="mt-1.5 text-sm text-[#52525B] font-medium">
                  {mode === 'signin'
                    ? 'Pilih masuk cepat dengan Google atau gunakan email terdaftar Anda.'
                    : 'Daftar sekarang untuk menikmati fitur simpan & unduh produk digital.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleGoogle}
              disabled={busy}
              className="nb-btn w-full py-3 px-4 bg-[#F7CE38] hover:bg-[#ffe066] text-[#14141A] text-sm font-extrabold flex items-center justify-center gap-2.5 disabled:opacity-60"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
                <path
                  fill="#14141A"
                  d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
                />
              </svg>
              Lanjutkan dengan Google
            </button>

            <div className="my-6 flex items-center gap-3">
              <span className="flex-1 border-t-2 border-dashed border-[#14141A]/30" />
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#52525B]">
                atau dengan email
              </span>
              <span className="flex-1 border-t-2 border-dashed border-[#14141A]/30" />
            </div>

            <div className="mb-5 grid grid-cols-2 gap-2 p-1.5 bg-[#F5F0E6] border-2 border-[#14141A] rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setErrorMsg('');
                }}
                className={`py-2 text-xs sm:text-sm font-extrabold rounded-lg border-2 transition-all ${
                  mode === 'signin'
                    ? 'bg-[#A6EE9D] text-[#14141A] border-[#14141A] shadow-[2px_2px_0_#14141A]'
                    : 'bg-transparent text-[#52525B] border-transparent hover:text-[#14141A]'
                }`}
              >
                Masuk
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setErrorMsg('');
                }}
                className={`py-2 text-xs sm:text-sm font-extrabold rounded-lg border-2 transition-all ${
                  mode === 'signup'
                    ? 'bg-[#A6EE9D] text-[#14141A] border-[#14141A] shadow-[2px_2px_0_#14141A]'
                    : 'bg-transparent text-[#52525B] border-transparent hover:text-[#14141A]'
                }`}
              >
                Daftar Akun
              </button>
            </div>

            {errorMsg && (
              <div className="mb-5 border-2 border-[#14141A] rounded-xl bg-[#FFE4D9] px-4 py-3 text-xs font-bold text-[#14141A] shadow-[3px_3px_0_#14141A] leading-relaxed">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleEmailAuth} className="space-y-4">
              {mode === 'signup' && (
                <div>
                  <label htmlFor="auth-name" className="block text-xs font-extrabold text-[#14141A] mb-1.5">
                    Nama Lengkap
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: Nadia Pratama"
                    className="w-full px-3.5 py-2.5 text-sm font-medium bg-[#F5F0E6] border-2 border-[#14141A] rounded-xl focus:outline-none focus:bg-white focus:shadow-[3px_3px_0_#4356D6] transition-shadow"
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-xs font-extrabold text-[#14141A] mb-1.5">
                  Alamat Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="w-full px-3.5 py-2.5 text-sm font-medium bg-[#F5F0E6] border-2 border-[#14141A] rounded-xl focus:outline-none focus:bg-white focus:shadow-[3px_3px_0_#4356D6] transition-shadow"
                />
              </div>

              <div>
                <label htmlFor="auth-password" className="block text-xs font-extrabold text-[#14141A] mb-1.5">
                  Kata Sandi
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full px-3.5 py-2.5 text-sm font-medium bg-[#F5F0E6] border-2 border-[#14141A] rounded-xl focus:outline-none focus:bg-white focus:shadow-[3px_3px_0_#4356D6] transition-shadow"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="nb-btn w-full py-3 px-4 bg-[#27B0DF] hover:bg-[#4ec5ee] text-[#14141A] text-sm font-extrabold disabled:opacity-60 mt-2"
              >
                {busy ? 'Mohon tunggu...' : mode === 'signin' ? 'Masuk dengan Email' : 'Daftar Akun Baru'}
              </button>
            </form>

            <p className="mt-6 text-[11px] font-medium text-[#52525B] text-center leading-relaxed">
              Dengan melanjutkan, Anda menyetujui{' '}
              <Link to="/terms" className="font-bold text-[#14141A] underline hover:text-[#4356D6]">
                Syarat &amp; Ketentuan
              </Link>{' '}
              serta{' '}
              <Link to="/privacy-policy" className="font-bold text-[#14141A] underline hover:text-[#4356D6]">
                Kebijakan Privasi
              </Link>{' '}
              SAPA TECH.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
