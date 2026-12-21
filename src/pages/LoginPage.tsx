import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { updatePageMeta } from '../lib/utils';
import { BrandMark } from '../components/BrandMark';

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
    <div className="min-h-[75vh] bg-[#F5F6FA] flex items-center justify-center px-5 py-16">
      <div className="max-w-md w-full bg-white border border-[#E5E7EB] p-8 lg:p-10">
        <div className="mb-8">
          <BrandMark />
          <h1 className="mt-6 font-display text-2xl font-bold tracking-tight text-[#171923]">
            {mode === 'signin' ? 'Masuk ke SAPA TECH' : 'Buat akun baru'}
          </h1>
          <p className="mt-1.5 text-sm text-[#71717A]">
            Akses template yang sudah dibeli, favorit, dan ruang kerja editorial Anda.
          </p>
        </div>

        <button
          type="button"
          onClick={handleGoogle}
          disabled={busy}
          className="w-full py-3 px-4 border border-[#171923] bg-[#171923] text-white text-sm font-medium hover:bg-[#2a2d3d] transition-colors disabled:opacity-60"
        >
          Lanjutkan dengan Google
        </button>

        <div className="my-6 flex items-center gap-3 text-xs text-[#71717A]">
          <span className="flex-1 h-px bg-[#E5E7EB]" />
          <span>atau dengan email</span>
          <span className="flex-1 h-px bg-[#E5E7EB]" />
        </div>

        <div className="mb-5 flex border border-[#E5E7EB] bg-[#F5F6FA] p-1">
          <button
            type="button"
            onClick={() => setMode('signin')}
            className={`flex-1 py-1.5 text-xs font-medium transition-colors ${
              mode === 'signin' ? 'bg-white text-[#171923]' : 'text-[#71717A]'
            }`}
          >
            Masuk
          </button>
          <button
            type="button"
            onClick={() => setMode('signup')}
            className={`flex-1 py-1.5 text-xs font-medium transition-colors ${
              mode === 'signup' ? 'bg-white text-[#171923]' : 'text-[#71717A]'
            }`}
          >
            Daftar Akun
          </button>
        </div>

        {errorMsg && (
          <div className="mb-4 border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-900 leading-relaxed">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleEmailAuth} className="space-y-4">
          {mode === 'signup' && (
            <div>
              <label htmlFor="auth-name" className="block text-xs font-medium text-[#171923] mb-1.5">
                Nama lengkap
              </label>
              <input
                id="auth-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#E5E7EB] focus:outline-none focus:border-[#6366F1]"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-medium text-[#171923] mb-1.5">
              Alamat email
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-[#E5E7EB] focus:outline-none focus:border-[#6366F1]"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-xs font-medium text-[#171923] mb-1.5">
              Kata sandi
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-[#E5E7EB] focus:outline-none focus:border-[#6366F1]"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 px-4 bg-[#6366F1] text-white text-sm font-medium hover:bg-[#4F46E5] transition-colors disabled:opacity-60"
          >
            {busy ? 'Mohon tunggu...' : mode === 'signin' ? 'Masuk dengan Email' : 'Daftar Akun'}
          </button>
        </form>
      </div>
    </div>
  );
}
