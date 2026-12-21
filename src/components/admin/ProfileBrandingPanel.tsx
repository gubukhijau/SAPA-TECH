import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  CheckCircle2,
  Globe,
  Image as ImageIcon,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  UserCircle2,
} from 'lucide-react';
import { updateProfile } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { db, storage } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { useSiteBrand } from '../../context/SiteBrandContext';
import { useToast } from '../../context/ToastContext';
import { isSafeUrl } from '../../lib/utils';
import { BrandMark } from '../BrandMark';
import type { SiteSettings } from '../../types/models';

type UploadKind = 'avatar' | 'logo' | 'favicon';

const EXT_BY_MIME: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
  'image/x-icon': 'ico',
  'image/vnd.microsoft.icon': 'ico',
};

function getInitials(name?: string, email?: string): string {
  const source = (name || email || 'ST').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

function getSafeExtension(file: File): string {
  const mapped = EXT_BY_MIME[file.type];
  if (mapped) return mapped;
  const fromName = file.name.split('.').pop()?.toLowerCase() || 'png';
  return /^[a-z0-9]{2,5}$/.test(fromName) ? fromName : 'png';
}

function normalizeUrlField(raw: string): string {
  return raw.trim();
}

export function ProfileBrandingPanel({
  site,
  onSiteUpdated,
}: {
  site: SiteSettings | null;
  onSiteUpdated?: (next: SiteSettings) => void;
}) {
  const { user, profile, role, isAdmin, refreshProfile } = useAuth();
  const { updateBrand } = useSiteBrand();
  const { showToast } = useToast();

  // --- Profil Akun State ---
  const [displayName, setDisplayName] = useState(profile?.displayName || user?.displayName || '');
  const [photoURL, setPhotoURL] = useState(profile?.photoURL || user?.photoURL || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [syncAuthorCard, setSyncAuthorCard] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  // --- Branding Website State ---
  const [siteName, setSiteName] = useState(site?.siteName || 'SAPA TECH');
  const [tagline, setTagline] = useState(
    site?.tagline || 'Jelajahi Kreativitas. Kuasai Skill Digital.',
  );
  const [domain, setDomain] = useState(site?.domain || 'https://sapatech.cloud');
  const [logoUrl, setLogoUrl] = useState(site?.logoUrl || '');
  const [faviconUrl, setFaviconUrl] = useState(site?.faviconUrl || '');
  const [footerDescription, setFooterDescription] = useState(site?.footerDescription || '');
  const [contactEmail, setContactEmail] = useState(site?.contactEmail || '');
  const [whatsappNumber, setWhatsappNumber] = useState(site?.whatsappNumber || '');
  const [location, setLocation] = useState(site?.location || '');
  const [instagramUrl, setInstagramUrl] = useState(site?.instagramUrl || '');
  const [youtubeUrl, setYoutubeUrl] = useState(site?.youtubeUrl || '');
  const [savingBrand, setSavingBrand] = useState(false);
  const [faviconPreviewFailed, setFaviconPreviewFailed] = useState(false);

  const [uploadingKind, setUploadingKind] = useState<UploadKind | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const faviconInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDisplayName(profile?.displayName || user?.displayName || '');
    setPhotoURL(profile?.photoURL || user?.photoURL || '');
    setPhone(profile?.phone || '');
    setBio(profile?.bio || '');
  }, [profile, user]);

  useEffect(() => {
    setAvatarFailed(false);
  }, [photoURL]);

  useEffect(() => {
    setFaviconPreviewFailed(false);
  }, [faviconUrl]);

  useEffect(() => {
    if (!site) return;
    setSiteName(site.siteName || 'SAPA TECH');
    setTagline(site.tagline || 'Jelajahi Kreativitas. Kuasai Skill Digital.');
    setDomain(site.domain || 'https://sapatech.cloud');
    setLogoUrl(site.logoUrl || '');
    setFaviconUrl(site.faviconUrl || '');
    setFooterDescription(site.footerDescription || '');
    setContactEmail(site.contactEmail || '');
    setWhatsappNumber(site.whatsappNumber || '');
    setLocation(site.location || '');
    setInstagramUrl(site.instagramUrl || '');
    setYoutubeUrl(site.youtubeUrl || '');
  }, [site]);

  const handleImageUpload = async (kind: UploadKind, event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !user) return;

    if (!file.type.startsWith('image/')) {
      showToast('Pilih file gambar yang valid (PNG, JPG, WebP, SVG, atau ICO).', 'error');
      return;
    }
    if (file.size >= 5 * 1024 * 1024) {
      showToast('Ukuran gambar maksimal 5 MB.', 'error');
      return;
    }

    setUploadingKind(kind);
    try {
      const ext = getSafeExtension(file);
      const storageRef = ref(storage, `public/articles/brand-${kind}-${Date.now()}.${ext}`);
      await uploadBytes(storageRef, file, { contentType: file.type });
      const downloadUrl = await getDownloadURL(storageRef);

      if (kind === 'avatar') setPhotoURL(downloadUrl);
      if (kind === 'logo') setLogoUrl(downloadUrl);
      if (kind === 'favicon') setFaviconUrl(downloadUrl);

      showToast(
        kind === 'avatar'
          ? 'Foto avatar berhasil diunggah. Klik Simpan Profil Akun.'
          : kind === 'logo'
            ? 'Logo website berhasil diunggah. Klik Simpan Identitas Website.'
            : 'Favicon berhasil diunggah. Klik Simpan Identitas Website.',
        'success',
      );
    } catch (err) {
      console.error('Upload gambar gagal:', err);
      showToast(
        'Gagal mengunggah gambar ke Storage. Anda tetap bisa menempelkan URL gambar HTTPS.',
        'error',
      );
    } finally {
      setUploadingKind(null);
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const cleanName = displayName.trim().slice(0, 120);
    const cleanPhoto = normalizeUrlField(photoURL);
    const cleanPhone = phone.trim().slice(0, 40);
    const cleanBio = bio.trim().slice(0, 600);

    if (!cleanName) {
      showToast('Nama tampilan tidak boleh kosong.', 'error');
      return;
    }
    if (cleanPhoto && (cleanPhoto.length > 500 || !isSafeUrl(cleanPhoto))) {
      showToast('URL avatar harus diawali https://, http://, atau / dan maksimal 500 karakter.', 'error');
      return;
    }

    setSavingProfile(true);
    try {
      const userRef = doc(db, 'users', user.uid);
      const existingSnap = await getDoc(userRef);

      if (existingSnap.exists()) {
        await updateDoc(userRef, {
          displayName: cleanName,
          photoURL: cleanPhoto,
          phone: cleanPhone,
          bio: cleanBio,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(userRef, {
          id: user.uid,
          displayName: cleanName,
          email: user.email || '',
          photoURL: cleanPhoto,
          phone: cleanPhone,
          bio: cleanBio,
          role: isAdmin ? 'super_admin' : role || 'customer',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      try {
        await updateProfile(user, {
          displayName: cleanName,
          photoURL: cleanPhoto && /^https?:\/\//i.test(cleanPhoto) ? cleanPhoto : null,
        });
      } catch (authErr) {
        console.warn('Sinkronisasi Firebase Auth profile dilewati:', authErr);
      }

      if (isAdmin && syncAuthorCard) {
        try {
          const authorRef = doc(db, 'authors', 'author-sapa-editorial');
          const authorSnap = await getDoc(authorRef);
          if (authorSnap.exists()) {
            await updateDoc(authorRef, {
              name: cleanName,
              bio: cleanBio,
              avatarUrl: cleanPhoto,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(authorRef, {
              id: 'author-sapa-editorial',
              uid: user.uid,
              name: cleanName,
              roleTitle: 'Editor & Kreator Utama',
              bio: cleanBio,
              avatarUrl: cleanPhoto,
              socialUrl: instagramUrl.trim().slice(0, 300),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (authorErr) {
          console.warn('Sinkronisasi profil penulis redaksi dilewati:', authorErr);
        }
      }

      await refreshProfile();
      showToast('Profil akun berhasil disimpan dan diperbarui.', 'success');
    } catch (err) {
      console.error('Gagal menyimpan profil akun:', err);
      showToast('Gagal menyimpan profil akun. Periksa kembali isian Anda.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveBranding = async (e: FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;

    const cleanSiteName = siteName.trim().slice(0, 80) || 'SAPA TECH';
    const cleanTagline = tagline.trim().slice(0, 180) || 'Jelajahi Kreativitas. Kuasai Skill Digital.';
    const cleanDomain = domain.trim().slice(0, 160) || 'https://sapatech.cloud';
    const cleanLogo = normalizeUrlField(logoUrl);
    const cleanFavicon = normalizeUrlField(faviconUrl);
    const cleanFooterDesc = footerDescription.trim().slice(0, 320);
    const cleanEmail = contactEmail.trim().slice(0, 200);
    const cleanWhatsapp = whatsappNumber.trim().slice(0, 40);
    const cleanLocation = location.trim().slice(0, 160);
    const cleanInstagram = normalizeUrlField(instagramUrl);
    const cleanYoutube = normalizeUrlField(youtubeUrl);

    const urlChecks: { label: string; value: string; max: number }[] = [
      { label: 'Domain resmi', value: cleanDomain, max: 160 },
      { label: 'URL logo website', value: cleanLogo, max: 500 },
      { label: 'URL favicon', value: cleanFavicon, max: 500 },
      { label: 'URL Instagram', value: cleanInstagram, max: 300 },
      { label: 'URL YouTube', value: cleanYoutube, max: 300 },
    ];

    for (const check of urlChecks) {
      if (check.value && (check.value.length > check.max || !isSafeUrl(check.value))) {
        showToast(
          `${check.label} harus berupa URL valid (https:// atau /) dan maksimal ${check.max} karakter.`,
          'error',
        );
        return;
      }
    }

    setSavingBrand(true);
    try {
      const docRef = doc(db, 'siteSettings', 'general');
      const existingSnap = await getDoc(docRef);
      const existingData = existingSnap.exists() ? (existingSnap.data() as SiteSettings) : null;

      const merged: SiteSettings = {
        ...(existingData || {}),
        id: 'general',
        siteName: cleanSiteName,
        tagline: cleanTagline,
        domain: cleanDomain,
        logoUrl: cleanLogo,
        faviconUrl: cleanFavicon,
        footerDescription: cleanFooterDesc,
        contactEmail: cleanEmail,
        whatsappNumber: cleanWhatsapp,
        location: cleanLocation,
        instagramUrl: cleanInstagram,
        youtubeUrl: cleanYoutube,
      };

      await setDoc(docRef, {
        ...merged,
        createdAt: existingData?.createdAt || site?.createdAt || serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const freshSnap = await getDoc(docRef);
      const savedNext = freshSnap.exists() ? (freshSnap.data() as SiteSettings) : merged;

      updateBrand(savedNext);
      onSiteUpdated?.(savedNext);
      showToast('Identitas website, logo, dan favicon berhasil diterapkan.', 'success');
    } catch (err) {
      console.error('Gagal menyimpan identitas website:', err);
      showToast('Gagal menyimpan identitas website. Pastikan aturan Firestore sudah diperbarui.', 'error');
    } finally {
      setSavingBrand(false);
    }
  };

  const validAvatar = Boolean(photoURL.trim() && isSafeUrl(photoURL.trim()) && !avatarFailed);
  const validFavicon = Boolean(
    faviconUrl.trim() && isSafeUrl(faviconUrl.trim()) && !faviconPreviewFailed,
  );
  const roleLabel = role === 'super_admin' ? 'Super Admin' : role === 'author' ? 'Penulis' : 'Anggota';

  return (
    <div className="space-y-8 max-w-4xl">
      {/* SECTION 1: PROFIL AKUN */}
      <form onSubmit={handleSaveProfile} className="nb-panel bg-[#FFFDF8] p-6 sm:p-7 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b-2 border-dashed border-[#14141A]/25">
          <div className="flex items-start gap-3">
            <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#F7CE38] border-2 border-[#14141A] shadow-[2px_2px_0_#14141A] shrink-0">
              <UserCircle2 className="w-5 h-5 text-[#14141A]" />
            </span>
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#14141A]">
                Profil Akun Saya
              </h2>
              <p className="text-xs font-medium text-[#52525B] mt-0.5">
                Perbarui nama tampilan, foto avatar, nomor kontak, dan bio singkat Anda.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold bg-[#C7B9EE] border-2 border-[#14141A] rounded-lg">
              {roleLabel}
            </span>
            {user?.emailVerified && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold bg-[#A6EE9D] border-2 border-[#14141A] rounded-lg">
                <ShieldCheck className="w-3.5 h-3.5" />
                Terverifikasi
              </span>
            )}
          </div>
        </div>

        {/* Avatar Preview + Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-5 p-4 bg-[#F5F0E6] border-2 border-[#14141A] rounded-2xl">
          <div className="w-20 h-20 rounded-2xl border-2 border-[#14141A] shadow-[3px_3px_0_#14141A] bg-[#F7CE38] overflow-hidden flex items-center justify-center shrink-0">
            {validAvatar ? (
              <img
                src={photoURL.trim()}
                alt={displayName || 'Avatar Admin'}
                onError={() => setAvatarFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="font-display text-2xl font-extrabold text-[#14141A]">
                {getInitials(displayName, user?.email || undefined)}
              </span>
            )}
          </div>

          <div className="flex-1 min-w-0 space-y-2">
            <div>
              <p className="text-sm font-extrabold text-[#14141A] truncate">
                {displayName.trim() || 'Nama Anda'}
              </p>
              <p className="text-xs font-mono text-[#52525B] truncate">{user?.email}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {isAdmin && (
                <>
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleImageUpload('avatar', e)}
                  />
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    disabled={uploadingKind === 'avatar'}
                    className="nb-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-[#FFFDF8] text-[#14141A] disabled:opacity-60"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {uploadingKind === 'avatar' ? 'Mengunggah...' : 'Upload Foto'}
                  </button>
                </>
              )}
              {photoURL.trim() && (
                <button
                  type="button"
                  onClick={() => setPhotoURL('')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-[#F46024] bg-[#FFFDF8] border-2 border-[#14141A] rounded-lg hover:bg-[#FDECE5]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus Foto
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-extrabold mb-1 text-[#14141A]">Nama Tampilan</label>
            <input
              required
              maxLength={120}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Contoh: Redaksi SAPA TECH"
              className="w-full px-3 py-2 text-sm font-medium border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]"
            />
          </div>
          <div>
            <label className="block text-xs font-extrabold mb-1 text-[#14141A]">
              Nomor Telepon / WhatsApp
            </label>
            <input
              maxLength={40}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Contoh: +62 812-3456-7890"
              className="w-full px-3 py-2 text-sm font-mono border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-extrabold mb-1 text-[#14141A]">
              URL Foto Avatar (HTTPS)
            </label>
            <input
              maxLength={500}
              value={photoURL}
              onChange={(e) => setPhotoURL(e.target.value)}
              placeholder="https://contoh.com/avatar.png"
              className="w-full px-3 py-2 text-sm font-mono border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-extrabold mb-1 text-[#14141A]">
              Email Akun (Read-only)
            </label>
            <input
              readOnly
              value={user?.email || ''}
              className="w-full px-3 py-2 text-sm font-mono border-2 border-[#14141A]/40 rounded-lg bg-[#E9E4D8] text-[#52525B]"
            />
          </div>
          <div className="sm:col-span-2">
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-extrabold text-[#14141A]">Bio Singkat</label>
              <span className="text-[11px] font-mono text-[#52525B]">{bio.length}/600</span>
            </div>
            <textarea
              rows={3}
              maxLength={600}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Ceritakan singkat peran, keahlian desain, atau profil editorial Anda."
              className="w-full px-3 py-2 text-sm border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]"
            />
          </div>
        </div>

        {isAdmin && (
          <label className="flex items-center gap-2 text-xs font-bold text-[#14141A] cursor-pointer">
            <input
              type="checkbox"
              checked={syncAuthorCard}
              onChange={(e) => setSyncAuthorCard(e.target.checked)}
              className="accent-[#14141A]"
            />
            Sinkronkan nama, bio, dan avatar ke profil penulis redaksi
          </label>
        )}

        <button
          type="submit"
          disabled={savingProfile}
          className="nb-btn inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold bg-[#27B0DF] text-[#14141A] disabled:opacity-60"
        >
          <Save className="w-4 h-4" />
          {savingProfile ? 'Menyimpan Profil...' : 'Simpan Profil Akun'}
        </button>
      </form>

      {/* SECTION 2: IDENTITAS & BRANDING WEBSITE (SUPER ADMIN ONLY) */}
      {isAdmin && (
        <form onSubmit={handleSaveBranding} className="nb-panel bg-[#FFFDF8] p-6 sm:p-7 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b-2 border-dashed border-[#14141A]/25">
            <div className="flex items-start gap-3">
              <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#A6EE9D] border-2 border-[#14141A] shadow-[2px_2px_0_#14141A] shrink-0">
                <Globe className="w-5 h-5 text-[#14141A]" />
              </span>
              <div>
                <h2 className="font-display text-lg font-extrabold text-[#14141A]">
                  Identitas &amp; Branding Website
                </h2>
                <p className="text-xs font-medium text-[#52525B] mt-0.5">
                  Logo, nama situs, tagline, favicon, dan kontak langsung diterapkan ke seluruh website tanpa perlu muat ulang halaman.
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold bg-[#F7CE38] border-2 border-[#14141A] rounded-lg">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Pratinjau Langsung
            </span>
          </div>

          {/* Live Preview Card */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 p-4 bg-[#C7B9EE] border-2 border-[#14141A] rounded-2xl">
            <div className="md:col-span-7 bg-[#FFFDF8] border-2 border-[#14141A] rounded-xl p-4 shadow-[3px_3px_0_#14141A] space-y-2">
              <p className="text-[10px] font-mono font-bold uppercase text-[#52525B]">
                Pratinjau Header
              </p>
              <div className="flex items-center justify-between gap-3 pt-1">
                <BrandMark logoUrlOverride={logoUrl} siteNameOverride={siteName} />
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-[#F7CE38] border border-[#14141A]">
                  Menu
                </span>
              </div>
              <p className="text-xs font-medium text-[#52525B] truncate">
                {tagline.trim() || 'Tagline website'}
              </p>
            </div>

            <div className="md:col-span-5 bg-[#FFFDF8] border-2 border-[#14141A] rounded-xl p-4 shadow-[3px_3px_0_#14141A] space-y-2">
              <p className="text-[10px] font-mono font-bold uppercase text-[#52525B]">
                Pratinjau Tab &amp; Favicon
              </p>
              <div className="flex items-center gap-2 px-3 py-2 bg-[#F5F0E6] border-2 border-[#14141A] rounded-lg">
                {validFavicon ? (
                  <img
                    src={faviconUrl.trim()}
                    alt="Pratinjau favicon"
                    onError={() => setFaviconPreviewFailed(true)}
                    className="w-4 h-4 object-contain shrink-0 rounded-sm"
                  />
                ) : (
                  <ImageIcon className="w-4 h-4 text-[#4356D6] shrink-0" />
                )}
                <span className="text-xs font-bold text-[#14141A] truncate">
                  {siteName.trim() || 'SAPA TECH'}
                </span>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-mono text-[#52525B]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-flex w-6 h-6 items-center justify-center rounded-md border border-[#14141A] bg-white">
                    {validFavicon ? (
                      <img src={faviconUrl.trim()} alt="" className="w-4 h-4 object-contain" />
                    ) : (
                      <span className="w-3 h-3 rounded-sm bg-[#F7CE38] border border-[#14141A]" />
                    )}
                  </span>
                  16px
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-flex w-9 h-9 items-center justify-center rounded-lg border border-[#14141A] bg-white">
                    {validFavicon ? (
                      <img src={faviconUrl.trim()} alt="" className="w-7 h-7 object-contain" />
                    ) : (
                      <span className="w-6 h-6 rounded-md bg-[#F7CE38] border border-[#14141A]" />
                    )}
                  </span>
                  32px
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-extrabold mb-1 text-[#14141A]">Nama Website</label>
              <input
                required
                maxLength={80}
                value={siteName}
                onChange={(e) => setSiteName(e.target.value)}
                placeholder="SAPA TECH"
                className="w-full px-3 py-2 text-sm font-bold border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold mb-1 text-[#14141A]">Domain Resmi</label>
              <input
                required
                maxLength={160}
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                placeholder="https://sapatech.cloud"
                className="w-full px-3 py-2 text-sm font-mono border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-extrabold mb-1 text-[#14141A]">Tagline</label>
              <input
                required
                maxLength={180}
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="Jelajahi Kreativitas. Kuasai Skill Digital."
                className="w-full px-3 py-2 text-sm border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]"
              />
            </div>

            {/* Logo Website */}
            <div className="sm:col-span-2 p-4 bg-[#F5F0E6] border-2 border-[#14141A] rounded-xl space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-extrabold text-[#14141A]">URL Logo Website</label>
                <div className="flex items-center gap-2">
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleImageUpload('logo', e)}
                  />
                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    disabled={uploadingKind === 'logo'}
                    className="nb-btn inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold bg-[#FFFDF8] text-[#14141A] disabled:opacity-60"
                  >
                    <Upload className="w-3 h-3" />
                    {uploadingKind === 'logo' ? 'Mengunggah...' : 'Upload Logo'}
                  </button>
                  {logoUrl && (
                    <button
                      type="button"
                      onClick={() => setLogoUrl('')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold bg-[#FFFDF8] text-[#F46024] border-2 border-[#14141A] rounded-lg"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Reset
                    </button>
                  )}
                </div>
              </div>
              <input
                maxLength={500}
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                placeholder="Kosongkan untuk memakai logo bawaan, atau tempel https://.../logo.png"
                className="w-full px-3 py-2 text-xs font-mono border-2 border-[#14141A] rounded-lg bg-[#FFFDF8]"
              />
            </div>

            {/* Favicon */}
            <div className="sm:col-span-2 p-4 bg-[#F5F0E6] border-2 border-[#14141A] rounded-xl space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-extrabold text-[#14141A]">URL Favicon (Ikon Tab Browser)</label>
                <div className="flex items-center gap-2">
                  <input
                    ref={faviconInputRef}
                    type="file"
                    accept="image/*,.ico"
                    className="hidden"
                    onChange={(e) => void handleImageUpload('favicon', e)}
                  />
                  <button
                    type="button"
                    onClick={() => faviconInputRef.current?.click()}
                    disabled={uploadingKind === 'favicon'}
                    className="nb-btn inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold bg-[#FFFDF8] text-[#14141A] disabled:opacity-60"
                  >
                    <Upload className="w-3 h-3" />
                    {uploadingKind === 'favicon' ? 'Mengunggah...' : 'Upload Favicon'}
                  </button>
                  {faviconUrl && (
                    <button
                      type="button"
                      onClick={() => setFaviconUrl('')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold bg-[#FFFDF8] text-[#F46024] border-2 border-[#14141A] rounded-lg"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Reset
                    </button>
                  )}
                </div>
              </div>
              <input
                maxLength={500}
                value={faviconUrl}
                onChange={(e) => setFaviconUrl(e.target.value)}
                placeholder="Disarankan PNG/SVG/ICO persegi 512×512 atau 64×64 (https://.../favicon.png)"
                className="w-full px-3 py-2 text-xs font-mono border-2 border-[#14141A] rounded-lg bg-[#FFFDF8]"
              />
            </div>

            <div className="sm:col-span-2">
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-extrabold text-[#14141A]">
                  Deskripsi Singkat / Footer
                </label>
                <span className="text-[11px] font-mono text-[#52525B]">
                  {footerDescription.length}/320
                </span>
              </div>
              <textarea
                rows={2}
                maxLength={320}
                value={footerDescription}
                onChange={(e) => setFooterDescription(e.target.value)}
                placeholder="Edukasi desain grafis praktis, panduan Photoshop, inspirasi, dan template digital."
                className="w-full px-3 py-2 text-sm border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold mb-1 text-[#14141A]">
                Email Kontak Resmi
              </label>
              <input
                type="email"
                maxLength={200}
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="halo@sapatech.cloud"
                className="w-full px-3 py-2 text-sm font-mono border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold mb-1 text-[#14141A]">
                Nomor WhatsApp Resmi
              </label>
              <input
                maxLength={40}
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                placeholder="+62 812-3456-7890"
                className="w-full px-3 py-2 text-sm font-mono border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold mb-1 text-[#14141A]">
                Lokasi / Kota
              </label>
              <input
                maxLength={160}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Contoh: Jakarta, Indonesia"
                className="w-full px-3 py-2 text-sm border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold mb-1 text-[#14141A]">
                URL Instagram
              </label>
              <input
                maxLength={300}
                value={instagramUrl}
                onChange={(e) => setInstagramUrl(e.target.value)}
                placeholder="https://instagram.com/sapatech"
                className="w-full px-3 py-2 text-sm font-mono border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-extrabold mb-1 text-[#14141A]">
                URL YouTube
              </label>
              <input
                maxLength={300}
                value={youtubeUrl}
                onChange={(e) => setYoutubeUrl(e.target.value)}
                placeholder="https://youtube.com/@sapatech"
                className="w-full px-3 py-2 text-sm font-mono border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingBrand}
            className="nb-btn inline-flex items-center gap-2 px-6 py-3 text-xs font-bold bg-[#F7CE38] text-[#14141A] disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            {savingBrand ? 'Menyimpan Identitas...' : 'Simpan Identitas Website'}
          </button>
        </form>
      )}
    </div>
  );
}
