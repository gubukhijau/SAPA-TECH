import {
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { ASSETS } from './utils';

export const DEFAULT_CATEGORIES = [
  { id: 'cat-graphic-design', name: 'Desain Grafis', slug: 'graphic-design', description: 'Dasar-dasar desain, prinsip tata letak, dan keahlian desain grafis modern.', sortOrder: 1 },
  { id: 'cat-photoshop-tutorials', name: 'Tutorial Photoshop', slug: 'photoshop-tutorials', description: 'Panduan langkah demi langkah compositing, retouching, dan color grading di Adobe Photoshop.', sortOrder: 2 },
  { id: 'cat-logo-branding', name: 'Logo & Branding', slug: 'logo-branding', description: 'Sistem identitas merek, logotype, grid konstruksi, dan panduan visual.', sortOrder: 3 },
  { id: 'cat-social-media-design', name: 'Desain Media Sosial', slug: 'social-media-design', description: 'Desain carousel, keselarasan feed, dan visual promosi untuk kanal digital.', sortOrder: 4 },
  { id: 'cat-typography-color', name: 'Tipografi & Warna', slug: 'typography-color', description: 'Kombinasi font, hierarki teks, RGB vs CMYK, dan psikologi warna.', sortOrder: 5 },
  { id: 'cat-packaging-design', name: 'Desain Kemasan', slug: 'packaging-design', description: 'Struktur dieline, material cetak, persiapan pracetak, dan presentasi produk.', sortOrder: 6 },
  { id: 'cat-ai-creative-tools', name: 'AI & Alat Kreatif', slug: 'ai-creative-tools', description: 'Alur kerja perangkat lunak modern dan teknologi kreatif terkini.', sortOrder: 7 },
  { id: 'cat-design-inspiration', name: 'Inspirasi Desain', slug: 'design-inspiration', description: 'Kurasi referensi editorial, studi poster Swiss, dan budaya visual.', sortOrder: 8 },
  { id: 'cat-digital-resources', name: 'Sumber Daya Digital', slug: 'digital-resources', description: 'Brush gratis, template, mockup, dan aset kreatif siap unduh.', sortOrder: 9 },
  { id: 'cat-freelance-design', name: 'Desain Freelance', slug: 'freelance-design', description: 'Alur kerja klien, strategi tarif, kontrak proyek, dan pengembangan portofolio.', sortOrder: 10 },
];

export const DEFAULT_PRODUCT_CATEGORIES = [
  { id: 'pcat-social-media', name: 'Template Media Sosial', slug: 'social-media-templates', description: 'Tata letak modular untuk kampanye lintas platform.', sortOrder: 1 },
  { id: 'pcat-instagram', name: 'Template Instagram', slug: 'instagram-templates', description: 'Set carousel, story, dan feed editorial persegi.', sortOrder: 2 },
  { id: 'pcat-flyers', name: 'Flyer Promosi', slug: 'promotional-flyers', description: 'Flyer siap cetak untuk acara dan peluncuran produk.', sortOrder: 3 },
  { id: 'pcat-posters', name: 'Poster', slug: 'posters', description: 'Tata letak poster tipografi dan gaya Swiss kontemporer.', sortOrder: 4 },
  { id: 'pcat-logos', name: 'Template Logo', slug: 'logo-templates', description: 'Logomark geometris vektor dan starter wordmark.', sortOrder: 5 },
  { id: 'pcat-branding-kits', name: 'Kit Branding', slug: 'branding-kits', description: 'Panduan identitas, stationery, dan deck presentasi merek.', sortOrder: 6 },
  { id: 'pcat-business', name: 'Template Bisnis', slug: 'business-templates', description: 'Proposal, faktur, dan sistem presentasi profesional.', sortOrder: 7 },
  { id: 'pcat-photoshop-assets', name: 'Aset Photoshop', slug: 'photoshop-assets', description: 'LUT color grading, brush, dan action layer.', sortOrder: 8 },
  { id: 'pcat-mockups', name: 'Mockup', slug: 'mockups', description: 'Mockup Smart Object berpencahayaan studio untuk pratinjau klien.', sortOrder: 9 },
  { id: 'pcat-design-elements', name: 'Elemen Desain', slug: 'design-elements', description: 'Tekstur, grid, vektor geometris, dan set ikon.', sortOrder: 10 },
];

// All 15 required initial draft article records (remain drafts until reviewed & approved by admin)
export const INITIAL_DRAFT_ARTICLES = [
  {
    id: 'draft-01-poster-photoshop',
    title: 'Cara Membuat Poster Profesional Menggunakan Photoshop',
    slug: 'cara-membuat-poster-profesional-menggunakan-photoshop',
    excerpt: 'Panduan editorial langkah demi langkah menyusun grid, hierarki tipografi, dan pencahayaan poster siap cetak di Adobe Photoshop.',
    featuredImage: ASSETS.posters,
    featuredImageAlt: 'Poster tipografi minimalis bergaya Swiss pada dinding galeri',
    categoryId: 'cat-photoshop-tutorials',
    categoryName: 'Tutorial Photoshop',
    tags: 'photoshop, poster, layout, cetak',
    readingTime: 6,
    body: `# Cara Membuat Poster Profesional Menggunakan Photoshop\n\n> Catatan Redaksi: Artikel ini berada dalam status **Draft** untuk ditinjau dan dilengkapi tangkapan layar asli oleh editor sebelum diterbitkan.\n\n## 1. Menentukan Ukuran dan Resolusi Dokumen\nUntuk poster cetak A3 gunakan ukuran **297 × 420 mm** dengan resolusi **300 PPI** dan profil warna CMYK.\n\n## 2. Membangun Sistem Grid\nAktifkan **View > New Guide Layout** dengan 6 hingga 12 kolom agar elemen teks dan visual selaras.\n\n## 3. Menyusun Hierarki Tipografi\n- **Headline Utama**: bobot tebal dan ukuran dominan.\n- **Subheadline**: pengantar ringkas dengan kontras yang jelas.\n- **Informasi Teknis**: tanggal, lokasi, dan detail dengan jarak napas lega.\n\n## 4. Pemeriksaan Akhir Sebelum Ekspor\nSimpan master file dalam format PSD dan ekspor salinan siap cetak sebagai PDF/X-4.`,
  },
  {
    id: 'draft-02-hapus-background-photoshop',
    title: 'Tutorial Menghapus Background Foto di Photoshop',
    slug: 'tutorial-menghapus-background-foto-di-photoshop',
    excerpt: 'Membandingkan Select Subject, Layer Mask, dan Pen Tool untuk hasil seleksi yang bersih pada rambut maupun objek produk.',
    featuredImage: ASSETS.photoshop,
    featuredImageAlt: 'Desainer mengedit seleksi foto di layar monitor studio',
    categoryId: 'cat-photoshop-tutorials',
    categoryName: 'Tutorial Photoshop',
    tags: 'photoshop, background, masking, retouch',
    readingTime: 5,
    body: `# Tutorial Menghapus Background Foto di Photoshop\n\n> Status **Draft**: Lengkapi dengan contoh perbandingan Before/After asli sebelum publikasi.\n\n## Memilih Metode Seleksi yang Tepat\n1. **Select Subject + Select and Mask** untuk potret dan rambut halus.\n2. **Pen Tool** untuk objek produk dengan tepi geometris tajam.\n3. **Layer Mask** agar proses edit selalu non-destruktif.\n\n## Merapikan Tepi Rambut dan Halo Warna\nGunakan *Refine Edge Brush* secara perlahan dan aktifkan opsi *Decontaminate Colors* bila perlu.`,
  },
  {
    id: 'draft-03-manipulasi-foto',
    title: 'Cara Membuat Manipulasi Foto',
    slug: 'cara-membuat-manipulasi-foto',
    excerpt: 'Prinsip komposisi perspektif, pencocokan cahaya, dan color matching agar penggabungan beberapa foto terlihat realistis.',
    featuredImage: ASSETS.photoshop,
    featuredImageAlt: 'Komposisi manipulasi foto pada monitor kalibrasi warna',
    categoryId: 'cat-photoshop-tutorials',
    categoryName: 'Tutorial Photoshop',
    tags: 'photoshop, manipulasi, compositing',
    readingTime: 7,
    body: `# Cara Membuat Manipulasi Foto\n\n> Status **Draft**: Tinjau dan tambahkan langkah pencahayaan serta file latihan opsional.\n\n## Menyamakan Arah Cahaya dan Perspektif\nSebelum menyesuaikan warna, pastikan horizon dan sumber cahaya utama dari setiap aset foto saling mendukung.\n\n## Mencocokkan Nilai Tone dengan Curves\nGunakan **Curves Adjustment Layer** yang di-*clip* ke subjek utama untuk menyamakan titik hitam dan highlight.`,
  },
  {
    id: 'draft-04-teknik-typography',
    title: 'Mengenal Teknik Typography dalam Desain Grafis',
    slug: 'mengenal-teknik-typography-dalam-desain-grafis',
    excerpt: 'Memahami kerning, leading, tracking, serta kombinasi typeface modern agar pesan visual terbaca kuat dan elegan.',
    featuredImage: ASSETS.posters,
    featuredImageAlt: 'Susunan huruf bersih bergaya editorial modern',
    categoryId: 'cat-typography-color',
    categoryName: 'Tipografi & Warna',
    tags: 'typography, font, layout',
    readingTime: 6,
    body: `# Mengenal Teknik Typography dalam Desain Grafis\n\n> Status **Draft**: Lengkapi dengan diagram visual anatomi huruf.\n\n## Tiga Pengaturan Dasar\n- **Leading**: jarak vertikal antar baris teks.\n- **Tracking**: jarak merata antar karakter dalam satu kata atau paragraf.\n- **Kerning**: penyesuaian optik antar pasangan huruf tertentu.\n\n## Menentukan Kombinasi Font\nBatasi proyek editorial maksimal 2 keluarga huruf utama ditambah 1 font monospace untuk data teknis.`,
  },
  {
    id: 'draft-05-banner-promosi',
    title: 'Cara Membuat Banner Promosi',
    slug: 'cara-membuat-banner-promosi',
    excerpt: 'Struktur visual banner digital yang fokus pada satu pesan utama, kontras jelas, dan ajakan bertindak yang rapi.',
    featuredImage: ASSETS.social,
    featuredImageAlt: 'Grid kartu promosi digital minimalis',
    categoryId: 'cat-social-media-design',
    categoryName: 'Desain Media Sosial',
    tags: 'banner, promosi, marketing, desain',
    readingTime: 5,
    body: `# Cara Membuat Banner Promosi\n\n> Status **Draft**: Tambahkan spesifikasi ukuran banner terbaru untuk kanal media sosial dan web.\n\n## Fokus Pada Satu Titik Perhatian\nHindari menumpuk terlalu banyak promo di satu kanvas. Gunakan proporsi 60% ruang lega, 30% struktur visual, dan 10% aksen CTA.`,
  },
  {
    id: 'draft-06-perbedaan-rgb-cmyk',
    title: 'Perbedaan RGB dan CMYK',
    slug: 'perbedaan-rgb-dan-cmyk',
    excerpt: 'Penjelasan ringkas dan praktis kapan desainer wajib menggunakan mode warna RGB untuk layar dan CMYK untuk percetakan.',
    featuredImage: ASSETS.hero,
    featuredImageAlt: 'Swatches warna cetak di meja direktur kreatif',
    categoryId: 'cat-typography-color',
    categoryName: 'Tipografi & Warna',
    tags: 'rgb, cmyk, warna, cetak',
    readingTime: 4,
    body: `# Perbedaan RGB dan CMYK\n\n> Status **Draft**: Lengkapi dengan tabel perbandingan profil warna ICC sebelum publikasi.\n\n| Aspek | RGB | CMYK |\n| --- | --- | --- |\n| Media Utama | Layar digital | Percetakan fisik |\n| Model Warna | Aditif (cahaya) | Subtraktif (tinta) |\n| Format Umum | PNG, JPG, SVG | PDF/X, TIFF |`,
  },
  {
    id: 'draft-07-mockup-produk',
    title: 'Cara Membuat Mockup Produk',
    slug: 'cara-membuat-mockup-produk',
    excerpt: 'Teknik Smart Object dan Displacement Map di Photoshop untuk menyajikan desain kemasan dan identitas merek secara realistis.',
    featuredImage: ASSETS.packaging,
    featuredImageAlt: 'Mockup kemasan produk minimalis di atas permukaan batu travertine',
    categoryId: 'cat-packaging-design',
    categoryName: 'Desain Kemasan',
    tags: 'mockup, smart-object, photoshop',
    readingTime: 6,
    body: `# Cara Membuat Mockup Produk\n\n> Status **Draft**: Tambahkan tangkapan layar pengaturan Multiply blend mode dan perspektif Warp.\n\n## Mengubah Layer Desain Menjadi Smart Object\nDengan Smart Object, klien atau tim dapat mengganti label desain kapan saja tanpa merusak pencahayaan bayangan mockup.`,
  },
  {
    id: 'draft-08-warna-branding',
    title: 'Panduan Memilih Warna untuk Branding',
    slug: 'panduan-memilih-warna-untuk-branding',
    excerpt: 'Membangun palet warna merek yang konsisten, ramah aksesibilitas kontras, dan relevan dengan karakter audiens.',
    featuredImage: ASSETS.branding,
    featuredImageAlt: 'Sistem identitas merek dan kartu nama monokrom minimalis',
    categoryId: 'cat-logo-branding',
    categoryName: 'Logo & Branding',
    tags: 'branding, warna, identitas-visual',
    readingTime: 6,
    body: `# Panduan Memilih Warna untuk Branding\n\n> Status **Draft**: Sertakan contoh uji kontras WCAG AA.\n\n## Aturan Proporsi 60-30-10\n- **60%** warna netral dominan sebagai ruang latar.\n- **30%** warna sekunder untuk struktur dan teks pendukung.\n- **10%** warna aksen tajam untuk elemen utama.`,
  },
  {
    id: 'draft-09-feed-instagram',
    title: 'Cara Membuat Feed Instagram Profesional',
    slug: 'cara-membuat-feed-instagram-profesional',
    excerpt: 'Merancang konsistensi grid, template carousel, dan ritme konten visual agar akun kreator maupun merek terlihat kredibel.',
    featuredImage: ASSETS.social,
    featuredImageAlt: 'Susunan sembilan kartu carousel editorial Instagram',
    categoryId: 'cat-social-media-design',
    categoryName: 'Desain Media Sosial',
    tags: 'instagram, carousel, social-media',
    readingTime: 5,
    body: `# Cara Membuat Feed Instagram Profesional\n\n> Status **Draft**: Tinjau rasio aspek terbaru sebelum dipublikasikan.\n\n## Membangun Sistem Template Modular\nBuat 3 variasi layout utama: sampul edukasi, slide perbandingan, dan slide kutipan visual.`,
  },
  {
    id: 'draft-10-logo-minimalis',
    title: 'Cara Membuat Logo Minimalis',
    slug: 'cara-membuat-logo-minimalis',
    excerpt: 'Pendekatan riset, sketsa geometris, dan uji skalabilitas agar logo tetap tajam dari ukuran favicon hingga papan nama.',
    featuredImage: ASSETS.branding,
    featuredImageAlt: 'Logo minimalis tercetak pada folder identitas hitam matte',
    categoryId: 'cat-logo-branding',
    categoryName: 'Logo & Branding',
    tags: 'logo, branding, minimalis, vektor',
    readingTime: 7,
    body: `# Cara Membuat Logo Minimalis\n\n> Status **Draft**: Tambahkan studi konstruksi grid vektor sebelum rilis.\n\n## Uji Hitam-Putih dan Skala Kecil\nSebuah logo minimalis yang kuat harus tetap mudah dikenali dalam satu warna solid pada ukuran 16×16 piksel.`,
  },
  {
    id: 'draft-11-desain-brosur',
    title: 'Tips Membuat Desain Brosur',
    slug: 'tips-membuat-desain-brosur',
    excerpt: 'Menata bleed, margin lipatan, dan alur baca brosur tri-fold agar nyaman dibaca dan siap masuk mesin cetak.',
    featuredImage: ASSETS.hero,
    featuredImageAlt: 'Layout majalah dan publikasi cetak di meja studio desain',
    categoryId: 'cat-graphic-design',
    categoryName: 'Desain Grafis',
    tags: 'brosur, cetak, layout',
    readingTime: 5,
    body: `# Tips Membuat Desain Brosur\n\n> Status **Draft**: Tambahkan checklist bleed 3 mm dan safety margin 5 mm.\n\n## Menjaga Alur Informasi\nGunakan urutan baca yang logis dari sampul depan, ringkasan nilai, hingga kontak yang mudah ditemukan.`,
  },
  {
    id: 'draft-12-prinsip-layout',
    title: 'Mengenal Prinsip Layout Desain',
    slug: 'mengenal-prinsip-layout-desain',
    excerpt: 'Ringkasan alignment, proximity, contrast, balance, dan whitespace sebagai fondasi setiap karya desain grafis.',
    featuredImage: ASSETS.hero,
    featuredImageAlt: 'Referensi grid layout modern di layar monitor studio',
    categoryId: 'cat-graphic-design',
    categoryName: 'Desain Grafis',
    tags: 'layout, grid, prinsip-desain',
    readingTime: 6,
    body: `# Mengenal Prinsip Layout Desain\n\n> Status **Draft**: Tambahkan contoh visual setiap prinsip layout.\n\n## Kekuatan Whitespace\nRuang kosong bukan area yang terbuang, melainkan pengarah mata pembaca menuju informasi paling penting.`,
  },
  {
    id: 'draft-13-desain-kemasan',
    title: 'Cara Membuat Desain Kemasan',
    slug: 'cara-membuat-desain-kemasan',
    excerpt: 'Memahami struktur dieline, hierarki informasi produk, dan finishing kertas agar kemasan menarik sekaligus fungsional.',
    featuredImage: ASSETS.packaging,
    featuredImageAlt: 'Kemasan kotak matte dan botol kaca amber minimalis',
    categoryId: 'cat-packaging-design',
    categoryName: 'Desain Kemasan',
    tags: 'packaging, kemasan, dieline',
    readingTime: 7,
    body: `# Cara Membuat Desain Kemasan\n\n> Status **Draft**: Lengkapi dengan contoh template dieline dasar.\n\n## Menyusun Informasi Wajib\nPastikan nama merek, varian, berat bersih, dan keterangan legal terbaca jelas tanpa mengganggu keseimbangan visual.`,
  },
  {
    id: 'draft-14-color-grading-photoshop',
    title: 'Tutorial Color Grading Photoshop',
    slug: 'tutorial-color-grading-photoshop',
    excerpt: 'Membangun nuansa sinematik menggunakan Gradient Map, Selective Color, dan Curves secara non-destruktif.',
    featuredImage: ASSETS.photoshop,
    featuredImageAlt: 'Penyesuaian kurva warna RGB di Adobe Photoshop',
    categoryId: 'cat-photoshop-tutorials',
    categoryName: 'Tutorial Photoshop',
    tags: 'color-grading, photoshop, lut',
    readingTime: 6,
    body: `# Tutorial Color Grading Photoshop\n\n> Status **Draft**: Tambahkan contoh preset dan perbandingan Curves sebelum terbit.\n\n## Pisahkan Koreksi dan Gaya Warna\nLakukan koreksi exposure serta white balance terlebih dahulu sebelum menambahkan karakter warna kreatif.`,
  },
  {
    id: 'draft-15-graphic-designer-freelance',
    title: 'Tips Menjadi Graphic Designer Freelance',
    slug: 'tips-menjadi-graphic-designer-freelance',
    excerpt: 'Membangun portofolio terkurasi, menentukan struktur tarif proyek, dan menjaga komunikasi profesional bersama klien.',
    featuredImage: ASSETS.branding,
    featuredImageAlt: 'Buku sketsa identitas dan perangkat kerja desainer independen',
    categoryId: 'cat-freelance-design',
    categoryName: 'Desain Freelance',
    tags: 'freelance, karier, portofolio',
    readingTime: 7,
    body: `# Tips Menjadi Graphic Designer Freelance\n\n> Status **Draft**: Lengkapi dengan template ringkas alur brief klien.\n\n## Kualitas Mengalahkan Kuantitas\nTampilkan 4 hingga 6 studi kasus terbaik yang menjelaskan masalah klien, proses berpikir, dan hasil visual yang terukur.`,
  },
];

export const DEFAULT_LEGAL_PAGES = [
  {
    id: 'page-about',
    title: 'Tentang Kami',
    slug: 'about',
    seoDescription: 'Kenali SAPA TECH, platform media teknologi kreatif Indonesia yang berfokus pada edukasi desain grafis dan sumber daya digital.',
    content: `# Tentang SAPA TECH\n\nSAPA TECH adalah platform media teknologi kreatif Indonesia yang berfokus pada edukasi desain grafis praktis, tutorial Adobe Photoshop, inspirasi visual, serta kurasi sumber daya desain digital.\n\n## Misi Kami\n"Jelajahi Kreativitas. Kuasai Skill Digital."\n\nKami membantu desainer pemula, kreator konten, dan studio independen mengasah keterampilan teknis melalui panduan editorial yang terstruktur dan template modular siap pakai.\n\n## Informasi Penerbit (Dapat Diedit)\n- **Nama Platform**: SAPA TECH\n- **Domain Resmi**: https://sapatech.cloud\n- **Email Kontak**: [Isi alamat email terverifikasi di Admin > Halaman Legal]\n- **Lokasi**: [Opsional: Isi kota/negara jika diperlukan]\n\n*Catatan: Perbarui bagian ini melalui Admin > Halaman Legal dengan detail penerbit terverifikasi Anda sebelum mengajukan Google AdSense.*`,
  },
  {
    id: 'page-contact',
    title: 'Hubungi Kami',
    slug: 'contact',
    seoDescription: 'Hubungi SAPA TECH untuk kiriman editorial, dukungan produk digital, kerja sama, atau pertanyaan lisensi.',
    content: `# Hubungi Kami\n\nPunya pertanyaan seputar tutorial, pesanan template digital, atau ketentuan lisensi? Hubungi kami melalui formulir kontak di halaman ini atau melalui kontak resmi yang diatur pada Admin > Pengaturan & SEO.\n\n## Redaksi & Dukungan\n- **Email**: [Atur di Admin > Pengaturan & SEO]\n- **Jam Respons**: [Isi jadwal layanan Anda]\n\n*Kami tidak menampilkan alamat atau nomor telepon fiktif. Pemilik situs dapat memperbarui seluruh data kontak langsung dari panel admin.*`,
  },
  {
    id: 'page-privacy',
    title: 'Kebijakan Privasi',
    slug: 'privacy-policy',
    seoDescription: 'Kebijakan Privasi yang menjelaskan bagaimana SAPA TECH mengumpulkan, menggunakan, dan melindungi data pengunjung serta pelanggan.',
    content: `# Kebijakan Privasi\n\nTerakhir diperbarui: [Perbarui tanggal saat publikasi]\n\nKebijakan Privasi ini menjelaskan cara **SAPA TECH** (https://sapatech.cloud) mengelola data pribadi.\n\n## 1. Informasi yang Kami Kumpulkan\n- **Informasi Akun**: Saat Anda masuk dengan Google atau email, kami menerima nama, alamat email, dan foto profil untuk mengelola akun serta pembelian Anda.\n- **Data Pesanan**: Saat membeli template digital, kami mencatat rincian pesanan dan bukti pembayaran khusus untuk verifikasi dan akses unduhan.\n- **Buletin**: Alamat email yang dikirimkan melalui formulir buletin memerlukan persetujuan eksplisit dari pengguna.\n\n## 2. Cookie, Analitik & Periklanan\n- Jika diaktifkan oleh administrator, **Google Analytics 4** dapat mengumpulkan statistik penggunaan secara agregat.\n- Jika diaktifkan setelah disetujui, **Google AdSense** menggunakan cookie untuk menayangkan iklan. Pengunjung dapat mengatur preferensi iklan personalisasi melalui Pengaturan Iklan Google.\n\n## 3. Keamanan Data & Hak Pengguna\nKami melindungi data akun dengan Firebase Authentication dan aturan keamanan Firestore berbasis peran. Hubungi administrator situs untuk meminta akses, perbaikan, atau penghapusan data akun Anda.`,
  },
  {
    id: 'page-terms',
    title: 'Syarat & Ketentuan',
    slug: 'terms',
    seoDescription: 'Syarat dan ketentuan penggunaan konten editorial serta toko digital SAPA TECH.',
    content: `# Syarat & Ketentuan\n\nTerakhir diperbarui: [Perbarui tanggal saat publikasi]\n\nDengan mengakses **SAPA TECH** (https://sapatech.cloud), Anda menyetujui syarat dan ketentuan berikut.\n\n## 1. Konten Editorial\nTutorial dan sumber daya diterbitkan untuk tujuan edukasi. Anda dapat merujuk atau membagikan tautan dengan menyertakan atribusi, namun tidak diperkenankan menerbitkan ulang seluruh artikel secara utuh tanpa izin tertulis.\n\n## 2. Pesanan Toko Digital\nPembayaran melalui transfer bank manual atau QRIS akan diverifikasi oleh administrator sebelum akses unduhan diaktifkan. Karena aset digital bersifat tidak berwujud dan dapat diunduh, mohon periksa format file serta kompatibilitas perangkat lunak sebelum membeli.\n\n## 3. Tindakan yang Dilarang\nPengguna dilarang mencoba melewati sistem autentikasi, memanipulasi data pesanan, mendistribusikan ulang template berbayar, atau membebani layanan secara tidak wajar.`,
  },
  {
    id: 'page-disclaimer',
    title: 'Disclaimer',
    slug: 'disclaimer',
    seoDescription: 'Disclaimer editorial dan tautan afiliasi untuk SAPA TECH.',
    content: `# Disclaimer\n\nSeluruh tutorial, panduan desain, dan artikel di **SAPA TECH** disediakan untuk tujuan informasi dan edukasi.\n\nAntarmuka perangkat lunak (seperti Adobe Photoshop) dapat berubah seiring pembaruan versi. Meski kami berupaya menjaga keakuratan, SAPA TECH tidak memberikan jaminan atas kelengkapan atau kesesuaian untuk setiap proyek komersial tertentu.\n\nTautan eksternal atau rekomendasi afiliasi di masa mendatang dapat mengarah ke layanan pihak ketiga yang memiliki syarat dan kebijakan privasi tersendiri.`,
  },
  {
    id: 'page-copyright',
    title: 'Kebijakan Hak Cipta',
    slug: 'copyright',
    seoDescription: 'Pemberitahuan hak cipta dan kekayaan intelektual untuk SAPA TECH.',
    content: `# Kebijakan Hak Cipta\n\nSeluruh artikel, template, grafis, dan tata letak sumber orisinal yang diterbitkan di **SAPA TECH** merupakan kekayaan intelektual milik SAPA TECH atau masing-masing kreator yang tercantum.\n\nApabila Anda meyakini terdapat konten di https://sapatech.cloud yang melanggar hak cipta Anda, silakan hubungi administrator situs melalui halaman Hubungi Kami dengan menyertakan URL spesifik dan bukti kepemilikan agar dapat segera ditinjau.`,
  },
  {
    id: 'page-license',
    title: 'Lisensi Produk Digital',
    slug: 'license',
    seoDescription: 'Ketentuan lisensi personal dan komersial standar untuk sumber daya gratis dan template digital premium SAPA TECH.',
    content: `# Lisensi Produk Digital\n\nMohon baca ketentuan lisensi berikut sebelum menggunakan template gratis atau premium yang diunduh dari SAPA TECH.\n\n## Penggunaan yang Diizinkan\n- Menggunakan template gratis maupun berbayar dalam produk akhir personal atau klien (konten media sosial, flyer cetak, presentasi, proposal merek).\n- Memodifikasi warna, teks, grid, dan aset tata letak sesuai kebutuhan proyek Anda.\n\n## Penggunaan yang Tidak Diizinkan\n- Menjual kembali, mendistribusikan ulang, menyublisensikan, atau membagikan file sumber mentah (PSD, AI, EPS, SVG, ZIP) sebagai produk mandiri.\n- Mengunggah file SAPA TECH ke repositori berbagi file publik atau marketplace template pesaing.\n\n*Sesuaikan ketentuan lisensi komersial lanjutan atau jumlah kursi tim di Admin > Halaman Legal jika diperlukan.*`,
  },
];

// Produk template awal (dikonfigurasi sebagai entri toko dengan gambar hasil kurasi)
export const INITIAL_STARTER_PRODUCTS = [
  {
    id: 'prod-swiss-carousel-free',
    name: 'Starter Carousel Editorial Modular',
    slug: 'modular-editorial-carousel-starter',
    description: 'Grid carousel geometris 6 slide yang rapi untuk edukator dan studio desain grafis. Gaya teks, margin, dan garis bantu dapat disesuaikan sepenuhnya.',
    features: '6 slide persegi (1080 × 1080 px)\nBingkai tata letak pintar siap edit\nHierarki tipografi konsisten\nTermasuk lembar dokumentasi',
    previewImage: ASSETS.social,
    gallery: ASSETS.social,
    categoryId: 'pcat-instagram',
    categoryName: 'Template Instagram',
    fileFormat: 'PSD, PNG, PDF',
    compatibility: 'Adobe Photoshop CC 2022+',
    license: 'Penggunaan Personal & Produk Akhir Klien (Tanpa Redistribusi File Mentah)',
    regularPrice: 0,
    salePrice: 0,
    isFree: true,
    requireLoginForFree: false,
    downloadCount: 0,
    downloadFileRef: '',
    status: 'active' as const,
    featured: true,
  },
  {
    id: 'prod-brand-identity-kit',
    name: 'Kit Identitas Merek & Stationery Minimalis',
    slug: 'minimalist-brand-identity-stationery-kit',
    description: 'Paket stationery merek editorial lengkap mencakup grid kartu nama, tata letak folder emboss, kop surat, dan deck presentasi merek.',
    features: 'Kartu nama depan & belakang (CMYK 300 DPI)\nTemplate folder presentasi emboss\nTata letak sampul buku catatan grid\nPanduan bleed siap cetak (3 mm)',
    previewImage: ASSETS.branding,
    gallery: `${ASSETS.branding},${ASSETS.packaging}`,
    categoryId: 'pcat-branding-kits',
    categoryName: 'Kit Branding',
    fileFormat: 'AI, PSD, EPS, PDF',
    compatibility: 'Adobe Illustrator & Photoshop CC',
    license: 'Lisensi Komersial Standar (Satu Studio)',
    regularPrice: 189000,
    salePrice: 149000,
    isFree: false,
    requireLoginForFree: true,
    downloadCount: 0,
    downloadFileRef: '',
    status: 'active' as const,
    featured: true,
  },
  {
    id: 'prod-swiss-poster-series',
    name: 'Paket Poster Swiss Kontemporer',
    slug: 'contemporary-swiss-poster-pack',
    description: 'Empat template poster tipografi terstruktur yang dibangun di atas grid internasional 12 kolom. Ideal untuk pameran, diskusi desain, dan studio kreatif.',
    features: '4 tata letak poster A2/A3\nWadah visual Smart Object\nSwatch warna CMYK siap cetak\nLayer referensi overlay grid',
    previewImage: ASSETS.posters,
    gallery: `${ASSETS.posters},${ASSETS.hero}`,
    categoryId: 'pcat-posters',
    categoryName: 'Poster',
    fileFormat: 'PSD, AI, PDF',
    compatibility: 'Adobe Photoshop & Illustrator CC',
    license: 'Lisensi Komersial Standar',
    regularPrice: 129000,
    salePrice: 99000,
    isFree: false,
    requireLoginForFree: true,
    downloadCount: 0,
    downloadFileRef: '',
    status: 'active' as const,
    featured: true,
  },
  {
    id: 'prod-packaging-mockup-free',
    name: 'Mockup Kemasan Matte & Botol',
    slug: 'matte-packaging-bottle-mockup-study',
    description: 'Starter presentasi kemasan minimalis dengan bayangan batu travertine alami serta label Smart Object yang mudah diganti untuk konsep skincare atau kopi.',
    features: 'Framing resolusi tinggi 4:3\nArea label Smart Object siap edit\nBayangan jendela alami seimbang\nGrup layer terorganisasi rapi',
    previewImage: ASSETS.packaging,
    gallery: ASSETS.packaging,
    categoryId: 'pcat-mockups',
    categoryName: 'Mockup',
    fileFormat: 'PSD, JPG',
    compatibility: 'Adobe Photoshop CC 2020+',
    license: 'Lisensi Standar Gratis (SAPA TECH)',
    regularPrice: 0,
    salePrice: 0,
    isFree: true,
    requireLoginForFree: false,
    downloadCount: 0,
    downloadFileRef: '',
    status: 'active' as const,
    featured: false,
  },
];

export async function seedInitialWorkspaceData(adminUid: string, adminName: string) {
  try {
    // Ambil ID dokumen yang sudah ada sekali per koleksi agar createdAt tidak tertimpa saat re-seed
    const [
      existingCatsSnap,
      existingPcatsSnap,
      existingAuthorSnap,
      existingPagesSnap,
      existingArticlesSnap,
      existingProductsSnap,
      existingGeneral,
      existingAds,
      existingSeo,
      existingPay,
    ] = await Promise.all([
      getDocs(collection(db, 'categories')),
      getDocs(collection(db, 'productCategories')),
      getDoc(doc(db, 'authors', 'author-sapa-editorial')),
      getDocs(collection(db, 'pages')),
      getDocs(collection(db, 'articles')),
      getDocs(collection(db, 'products')),
      getDoc(doc(db, 'siteSettings', 'general')),
      getDoc(doc(db, 'adsSettings', 'config')),
      getDoc(doc(db, 'seoSettings', 'config')),
      getDoc(doc(db, 'siteSettings', 'payment')),
    ]);

    const existingCatIds = new Set(existingCatsSnap.docs.map((d) => d.id));
    const existingPcatIds = new Set(existingPcatsSnap.docs.map((d) => d.id));
    const existingPageIds = new Set(existingPagesSnap.docs.map((d) => d.id));
    const existingArticleIds = new Set(existingArticlesSnap.docs.map((d) => d.id));
    const existingProductIds = new Set(existingProductsSnap.docs.map((d) => d.id));

    const batch = writeBatch(db);

    // Categories (perbarui nama/deskripsi tanpa menimpa createdAt)
    for (const cat of DEFAULT_CATEGORIES) {
      const ref = doc(db, 'categories', cat.id);
      if (existingCatIds.has(cat.id)) {
        batch.set(ref, { ...cat, updatedAt: serverTimestamp() }, { merge: true });
      } else {
        batch.set(ref, { ...cat, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      }
    }

    // Product Categories
    for (const pcat of DEFAULT_PRODUCT_CATEGORIES) {
      const ref = doc(db, 'productCategories', pcat.id);
      if (existingPcatIds.has(pcat.id)) {
        batch.set(ref, { ...pcat, updatedAt: serverTimestamp() }, { merge: true });
      } else {
        batch.set(ref, { ...pcat, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      }
    }

    // Initial Author Profile
    const authorRef = doc(db, 'authors', 'author-sapa-editorial');
    const authorPayload = {
      id: 'author-sapa-editorial',
      uid: adminUid,
      name: adminName || 'Redaksi SAPA TECH',
      roleTitle: 'Direktur Editorial',
      bio: 'Mengkurasi edukasi desain grafis, alur kerja Adobe Photoshop, dan sistem template digital di SAPA TECH.',
      socialUrl: 'https://sapatech.cloud',
      updatedAt: serverTimestamp(),
    };
    if (existingAuthorSnap.exists()) {
      batch.set(authorRef, authorPayload, { merge: true });
    } else {
      batch.set(authorRef, { ...authorPayload, createdAt: serverTimestamp() });
    }

    // Legal Pages (jangan timpa createdAt jika sudah ada)
    for (const page of DEFAULT_LEGAL_PAGES) {
      const ref = doc(db, 'pages', page.id);
      if (existingPageIds.has(page.id)) {
        batch.set(ref, { ...page, updatedAt: serverTimestamp() }, { merge: true });
      } else {
        batch.set(ref, { ...page, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      }
    }

    // Settings (hanya dibuat jika belum ada agar tidak menimpa pengaturan pemilik)
    if (!existingGeneral.exists()) {
      batch.set(doc(db, 'siteSettings', 'general'), {
        id: 'general',
        siteName: 'SAPA TECH',
        tagline: 'Jelajahi Kreativitas. Kuasai Skill Digital.',
        domain: 'https://sapatech.cloud',
        contactEmail: '',
        instagramUrl: '',
        youtubeUrl: '',
        requireLoginForFreeDownloads: false,
        gaMeasurementId: '',
        searchConsoleVerification: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (!existingAds.exists()) {
      batch.set(doc(db, 'adsSettings', 'config'), {
        id: 'config',
        enabled: false,
        publisherId: '',
        adClientId: '',
        slotArticleTop: '',
        slotArticleMiddle: '',
        slotArticleBottom: '',
        slotSidebar: '',
        slotHomepage: '',
        slotStore: '',
        enableArticleTop: false,
        enableArticleMiddle: false,
        enableArticleBottom: false,
        enableSidebar: false,
        enableHomepage: false,
        enableStore: false,
        adsTxtContent: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (!existingSeo.exists()) {
      batch.set(doc(db, 'seoSettings', 'config'), {
        id: 'config',
        defaultTitle: 'SAPA TECH – Jelajahi Kreativitas. Kuasai Skill Digital.',
        defaultDescription:
          'Temukan tutorial desain grafis praktis, panduan Adobe Photoshop, inspirasi kreatif, alat AI, aset gratis, dan template digital premium.',
        defaultOgImage: ASSETS.hero,
        twitterHandle: '',
        robotsAllowAll: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();

    // Batch kedua: tambahkan hanya draf artikel & produk awal yang belum ada
    const contentBatch = writeBatch(db);
    let contentWrites = 0;

    for (const article of INITIAL_DRAFT_ARTICLES) {
      if (existingArticleIds.has(article.id)) continue;
      contentBatch.set(doc(db, 'articles', article.id), {
        ...article,
        authorId: 'author-sapa-editorial',
        authorUid: adminUid,
        authorName: adminName || 'Redaksi SAPA TECH',
        status: 'draft', // Selalu mulai sebagai draf
        featured: article.id === 'draft-01-poster-photoshop' || article.id === 'draft-12-prinsip-layout',
        seoTitle: `${article.title} | SAPA TECH`,
        metaDescription: article.excerpt,
        focusKeyword: article.tags.split(',')[0].trim(),
        canonicalUrl: `https://sapatech.cloud/tutorials/${article.slug}`,
        viewCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      contentWrites += 1;
    }

    for (const prod of INITIAL_STARTER_PRODUCTS) {
      if (existingProductIds.has(prod.id)) continue;
      contentBatch.set(doc(db, 'products', prod.id), {
        ...prod,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      contentWrites += 1;
    }

    if (contentWrites > 0) {
      await contentBatch.commit();
    }

    // Payment gateway config doc (admin-only readable & writable)
    if (!existingPay.exists()) {
      await setDoc(doc(db, 'siteSettings', 'payment'), {
        id: 'payment',
        siteName: 'SAPA TECH',
        tagline: 'Pengaturan Payment Gateway Midtrans',
        domain: 'https://sapatech.cloud',
        midtransEnabled: false,
        midtransIsProduction: false,
        midtransMerchantId: '',
        midtransClientKey: '',
        midtransServerKey: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seedInitialWorkspaceData');
  }
}
