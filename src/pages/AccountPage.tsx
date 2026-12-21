import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Download, LogOut, Trash2 } from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDate, formatIDR, makeId, updatePageMeta } from '../lib/utils';
import type { DownloadRecord, FavoriteItem, Order } from '../types/models';

export function AccountPage() {
  const { user, profile, role, isAdmin, authReady, logout, refreshProfile } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [orders, setOrders] = useState<Order[]>([]);
  const [downloads, setDownloads] = useState<DownloadRecord[]>([]);
  const [favorites, setFavorites] = useState<FavoriteItem[]>([]);
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    updatePageMeta({
      title: 'Akun Saya | SAPA TECH',
      description: 'Kelola pesanan SAPA TECH, unduhan resmi, dan favorit yang tersimpan.',
    });
  }, []);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName || '');
      setPhone(profile.phone || '');
    }
  }, [profile]);

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      navigate('/login', { replace: true });
      return;
    }

    async function load() {
      if (!user) return;
      setLoading(true);
      try {
        const [ordSnap, dlSnap, favSnap] = await Promise.all([
          getDocs(query(collection(db, 'orders'), where('userId', '==', user.uid), limit(50))),
          getDocs(query(collection(db, 'downloads'), where('userId', '==', user.uid), limit(50))),
          getDocs(query(collection(db, 'favorites'), where('userId', '==', user.uid), limit(50))),
        ]);
        setOrders(ordSnap.docs.map((d) => d.data() as Order));
        setDownloads(dlSnap.docs.map((d) => d.data() as DownloadRecord));
        setFavorites(favSnap.docs.map((d) => d.data() as FavoriteItem));
      } catch (err) {
        console.error('Account data error:', err);
      } finally {
        setLoading(false);
      }
    }

    void load();
  }, [user, authReady, navigate]);

  const handleSaveProfile = async () => {
    if (!user || !user.emailVerified) {
      showToast('Harap verifikasi email Anda untuk memperbarui profil.', 'error');
      return;
    }
    setSaving(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        displayName: displayName.trim().slice(0, 120),
        phone: phone.trim().slice(0, 40),
        updatedAt: serverTimestamp(),
      });
      await refreshProfile();
      showToast('Profil berhasil diperbarui.', 'success');
    } catch {
      showToast('Gagal memperbarui profil.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAuthorizedDownload = async (order: Order) => {
    if (!user || order.status !== 'paid') return;
    try {
      const dlId = makeId('dl');
      await setDoc(doc(db, 'downloads', dlId), {
        id: dlId,
        userId: user.uid,
        productId: order.productId,
        productName: order.productName,
        orderId: order.id,
        isFree: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const res = await fetch('/api/downloads/authorize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: order.productId,
          productName: order.productName,
          isFree: false,
          orderId: order.id,
        }),
      });
      const data = await res.json();
      showToast(data.message || 'Pembelian terverifikasi dan unduhan dicatat.', 'info');
    } catch {
      showToast('Gagal memverifikasi unduhan saat ini.', 'error');
    }
  };

  const handleRemoveFavorite = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'favorites', id));
      setFavorites((prev) => prev.filter((f) => f.id !== id));
      showToast('Dihapus dari favorit.', 'success');
    } catch {
      showToast('Gagal menghapus favorit.', 'error');
    }
  };

  if (!user) return null;

  return (
    <div className="max-w-[1160px] mx-auto px-5 lg:px-8 py-12 lg:py-16 space-y-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E5E7EB]">
        <div>
          <p className="text-xs text-[#6366F1] font-medium">
            Akun {role === 'super_admin' ? 'Super Admin' : role === 'author' ? 'Penulis' : 'Pelanggan'}
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-[#171923]">
            {profile?.displayName || user.email}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          {isAdmin && (
            <Link to="/admin" className="px-4 py-2 text-xs font-medium bg-[#6366F1] text-white">
              Dasbor Admin
            </Link>
          )}
          <button
            type="button"
            onClick={() => logout().then(() => navigate('/'))}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-[#E5E7EB] text-[#171923] hover:bg-[#F5F6FA]"
          >
            <LogOut className="w-3.5 h-3.5" />
            Keluar
          </button>
        </div>
      </div>

      {/* Profile Settings */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-4 border border-[#E5E7EB] bg-[#F5F6FA] p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-[#171923]">Detail Profil</h2>
          <div>
            <label htmlFor="acc-name" className="block text-xs text-[#71717A] mb-1">Nama Tampilan</label>
            <input
              id="acc-name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E5E7EB] bg-white"
            />
          </div>
          <div>
            <label htmlFor="acc-phone" className="block text-xs text-[#71717A] mb-1">Telepon / WhatsApp</label>
            <input
              id="acc-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E5E7EB] bg-white"
            />
          </div>
          <p className="text-xs text-[#71717A]">{user.email}</p>
          <button
            type="button"
            onClick={handleSaveProfile}
            disabled={saving}
            className="w-full py-2.5 text-xs font-medium bg-[#171923] text-white disabled:opacity-60"
          >
            {saving ? 'Menyimpan...' : 'Simpan Profil'}
          </button>
        </div>

        {/* Orders */}
        <div className="lg:col-span-8 space-y-6">
          <h2 className="font-display text-xl font-bold text-[#171923]">Pesanan Saya</h2>
          {loading ? (
            <p className="text-sm text-[#71717A]">Memuat pesanan...</p>
          ) : orders.length === 0 ? (
            <div className="border border-[#E5E7EB] bg-[#F5F6FA] p-6 text-sm text-[#71717A]">
              Anda belum memiliki pesanan.{' '}
              <Link to="/store" className="text-[#6366F1] underline">Jelajahi Toko Digital</Link>.
            </div>
          ) : (
            <div className="overflow-x-auto border border-[#E5E7EB]">
              <table className="w-full text-sm text-left border-collapse">
                <thead className="bg-[#F5F6FA] border-b border-[#E5E7EB] text-xs text-[#71717A]">
                  <tr>
                    <th className="px-4 py-3 font-medium">Pesanan</th>
                    <th className="px-4 py-3 font-medium">Produk</th>
                    <th className="px-4 py-3 font-medium">Nominal</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {orders.map((ord) => (
                    <tr key={ord.id}>
                      <td className="px-4 py-3 font-mono text-xs">{ord.orderNumber}</td>
                      <td className="px-4 py-3 font-medium text-[#171923]">{ord.productName}</td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums">{formatIDR(ord.amount)}</td>
                      <td className="px-4 py-3 text-xs">
                        {ord.status === 'paid'
                          ? 'Lunas'
                          : ord.status === 'payment_submitted'
                            ? 'Menunggu Verifikasi'
                            : ord.status === 'awaiting_payment'
                              ? 'Menunggu Pembayaran'
                              : ord.status === 'rejected'
                                ? 'Ditolak'
                                : ord.status.replace('_', ' ')}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {ord.status === 'paid' ? (
                          <button
                            type="button"
                            onClick={() => handleAuthorizedDownload(ord)}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6366F1] hover:underline"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Unduh
                          </button>
                        ) : (
                          <span className="text-xs text-[#71717A]">Menunggu persetujuan</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Downloads History */}
          <div className="pt-4">
            <h2 className="font-display text-xl font-bold text-[#171923] mb-4">Riwayat Unduhan</h2>
            {downloads.length === 0 ? (
              <p className="text-sm text-[#71717A]">Belum ada riwayat unduhan yang tercatat.</p>
            ) : (
              <ul className="divide-y divide-[#E5E7EB] border border-[#E5E7EB]">
                {downloads.map((dl) => (
                  <li key={dl.id} className="px-4 py-3 flex items-center justify-between text-sm">
                    <span className="font-medium text-[#171923]">{dl.productName}</span>
                    <span className="text-xs text-[#71717A]">
                      {dl.isFree ? 'Gratis' : 'Dibeli'} · {formatDate(dl.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Favorites */}
          <div className="pt-4">
            <h2 className="font-display text-xl font-bold text-[#171923] mb-4">Favorit Tersimpan</h2>
            {favorites.length === 0 ? (
              <p className="text-sm text-[#71717A]">Belum ada artikel atau template yang disimpan.</p>
            ) : (
              <ul className="divide-y divide-[#E5E7EB] border border-[#E5E7EB]">
                {favorites.map((fav) => (
                  <li key={fav.id} className="px-4 py-3 flex items-center justify-between gap-4 text-sm">
                    <Link
                      to={fav.itemType === 'article' ? `/tutorials/${fav.itemSlug}` : `/store/${fav.itemSlug}`}
                      className="font-medium text-[#171923] hover:text-[#6366F1]"
                    >
                      {fav.itemTitle}
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleRemoveFavorite(fav.id)}
                      aria-label="Hapus favorit"
                      className="text-[#71717A] hover:text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
