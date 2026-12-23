import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'super_admin' | 'author' | 'customer';
export type ArticleStatus = 'draft' | 'scheduled' | 'published' | 'archived';
export type ProductStatus = 'draft' | 'active' | 'archived';
export type OrderStatus =
  | 'pending'
  | 'awaiting_payment'
  | 'payment_submitted'
  | 'paid'
  | 'rejected'
  | 'cancelled';
export type PaymentMethod = 'midtrans' | 'bank_transfer' | 'qris';

export interface UserProfile {
  id: string;
  displayName: string;
  email: string;
  photoURL?: string;
  role: UserRole;
  bio?: string;
  phone?: string;
  createdAt?: Timestamp | Date | string;
  updatedAt?: Timestamp | Date | string;
}

export interface Article {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  featuredImage?: string;
  featuredImageAlt?: string;
  body: string;
  categoryId: string;
  categoryName?: string;
  tags?: string;
  authorId?: string;
  authorUid: string;
  authorName: string;
  status: ArticleStatus;
  featured?: boolean;
  seoTitle?: string;
  metaDescription?: string;
  focusKeyword?: string;
  canonicalUrl?: string;
  readingTime: number;
  viewCount?: number;
  publishedAt?: string;
  scheduledFor?: string;
  createdAt?: Timestamp | Date | string;
  updatedAt?: Timestamp | Date | string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  sortOrder: number;
  createdAt?: Timestamp | Date | string;
  updatedAt?: Timestamp | Date | string;
}

export interface Tag {
  id: string;
  name: string;
  slug: string;
  createdAt?: Timestamp | Date | string;
  updatedAt?: Timestamp | Date | string;
}

export interface AuthorProfile {
  id: string;
  uid?: string;
  name: string;
  roleTitle: string;
  bio?: string;
  avatarUrl?: string;
  socialUrl?: string;
  createdAt?: Timestamp | Date | string;
  updatedAt?: Timestamp | Date | string;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string;
  features?: string;
  previewImage?: string;
  gallery?: string;
  categoryId: string;
  categoryName?: string;
  fileFormat: string;
  compatibility?: string;
  license?: string;
  regularPrice: number;
  salePrice?: number;
  isFree: boolean;
  requireLoginForFree?: boolean;
  downloadCount?: number;
  downloadFileRef?: string;
  status: ProductStatus;
  featured?: boolean;
  createdAt?: Timestamp | Date | string;
  updatedAt?: Timestamp | Date | string;
}

export interface ProductCategory {
  id: string;
  name: string;
  slug: string;
  description?: string;
  sortOrder: number;
  createdAt?: Timestamp | Date | string;
  updatedAt?: Timestamp | Date | string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  productId: string;
  productName: string;
  amount: number;
  currency: 'IDR';
  paymentMethod: PaymentMethod;
  status: OrderStatus;
  paymentProofUrl?: string;
  paymentNote?: string;
  adminNote?: string;
  midtransToken?: string;
  midtransRedirectUrl?: string;
  midtransTransactionStatus?: string;
  createdAt?: Timestamp | Date | string;
  updatedAt?: Timestamp | Date | string;
}

export interface PaymentRecord {
  id: string;
  orderId: string;
  userId: string;
  amount: number;
  method: PaymentMethod;
  senderName: string;
  proofUrl?: string;
  status: 'submitted' | 'verified' | 'rejected';
  verifiedBy?: string;
  notes?: string;
  createdAt?: Timestamp | Date | string;
  updatedAt?: Timestamp | Date | string;
}

export interface DownloadRecord {
  id: string;
  userId: string;
  productId: string;
  productName: string;
  orderId?: string;
  isFree: boolean;
  createdAt?: Timestamp | Date | string;
  updatedAt?: Timestamp | Date | string;
}

export interface FavoriteItem {
  id: string;
  userId: string;
  itemType: 'article' | 'product';
  itemId: string;
  itemTitle: string;
  itemSlug: string;
  createdAt?: Timestamp | Date | string;
  updatedAt?: Timestamp | Date | string;
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  consent: boolean;
  source?: string;
  createdAt?: Timestamp | Date | string;
  updatedAt?: Timestamp | Date | string;
}

export interface LegalPage {
  id: string;
  title: string;
  slug: string;
  content: string;
  seoDescription?: string;
  createdAt?: Timestamp | Date | string;
  updatedAt?: Timestamp | Date | string;
}

export interface SiteSettings {
  id: string;
  siteName: string;
  tagline: string;
  domain: string;
  logoUrl?: string;
  faviconUrl?: string;
  footerDescription?: string;
  whatsappNumber?: string;
  location?: string;
  contactEmail?: string;
  instagramUrl?: string;
  youtubeUrl?: string;
  requireLoginForFreeDownloads?: boolean;
  bankName?: string;
  bankAccountNumber?: string;
  bankAccountHolder?: string;
  qrisImageUrl?: string;
  midtransEnabled?: boolean;
  midtransIsProduction?: boolean;
  midtransMerchantId?: string;
  midtransClientKey?: string;
  midtransServerKey?: string;
  midtransFinishUrl?: string;
  midtransNotificationUrl?: string;
  midtransRecurringUrl?: string;
  midtransAccountLinkingUrl?: string;
  gaMeasurementId?: string;
  searchConsoleVerification?: string;
  createdAt?: Timestamp | Date | string;
  updatedAt?: Timestamp | Date | string;
}

export interface AdsSettings {
  id: string;
  enabled: boolean;
  publisherId?: string;
  adClientId?: string;
  slotArticleTop?: string;
  slotArticleMiddle?: string;
  slotArticleBottom?: string;
  slotSidebar?: string;
  slotHomepage?: string;
  slotStore?: string;
  enableArticleTop?: boolean;
  enableArticleMiddle?: boolean;
  enableArticleBottom?: boolean;
  enableSidebar?: boolean;
  enableHomepage?: boolean;
  enableStore?: boolean;
  adsTxtContent?: string;
  createdAt?: Timestamp | Date | string;
  updatedAt?: Timestamp | Date | string;
}

export interface SeoSettings {
  id: string;
  defaultTitle: string;
  defaultDescription: string;
  defaultOgImage?: string;
  twitterHandle?: string;
  robotsAllowAll?: boolean;
  createdAt?: Timestamp | Date | string;
  updatedAt?: Timestamp | Date | string;
}
