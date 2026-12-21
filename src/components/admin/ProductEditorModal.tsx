import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { useToast } from '../../context/ToastContext';
import { makeId, slugify } from '../../lib/utils';
import type { Product, ProductCategory, ProductStatus } from '../../types/models';

interface Props {
  product: Product | null;
  categories: ProductCategory[];
  onClose: () => void;
  onSaved: () => void;
}

export function ProductEditorModal({ product, categories, onClose, onSaved }: Props) {
  const { showToast } = useToast();

  const [name, setName] = useState(product?.name || '');
  const [slug, setSlug] = useState(product?.slug || '');
  const [categoryId, setCategoryId] = useState(product?.categoryId || categories[0]?.id || 'pcat-social-media');
  const [description, setDescription] = useState(product?.description || '');
  const [features, setFeatures] = useState(product?.features || '');
  const [previewImage, setPreviewImage] = useState(product?.previewImage || '');
  const [gallery, setGallery] = useState(product?.gallery || '');
  const [fileFormat, setFileFormat] = useState(product?.fileFormat || 'PSD, AI, PDF');
  const [compatibility, setCompatibility] = useState(product?.compatibility || 'Adobe Photoshop CC');
  const [license, setLicense] = useState(product?.license || 'Lisensi Komersial Standar');
  const [regularPrice, setRegularPrice] = useState(String(product?.regularPrice ?? 0));
  const [salePrice, setSalePrice] = useState(String(product?.salePrice ?? 0));
  const [isFree, setIsFree] = useState(Boolean(product?.isFree));
  const [featured, setFeatured] = useState(Boolean(product?.featured));
  const [downloadFileRef, setDownloadFileRef] = useState(product?.downloadFileRef || '');
  const [status, setStatus] = useState<ProductStatus>(product?.status || 'active');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const finalSlug = slugify(slug || name);
    if (!finalSlug || name.trim().length < 2) {
      showToast('Masukkan nama produk yang valid.', 'error');
      return;
    }

    setSaving(true);
    try {
      const cat = categories.find((c) => c.id === categoryId);
      const id = product?.id || makeId('prod');
      const payload = {
        id,
        name: name.trim().slice(0, 160),
        slug: finalSlug.slice(0, 180),
        description: description.trim().slice(0, 4000),
        features: features.trim().slice(0, 2000),
        previewImage: previewImage.trim().slice(0, 600),
        gallery: gallery.trim().slice(0, 2400),
        categoryId,
        categoryName: cat?.name || 'Template',
        fileFormat: fileFormat.trim().slice(0, 120),
        compatibility: compatibility.trim().slice(0, 200),
        license: license.trim().slice(0, 400),
        regularPrice: isFree ? 0 : Math.max(0, Number(regularPrice) || 0),
        salePrice: isFree ? 0 : Math.max(0, Number(salePrice) || 0),
        isFree,
        featured,
        downloadFileRef: downloadFileRef.trim().slice(0, 500),
        downloadCount: product?.downloadCount || 0,
        status,
      };

      if (product) {
        await updateDoc(doc(db, 'products', id), { ...payload, updatedAt: serverTimestamp() });
      } else {
        await setDoc(doc(db, 'products', id), {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      showToast(product ? 'Produk diperbarui.' : 'Produk ditambahkan.', 'success');
      onSaved();
    } catch (err) {
      handleFirestoreError(err, product ? OperationType.UPDATE : OperationType.CREATE, 'products');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#14141A]/60 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="nb-panel bg-[#FFFDF8] w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 bg-[#F7CE38] border-b-2 border-[#14141A] flex items-center justify-between">
          <h2 className="font-display text-lg font-extrabold text-[#14141A]">
            {product ? 'Edit Produk Digital' : 'Produk Digital Baru'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup editor produk"
            className="p-1.5 rounded-lg border-2 border-[#14141A] bg-[#FFFDF8] text-[#14141A] hover:bg-[#F46024] hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-extrabold mb-1">Nama Produk</label>
              <input
                required
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (!product) setSlug(slugify(e.target.value));
                }}
                className="w-full px-3 py-2 text-sm border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold mb-1">Slug</label>
              <input
                required
                value={slug}
                onChange={(e) => setSlug(slugify(e.target.value))}
                className="w-full px-3 py-2 text-xs font-mono border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-extrabold mb-1">Kategori</label>
              <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="w-full px-3 py-2 text-sm font-bold border-2 border-[#14141A] rounded-lg bg-[#FFFDF8]">
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-extrabold mb-1">Format File</label>
              <input required value={fileFormat} onChange={(e) => setFileFormat(e.target.value)} placeholder="PSD, AI, EPS, ZIP" className="w-full px-3 py-2 text-sm border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]" />
            </div>
            <div>
              <label className="block text-xs font-extrabold mb-1">Status</label>
              <select value={status} onChange={(e) => setStatus(e.target.value as ProductStatus)} className="w-full px-3 py-2 text-sm font-bold border-2 border-[#14141A] rounded-lg bg-[#FFFDF8]">
                <option value="draft">Draf</option>
                <option value="active">Aktif</option>
                <option value="archived">Arsip</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 py-1">
            <label className="flex items-center gap-2 text-xs font-bold px-3 py-2 bg-[#A6EE9D] border-2 border-[#14141A] rounded-lg cursor-pointer">
              <input type="checkbox" checked={isFree} onChange={(e) => setIsFree(e.target.checked)} className="accent-[#14141A]" />
              Resource Gratis
            </label>
            <label className="flex items-center gap-2 text-xs font-bold px-3 py-2 bg-[#C7B9EE] border-2 border-[#14141A] rounded-lg cursor-pointer">
              <input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} className="accent-[#14141A]" />
              Unggulan di Toko
            </label>
          </div>

          {!isFree && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-extrabold mb-1">Harga Normal (IDR)</label>
                <input type="number" min={0} value={regularPrice} onChange={(e) => setRegularPrice(e.target.value)} className="w-full px-3 py-2 text-sm font-mono border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]" />
              </div>
              <div>
                <label className="block text-xs font-extrabold mb-1">Harga Diskon (IDR, 0 = tanpa diskon)</label>
                <input type="number" min={0} value={salePrice} onChange={(e) => setSalePrice(e.target.value)} className="w-full px-3 py-2 text-sm font-mono border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]" />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-extrabold mb-1">Deskripsi</label>
            <textarea required rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className="w-full px-3 py-2 text-sm border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]" />
          </div>

          <div>
            <label className="block text-xs font-extrabold mb-1">Fitur (satu per baris)</label>
            <textarea rows={3} value={features} onChange={(e) => setFeatures(e.target.value)} className="w-full px-3 py-2 text-sm border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-extrabold mb-1">URL Gambar Pratinjau</label>
              <input value={previewImage} onChange={(e) => setPreviewImage(e.target.value)} placeholder="/src/assets/images/..." className="w-full px-3 py-2 text-xs border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]" />
            </div>
            <div>
              <label className="block text-xs font-extrabold mb-1">URL Galeri (pisahkan dengan koma)</label>
              <input value={gallery} onChange={(e) => setGallery(e.target.value)} className="w-full px-3 py-2 text-xs border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-extrabold mb-1">Kompatibilitas</label>
              <input value={compatibility} onChange={(e) => setCompatibility(e.target.value)} className="w-full px-3 py-2 text-xs border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]" />
            </div>
            <div>
              <label className="block text-xs font-extrabold mb-1">Lisensi</label>
              <input value={license} onChange={(e) => setLicense(e.target.value)} className="w-full px-3 py-2 text-xs border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-extrabold mb-1">
              Referensi File Unduhan (URL publik untuk aset gratis, jalur Storage privat untuk berbayar)
            </label>
            <input value={downloadFileRef} onChange={(e) => setDownloadFileRef(e.target.value)} placeholder="private/downloads/product-id/file.zip" className="w-full px-3 py-2 text-xs font-mono border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]" />
          </div>

          <div className="pt-4 border-t-2 border-dashed border-[#14141A]/25 flex justify-end gap-3">
            <button type="button" onClick={onClose} className="nb-btn px-4 py-2 text-xs font-bold bg-[#FFFDF8] text-[#14141A]">Batal</button>
            <button type="submit" disabled={saving} className="nb-btn px-5 py-2 text-xs font-bold bg-[#27B0DF] text-[#14141A] disabled:opacity-60">
              {saving ? 'Menyimpan...' : 'Simpan Produk'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
