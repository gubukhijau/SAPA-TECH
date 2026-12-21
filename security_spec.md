# SAPA TECH Security Specification

## 1. Data Invariants
1. **Identity & Roles**: Only verified authenticated users may write records (except newsletter opt-in with strict schema validation and consent flag). Self-registered user documents must initialize with `role: 'customer'`. Only `isAdmin()` may modify `role` or create/delete documents in `/admins/{uid}`.
2. **Article Editorial Access**: Public users can only read `articles` with `status == 'published'`. Authors can create drafts and edit only their own articles (`authorUid == request.auth.uid`), and cannot publish directly unless promoted to admin. Admins have full lifecycle control (`draft`, `scheduled`, `published`, `archived`, delete).
3. **Digital Store Pricing & Status**: Only admins can create, update, or delete `products`, modify prices, or toggle `status`. Public users can only read `products` where `status == 'active'`.
4. **Order & Payment Integrity**: Customers can create `orders` only for themselves (`userId == request.auth.uid`), only with initial `status == 'awaiting_payment'`, and only referencing an active existing product. Customers can never set `status` to `'paid'`, `'rejected'`, or modify `amount`. Customers can submit payment proof transitioning `'awaiting_payment' -> 'payment_submitted'` with a valid proof URL. Only admins can transition to `'paid'` or `'rejected'`.
5. **PII Isolation**: User emails, phone numbers, and order customer info in `users`, `orders`, `payments`, and `newsletters` are strictly restricted to the owning user (`userId == request.auth.uid`) or `isAdmin()`. Newsletter subscribers can never be listed publicly.
6. **Temporal & Schema Integrity**: Every create/update validates keys (`hasAll`/`hasOnly` on create, `affectedKeys().hasOnly(...)` on update), strict string `.size()` limits, valid ID regex (`^[a-zA-Z0-9_\\-]+$`), and server timestamps (`request.time`) where enforced.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. **Self-Privilege Escalation on Signup**: `POST /users/{uid}` with `{ role: "super_admin" }` -> `PERMISSION_DENIED`.
2. **Self-Role Update**: `PATCH /users/{uid}` updating `{ role: "author" }` -> `PERMISSION_DENIED`.
3. **Shadow Field Injection**: `POST /articles/{id}` with extra field `{ isFeaturedOverride: true }` -> `PERMISSION_DENIED`.
4. **ID Poisoning**: `POST /articles/<1500-char-invalid-id>` -> `PERMISSION_DENIED`.
5. **Unauthorized Draft Read**: Anonymous `GET /articles/{draftId}` where `status == 'draft'` -> `PERMISSION_DENIED`.
6. **Cross-Author Edit**: Author A `PATCH /articles/{authorBArticleId}` -> `PERMISSION_DENIED`.
7. **Order Payment Forgery**: Customer `POST /orders/{id}` with `{ status: "paid", amount: 0 }` -> `PERMISSION_DENIED`.
8. **Order Status Shortcutting**: Customer `PATCH /orders/{id}` transitioning `awaiting_payment -> paid` -> `PERMISSION_DENIED`.
9. **Terminal State Tampering**: Customer `PATCH /orders/{paidOrderId}` changing `paymentProofUrl` or `status` -> `PERMISSION_DENIED`.
10. **Product Price Tampering**: Customer `PATCH /products/{id}` setting `{ price: 0 }` -> `PERMISSION_DENIED`.
11. **Newsletter PII Scraping**: Anonymous or Customer `LIST /newsletters` -> `PERMISSION_DENIED`.
12. **Email Spoofing Admin Bypass**: Token with `email: "tutorial.cs4@gmail.com", email_verified: false` writing to `/siteSettings/general` -> `PERMISSION_DENIED`.
