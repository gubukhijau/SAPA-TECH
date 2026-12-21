# SAPA TECH — Deployment & Operations Guide

Official domain: **https://sapatech.cloud**

> **Runtime Note**: This live workspace runs **React 19 + Vite + Express (`server.ts`)** because AI Studio executes Vite/Express apps natively in its preview runtime. It uses real **Firebase Authentication**, **Firestore**, **Storage**, hardened `firestore.rules`, `storage.rules`, dynamic `/sitemap.xml`, `/robots.txt`, and `/ads.txt` endpoints, and rate-limited Express API routes.
> For full **Firebase Admin SDK** server-side signing of private premium downloads (or migrating public pages to **Next.js App Router** SSR/ISR on Vercel), follow the production instructions below using a user-owned Firebase project.

---

## 1. Firebase Project Setup
1. Sign in to the [Firebase Console](https://console.firebase.google.com/).
2. Either upgrade your provisioned Starter Tier project (to enable Cloud Billing & IAM for Admin SDK) or create a dedicated production Firebase project.
3. Register a Web App and copy the configuration keys.

## 2. Authentication Setup
1. Go to **Build > Authentication > Sign-in method**.
2. **Google Sign-In** is enabled by default in AI Studio provisioned projects. Add `sapatech.cloud` and `www.sapatech.cloud` to **Authorized domains**.
3. If you want **Email/Password** login in addition to Google Sign-In, enable **Email/Password** and enforce email verification before orders/writes.
4. Super Admin access is strictly enforced via `firestore.rules` (using the verified bootstrap admin email or UID documents in `/admins/{uid}`). Never store admin flags only on the client.

## 3. Firestore Setup
1. Ensure Firestore database is created (Production mode).
2. Collections used (see `firebase-blueprint.json`):
   - `users`, `admins`, `articles`, `categories`, `tags`, `authors`
   - `products`, `productCategories`, `orders`, `payments`, `downloads`, `favorites`
   - `newsletters`, `pages`, `siteSettings`, `adsSettings`, `seoSettings`
3. Create composite indexes when prompted in the Firebase Console for queries filtering `status` + sorting `publishedAt` or `viewCount`.
4. After signing in as Super Admin, click **Initialize Starter Data & 15 Drafts** inside **Admin Dashboard > Overview** to populate:
   - 10 article categories
   - 10 product categories
   - All **15 initial draft articles** (remain drafts until approved!)
   - Starter catalog products & all 7 legal pages

## 4. Storage Setup
1. Enable **Firebase Storage**.
2. Upload public editorial thumbnails under `public/articles/` and product previews under `public/products/`.
3. Upload customer payment receipts under `private/payment-proofs/{userId}/`.
4. Upload paid digital template archives (PSD, AI, EPS, SVG, ZIP) strictly under `private/downloads/{productId}/`.

## 5. Security Rules Deployment
Deploy both rule files from this repository:
```bash
firebase deploy --only firestore:rules,storage
```
Review `firestore.rules` and `storage.rules` before accepting live traffic. Always confirm:
- Customers cannot modify `orders/{id}.status` to `paid`.
- Users cannot modify their own `role` field.
- Newsletter subscriber emails cannot be read publicly.
- Private download binaries are never exposed publicly.

## 6. Environment Variable Configuration
Copy `.env.example` to `.env` (never commit real secrets to GitHub):
- `APP_URL="https://sapatech.cloud"`
- `VITE_FIREBASE_*` (public web app config)
- `VITE_GA_MEASUREMENT_ID` (GA4 ID `G-XXXXXXXXXX`)
- `VITE_ADSENSE_CLIENT_ID` (`ca-pub-...`)
- **Server-only** (never prefix with `VITE_` or `NEXT_PUBLIC_`):
  - `FIREBASE_ADMIN_PROJECT_ID`
  - `FIREBASE_ADMIN_CLIENT_EMAIL`
  - `FIREBASE_ADMIN_PRIVATE_KEY`

## 7. GitHub Synchronization
1. Initialize or link a private/public GitHub repository.
2. Confirm `.env`, `node_modules`, and `dist` are in `.gitignore`.
3. Push your code (`main` branch).

## 8. Vercel / Cloud Deployment
- **Full-stack Node/Express (current codebase)**:
  - Build Command: `npm run build`
  - Start Command: `npm start`
  - Ensure `PORT` is read from environment (already configured in `server.ts`).
- **Next.js App Router on Vercel (optional SSR upgrade)**:
  - If you move public editorial routes (`/`, `/tutorials/[slug]`, `/category/[slug]`, `/store/[slug]`) to Next.js App Router Server Components for full static generation/SSR, reuse `src/types/models.ts`, `src/lib/utils.ts`, `firestore.rules`, `storage.rules`, and `firebase-blueprint.json` directly, and implement `/api/downloads/authorize` with `firebase-admin` + `getStorage().bucket().file(...).getSignedUrl(...)`.

## 9. Custom Domain Configuration (`sapatech.cloud`)
1. Add `sapatech.cloud` and `www.sapatech.cloud` in your host's Domains panel.
2. Configure DNS `A` / `CNAME` records per your host instructions.
3. Configure a permanent **301 redirect** from `www.sapatech.cloud` -> `https://sapatech.cloud`.

## 10. Google Search Console
1. Add a Domain property for `sapatech.cloud`.
2. Paste your DNS TXT verification token or HTML meta verification value into **Admin > Settings & SEO**.
3. Submit `https://sapatech.cloud/sitemap.xml` under **Sitemaps**.

## 11. Google Analytics 4
1. Create a GA4 Web Stream for `https://sapatech.cloud`.
2. Copy the Measurement ID (`G-XXXXXXXXXX`) into **Admin > Settings & SEO** and `VITE_GA_MEASUREMENT_ID`.
3. Disclose analytics cookies in your **Privacy Policy** (`/privacy-policy`).

## 12. Google AdSense Setup
1. Complete all **About Us**, **Contact Us**, **Privacy Policy**, **Terms**, **Disclaimer**, and **Copyright Policy** pages with real verified owner contact info.
2. Review, expand with original screenshots/examples, and publish high-value articles before submitting your AdSense application.
3. Once approved, enter your real **Publisher ID** (`pub-...`), **Ad Client ID** (`ca-pub-...`), **Slot IDs**, and `ads.txt` entry inside **Admin > AdSense**.
4. Verify `https://sapatech.cloud/ads.txt` serves your authorized seller line.
5. Ads are permanently disabled inside `/admin` and never simulated with fake clicks.
