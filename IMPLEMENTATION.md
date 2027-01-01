# Implementation Log: Maharaja Chinese Food Court

Single source of truth for build progress. Updated at the end of every stage.
Plan reference: MAHARAJA_APP_PLAN_V1_V2.md (sections 0-12).

## Status

| Stage | Title | Status | Date |
|---|---|---|---|
| 1 | Setup and branding | Done (build passes) | 2026-11-28 |
| 2 | Models and seed | Done (build passes; seed not yet run, needs MongoDB) | 2026-11-28 |
| 3 | Auth and roles | Done (build passes; login against DB untested) | 2026-11-28 |
| 4 | Admin inventory, add-ons | Done (build passes; untested against DB) | 2026-11-28 |
| 5 | Storefront menu | Done (build passes; needs DB to show dishes) | 2026-11-28 |
| 6 | Cart, addresses, delivery check, coupons, checkout | Done (build passes; untested against DB) | 2026-11-28 |
| 7 | Admin orders, alerts, coupons, areas, reports | Done (build passes; untested against DB and in browser) | 2026-11-28 |
| 8 | Print bill | Done (build passes; print not tested on a printer) | 2026-11-28 |
| 9 | Polish and deploy (end of V1) | Done (build passes; V1 code-complete, DB flows untested) | 2026-11-28 |
| 10 | Online payment, Razorpay (V2) | Done, 38 integration checks pass (fake keys); real Razorpay not yet tried | 2026-11-29 |
| 11 | WhatsApp notifications (V2) | Done, logic tested with fake keys; real Meta send not yet tried | 2026-11-29 |
| + | Email OTP sign-up and password reset (added after V1) | Done, tested against Atlas | 2026-11-28 |

## Open items / blockers

- DONE: `data/menu.json` generated from mahraja.pdf (68 dishes: 33 veg, 35 non-veg; ranges = Half/Full, single = Regular).
- Logo received as PDF (Downloads/logo.pdf); convert to `public/brand/logo.png` in Stage 1.
- `public/brand/alert.mp3` not in the project yet (needed Stage 7).
- "Extra Time Pass 20/-" appears on the printed menu footer, so it's likely a real add-on; still confirm.
- "Extra Time Pass 20/-": confirm meaning (seeded as disabled add-on).
- Half/Full vs Small/Large labels.
- Delivery area pincodes list.
- Needs accounts/keys: MongoDB Atlas URI, Cloudinary (Stage 4).

## Per-stage notes

### Stage 1 (done)
- Next.js 16 + React 19 + Tailwind 3 (v3 chosen for `tailwind.config.js` brand colours), next-auth v4, mongoose 9, zod 4. Scaffolded by hand in the project root (JavaScript, `@/` alias via jsconfig).
- Folder structure from plan section 4 created; pages are placeholders, API routes return 501 until their stage.
- Added: `lib/db.js`, `lib/config.js`, `lib/api.js` (ok/fail helpers), `lib/notify.js` stub, `.env.example`, shop layout (Header with logo/cart/login, Footer with address/phones), admin layout with sidebar, home page.
- Brand colours in Tailwind: `brand-black/gold/red/orange`.
- Images extracted from the PDFs: `public/brand/logo.png` (circle-cropped, transparent corners) and `public/dishes/` (soup, rice, noodle, dish-1..7). `data/menu.json` now points each dish at one of these (starters rotate dish-1..7). They are shared placeholders, not per-dish photos; admin can upload real ones in Stage 4.
- `npm run build` passes. Note: Next 16 may warn that `middleware.js` is renamed to `proxy`; handle in Stage 3.
- Still missing: `public/brand/alert.mp3` (Stage 7).

### Stage 2 (done)
- Models in `models/`: User, MenuItem, Addon, Coupon, Address, Order (V2 razorpay fields included, unused), Setting, Counter.
- `lib/billNo.js`: `getNextBillNo()` atomic via Counter (`findOneAndUpdate` + `$inc`). Models use relative imports so Node scripts can load them.
- `scripts/seed.mjs`, run with `npm run seed` (`node --env-file=.env`). Idempotent: upserts 68 dishes by slug (does not overwrite admin-edited availability/image), add-ons (Extra Time Pass disabled, Extra Gravy 20, Extra Schezwan 15, Packing 10), Setting doc with SAMPLE pincodes 410206/410208/410221 (replace in Settings), coupon WELCOME10 (10%, min 150, max 50, first order only; values are my assumption), admin user from `.env`.
- `lib/notify.js` stub already exists from Stage 1.
- Verified: models load, `npm run build` passes. The seed itself has NOT been run (no MongoDB URI yet).
- To run: copy `.env.example` to `.env`, set MONGODB_URI, ADMIN_EMAIL, ADMIN_PASSWORD, then `npm run seed`.

### Stage 3 (done)
- `lib/auth.js`: Auth.js (next-auth v4) credentials provider, login by email or phone + bcrypt compare, JWT session carrying `id` and `role`. Exports `authOptions`, `getSession`, `requireUser()`, `requireAdmin()` (each returns `{ session }` or `{ error: Response }`; use `const { error } = await requireAdmin(); if (error) return error;`).
- `lib/validators.js`: Zod schemas (register, login) and a `parse()` helper. Phone must be a 10-digit Indian mobile.
- `POST /api/auth/register`: Zod, duplicate phone/email check (409), bcrypt, role always `user`.
- `proxy.js` replaces `middleware.js` (Next 16 naming): `/admin/*` admin only; `/orders`, `/checkout`, `/profile` need login. Unauthenticated users go to `/login?callbackUrl=...`; non-admins on `/admin` go to `/`.
- UI: `/login`, `/register` (auto-login after register), `Providers` (SessionProvider + toast), Header `UserMenu` (Login / Admin, Orders, Profile, Logout).
- Verified on a production server: `/admin` and `/orders` redirect to login when logged out, `/menu` and `/login` open, register rejects bad input. Not verified: real login and admin access (needs MongoDB + seeded admin).
- Rate limiting on login/register is planned for Stage 9.

### Stage 4 (done)
- APIs: `GET/POST /api/menu` (GET public with `type`, `category`, `search` filters; POST admin, slug auto-generated and unique), `GET/PUT/DELETE /api/menu/[id]`, `PATCH /api/menu/[id]/availability` (isAvailable and/or stockCount), `GET/POST /api/addons` (public sees enabled only; admin `?all=1` sees all), `PUT/DELETE /api/addons/[id]`, `POST /api/upload` (admin, JPG/PNG/WebP up to 4 MB, Cloudinary; returns 503 if keys missing). All writes call `requireAdmin()` and validate with Zod.
- Zod schemas added in `lib/validators.js`. Add-on update uses a separate `addonUpdateSchema` with no defaults so a partial update (like the enable toggle) cannot reset other fields.
- Helpers: `lib/fetcher.js` (client `api()`), `lib/json.js` (`readJson`). In Next 16 route `params` is a Promise, so routes `await params`.
- Admin UI: Inventory table (search, veg/non-veg and category filters, availability checkbox, stock input where blank = unlimited, edit, delete), `DishForm` (variants, image upload) for `/admin/menu/new` and `/admin/menu/[id]`, Add-ons page (create, edit, enable/disable, delete, applicable type/categories).
- Not verified: anything that talks to MongoDB or Cloudinary (no credentials yet).

### Stage 5 (done)
- Home page: hero with logo, Order Now / Call / WhatsApp (`wa.me`) buttons, category tiles, Veg and Non-Veg shortcuts (`/menu?type=veg|nonveg`).
- `/menu`: All / Veg / Non-Veg toggle, category tabs, search, sort (default, price low/high, name), skeleton loading, error and empty states. Filters run client-side on the full list from `/api/menu`.
- `components/shop/DishCard.js`: image (emoji placeholder if none), veg/non-veg dot, Half/Full variant picker, add-on checkboxes (only enabled add-ons matching the dish type and category, via `addonsFor`), quantity stepper, live price. Sold out (unavailable or stock 0) shows a "Sold out" overlay and cannot be added.
- The Add button calls an `onAdd` prop; for now the menu page just shows a toast. Stage 6 replaces it with `CartContext`.
- Verified build only; dishes need MongoDB + seed to appear.

### Stage 6 (done)
- `lib/pricing.js` is the single pricing place: `resolveCart()` (loads dishes/add-ons from the DB, rejects sold-out, over-stock, unknown size, disabled or non-matching add-ons), `calcDiscount()` (percent capped by `maxDiscount`, never above subtotal), `calcTotals()` (delivery fee decided on subtotal BEFORE discount), `getSettings()` (falls back to `lib/config.js` defaults). `lib/coupons.js` `checkCoupon()` (inactive, not started, expired, below min, usage limit, per-user limit, first-order-only). `lib/delivery.js` `checkPincode()` reads live Settings.
- APIs: `POST /api/cart/price` (extra route, not in the plan: server price preview so the cart never shows browser-stored prices), `POST /api/coupons/validate`, `GET /api/delivery-check?pincode=`, `GET /api/settings` (public subset; admin PUT in Stage 7), addresses (`GET/POST`, `PUT/DELETE /[id]`; delivery flag on each; default handling), `GET/POST /api/orders`, `GET /api/orders/[id]` (own or admin; others get 404), `GET /api/orders/today`, `POST /api/orders/[id]/reorder` (extra route: maps old order to cart items; prices are NOT copied).
- `POST /api/orders`: Zod; blocks if shop closed; address must be the user's and deliverable; recomputes everything; re-validates coupon; reserves stock atomically (rolls back on failure); reserves coupon use atomically; snapshots address; assigns billNo; calls `notify('order_placed')` without blocking. Payment methods accepted: `cod`, `upi_on_delivery` (online is V2). Not transactional (works on standalone MongoDB); failures roll back stock and coupon count best-effort.
- Client: `CartContext` (localStorage; stores only item id, size, add-on ids, qty; line key = item + size + sorted add-on ids), `usePricedCart` hook, header cart badge, cart page (qty, remove, free-delivery hint, coupon box, totals, issues), checkout (saved addresses, undeliverable ones disabled with the shop message, add address inline, phone, note, COD / UPI on delivery), profile page (address CRUD, default, "Use my current location"), orders page (Today / History tabs, Reorder), tracking page (status steps, refreshes every 15 s, link to bill).
- Session now carries `phone` (prefills checkout).
- Cancel (restoring stock and coupon usage) is Stage 7. Bill page is Stage 8.
- Verified: `npm run build` only. Nothing exercised against MongoDB yet, so the whole order flow still needs a manual test once the DB is connected.

### Stage 7 (done)
- `PATCH /api/orders/[id]` (admin): allowed transitions placed→preparing→out-for-delivery→delivered, cancel from any non-final state; the transition is claimed atomically (double clicks cannot restock twice). Cancel gives stock back only to dishes that track stock, and decrements coupon `usedCount`. Delivered marks COD/UPI payments `paid`. Body `{ seen: true }` acknowledges an order.
- `GET /api/orders/new-count?since=` (admin): `{ unseen, newSince, alertsEnabled }`.
- Live orders board `/admin/orders`: 4 columns, polls every 10 s, "Enable alerts" button (unlocks audio + asks for notification permission), sound loops while any order is unacknowledged, browser notification when the count rises, title flashes "(N) New Order", new cards pulse. Acknowledge button, one-click status buttons, Cancel (confirm), link to bill. Mute switch is Settings > alertsEnabled.
- DEVIATION: the alert sound is `public/alert.wav` (generated two-tone beep), not `alert.mp3`, because no mp3 was supplied. To use your own, replace the file or change the `src` in `app/admin/orders/page.js`.
- Settings page + `PUT /api/settings` (admin; `GET ?full=1` for admin): shop open, alerts, free delivery limit, delivery fee, delivery areas (add, enable/disable, remove, duplicate check). Changes apply immediately because order and address APIs read live settings.
- Coupons admin (`GET/POST /api/coupons`, `PUT/DELETE /[id]`): create, edit, enable, delete, usage counts. Percent over 100 is rejected. Update schema has no defaults.
- Reports: `GET /api/reports/daily?date=` (extra route) feeds the daily report page (date picker, totals excluding cancelled, count by status, sales by category, top 5 dishes, coupon usage) and the dashboard (today's orders and sales, pending, out of stock).
- Customers page + `GET /api/customers` (order count and total spent exclude cancelled).
- CSV: `GET /api/export/orders?from=&to=` and `/api/export/inventory` (admin, UTF-8 BOM, formula-injection guarded). Buttons on Dashboard, Daily report and Inventory.
- `lib/dates.js`: day boundaries are in IST regardless of server timezone (also used for "today's orders").
- Verified: build passes and the new Zod schemas were run in Node. NOT verified: any API against MongoDB, and the alert sound/notifications in a real browser.

### Stage 8 (done)
- `components/bill/Bill.js`: logo, shop name, address, phones, bill no (zero-padded), date/time (IST), customer name and phone, delivery address, items table (variant, add-ons, unit price, qty, line total), subtotal, discount with coupon code, delivery, total, payment mode and status, note, "Cancelled" banner, "Thank you, visit again!". Prices come from the saved order, never recomputed.
- `components/bill/BillView.js`: loads the order and shows Print (`window.print()`) and an 80mm / A4 toggle (remembered in localStorage). It injects `@page` size (80mm auto, or A4) to match.
- Pages: `/orders/[id]/bill` (customer) and `/admin/orders/[id]/bill`. Ownership is enforced by `GET /api/orders/[id]`: another customer's bill returns "Not found"; `proxy.js` requires login (and admin for the admin page).
- Print CSS in `app/globals.css`: hides header, footer, admin sidebar and `.no-print` controls; white background; 76mm bill width for thermal.
- Verified: build passes. NOT verified: real printing on an 80mm printer or A4 (needs a browser/printer test), and the bill with live data.

### Stage 9 (done): end of V1
- Loading skeletons (`app/(shop)/loading.js`, `app/admin/loading.js`), error pages (`app/error.js`, `global-error.js`, `(shop)/error.js`), `not-found.js`; empty/loading/error states exist on every data page from earlier stages.
- SEO: title template and description, OpenGraph, favicon (logo), theme colour, `robots.js`, `sitemap.js`, menu page metadata; admin, auth, cart, checkout, orders and profile are `noindex`. Images use `next/image` (local dishes + Cloudinary allowed).
- Security review: audited every route in `app/api`. Admin routes (menu write, addons write, coupons, customers, reports, exports, upload, new-count, settings PUT, order PATCH) all call `requireAdmin()`; customer routes call `requireUser()`; every body/query is Zod-validated. Verified live: all admin APIs return 401 logged out.
- Fix found in review: dish `image` is now restricted to `/dishes/...` or `https://res.cloudinary.com/...` (an arbitrary URL would have crashed `next/image` on the storefront).
- Rate limits (`lib/rateLimit.js`, in memory, per instance on serverless): login 10/15 min per IP+account and 30/15 min per IP (message shown to user), register 5/hour per IP (verified returns 429 on the 6th), coupon validate 20/10 min per user.
- Security headers in `next.config.mjs` (nosniff, frame deny, referrer policy, permissions policy; `X-Powered-By` removed) verified.
- Bug caught and fixed during this stage: a script overwrote `app/admin/layout.js` (sidebar); restored with metadata added.
- `README.md` written: local setup, first admin tasks, Vercel + Atlas + Cloudinary deploy, security notes, known limits.
- `npm run build` passes.

## V1 status
All V1 stages are code-complete. NOT yet done: a run against a real MongoDB. Do this next: set `.env`, `npm run seed`, then walk through the section 11 test checklist of the plan (order flow, stock and coupon restore on cancel, alerts, bill printing).
- Images: set `images.unoptimized: true` in next.config.mjs (Next's image optimizer was slow / images missing on the dev machine; files are small, Cloudinary optimises uploads).


### Added after V1: Email OTP (sign-up and password reset)
- Flow: register = details (name, phone, email) -> OTP emailed -> verify -> set password -> account created and logged in. Forgot password (`/forgot-password`, link on login) = email -> OTP -> new password. Email is now REQUIRED at sign-up; existing accounts keep working.
- `models/Otp.js` (code and token stored as HMAC hashes, TTL index deletes expired docs), `lib/otp.js` (issue / verify / consume), `lib/mail.js` (nodemailer SMTP; with `SMTP_HOST` empty in development the code is printed in the terminal; in production a missing SMTP config makes sending fail with a clear error).
- APIs: `POST /api/auth/otp/send` (register: 409 if email already registered; reset: same reply whether or not the account exists), `POST /api/auth/otp/verify` (returns a one-time token), `POST /api/auth/register` (now requires the token), `POST /api/auth/reset`.
- Limits: code valid 10 min; 5 wrong tries then the code is deleted; 60 s between sends; 5 sends per hour per email; per-IP limits on send/verify/register/reset; token valid 15 min and single use; a register token cannot be used for reset.
- `User.emailVerified` added. `.env.example` gets `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`.
- Tested end to end against the real Atlas DB through the running dev server (test data removed afterwards): send, resend gap, wrong code, correct code, register, token reuse, reset flow, cross-purpose token. NOT tested: sending a real email through SMTP.
- Found while testing: `NEXTAUTH_SECRET` is NOT set in the project `.env`. It is required (login sessions and OTP hashing); set it before deploying.

### Email verification switch (`EMAIL_VERIFICATION` in .env)
- `EMAIL_VERIFICATION=true`: sign-up needs the emailed OTP (email required), forgot-password is available. `false` (the default when the key is missing): plain sign-up as before (email optional, no OTP), the "Forgot password?" link is hidden, and the OTP/reset APIs return 403 "Email verification is turned off".
- Server reads it via `lib/authConfig.js`; the pages read it from `GET /api/auth/config`, so changing `.env` needs only a server restart, not a rebuild. Register page adapts (3 steps vs 1 step); after sign-up the user is logged in with their phone number.
- Tested against Atlas through the dev server in both modes (test data removed). `.env` in this project is currently set to `true`.


### Stage 10 (done in code): Razorpay online payment
- Setup guide: `docs/PAYMENTS_AND_WHATSAPP_SETUP.md`. New env: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`. Package `razorpay` added.
- Flow: checkout creates the order (`paymentMethod: online`, `paymentStatus: pending`), then `POST /api/payments/create` creates the Razorpay order using the SAVED order total (client amount is never read), Razorpay Checkout opens, `POST /api/payments/verify` checks the HMAC signature and that the Razorpay order id is the one we stored, then marks the order paid. If the tab is closed, `POST /api/payments/webhook` (raw-body signature check, amount must match) handles `payment.captured` and `payment.failed`; a late "failed" never downgrades a paid order.
- Online orders stay hidden from the admin board, alerts, daily report, customers totals and CSV until paid (`ADMIN_VISIBLE` in `lib/orderOps.js`); at payment time the admin alert and WhatsApp "order placed" fire.
- Unpaid online orders are auto-cancelled after 30 minutes (stock and coupon released); a payment that arrives after that is refunded automatically.
- Cancelling a paid online order refunds in full BEFORE cancelling; if the refund fails the order is unchanged and the admin sees the error. `paymentStatus` becomes `refunded`. Customer tracking page has a "Pay now" retry and a refund notice; orders list shows "Payment pending" / "Refunded". Bill already shows payment status.
- `GET /api/settings` exposes `onlinePaymentEnabled`; the checkout shows the online option only when keys exist. COD and UPI on delivery are unchanged.
- Shared helpers in `lib/orderOps.js` (`releaseOrder`, `expireUnpaidOnlineOrders`, `refundPayment`, `markOrderPaid`), `lib/razorpay.js` (client, signature checks, paise), `lib/razorpayClient.js` (browser checkout).
- Note: expiry runs when the admin orders list or the alert poll is called (no cron needed).

### Stage 11 (done in code): WhatsApp notifications
- `lib/notify.js` sends approved templates through the Meta Cloud API. Events: `order_placed` (customer AND shop owner), `status_preparing`, `status_out_for_delivery`, `status_delivered`, `order_cancelled`, `payment_received`. Messages include bill no, items, total and tracking link. Template names/bodies are in the setup doc. Not configured = silently skipped.
- Never blocks an order: all errors are caught; each attempt is stored in the `notifications` collection (`models/Notification.js`: event, to, audience, status, error, waMessageId).
- `GET/POST /api/whatsapp/webhook`: verify handshake and delivery status updates (`sent` -> `delivered` -> `read`, never backwards, `failed` with reason), signature checked with `WHATSAPP_APP_SECRET`.
- Admin Settings: on/off switch per event (stored as `Setting.notifications`, updated with dotted keys so partial updates never reset others) and the last 50 messages (`GET /api/notifications`, admin only).
- New env: `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `ADMIN_WHATSAPP_NUMBER`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`, optional `WHATSAPP_TEMPLATE_LANG`, `WA_TPL_*`.

### V2 verification status (honest)
- Verified: `npm run build` passes; the signature functions (payment, webhook) and paise rounding were unit-tested in Node (9 checks pass).
- NOT verified: the integration test `scripts/test-payments.mjs` (about 35 checks: hidden-until-paid, alert count, verify/webhook edge cases, expiry, refund-failure rollback, WhatsApp failure not blocking orders, status webhook ordering, toggles) could not run because MongoDB Atlas refused the connection from this machine (probably the public IP changed; add it under Atlas > Network Access). No real Razorpay or Meta call has been made.

### Roles and making an admin
- `User.role` is `admin` or `user` (default `user`). Registration never reads a role from the client. The value `user` is kept (not renamed to `customer`) because `proxy.js` and every API check it.
- `npm run make-admin -- email@example.com` promotes an existing account to admin; add `--user` to demote (refuses to remove the last admin) and `--password NEW` to also reset the password. The first admin can still come from `npm run seed` (uses `ADMIN_EMAIL` / `ADMIN_PASSWORD`).
- Needs MongoDB reachable. Not run yet (Atlas was blocking this machine's IP when it was written); syntax and the usage message were checked.


### Testing round (2026-11-29): REAL BUG FOUND AND FIXED
- BUG: `models/Order.js` declared `type: String` inside the order item and `coupon` sub-objects. Mongoose reads a bare `type` key as the schema type keyword, so `items` was cast as an array of strings and EVERY order failed with "Could not place the order" (since Stage 6, never caught because the order flow had not been run against the database). FIX: `type: { type: String }` in both places. Other models already used the explicit form.
- `POST /api/orders` now logs the underlying error (`Order create failed:`) instead of swallowing it.
- `next.config.mjs`: `distDir` can be set with `NEXT_DIST_DIR`. Tests build and run in `.next-test` (git-ignored) so they never clash with `npm run dev`. IMPORTANT: do not run `npm run build` while `npm run dev` is running in the same folder; both write `.next` and corrupt each other (this caused misleading 500 errors from /api/auth during testing).
- Test scripts (both need a server started on :3059 as in `docs/PAYMENTS_AND_WHATSAPP_SETUP.md` section 3, built with `NEXT_DIST_DIR=.next-test`):
  - `scripts/test-orders.mjs`: 43 checks, all pass. Covers prices and delivery fee (free at the limit), client price tampering ignored, add-ons, delivery-area and shop-closed blocking (including instant pincode disable), stock reduce/sold-out/restore on cancel and no double restock, status flow and invalid transitions, customer vs admin access, coupons (cap, free delivery kept, per-user and total limits, give-back on cancel, inactive, expired, minimum), reorder.
  - `scripts/test-payments.mjs`: 38 checks, all pass (Razorpay verify/webhook/expiry/refund-failure, WhatsApp logging and status webhook, settings toggles).
  - `scripts/make-admin.mjs`: 8 checks pass (promote, demote, password reset, unknown email, short password, usage, only-admin guard).
- All tests used synthetic data on the Atlas DB and removed it afterwards; the stock/shop settings they touched were restored.
- Still NOT tested: real Razorpay and Meta calls, real email sending, Cloudinary upload, alert sound and browser notifications, bill printing, and visual checks in a browser.

### UI refresh, part 1 of 3 (global look and navigation), 2026-12-02
- Added `motion` (Framer Motion). `MotionConfig reducedMotion="user"` plus a CSS rule switch animations off when the phone's "reduce motion" setting is on.
- Poppins font (`next/font`), new Tailwind tokens: gold/red gradients, `shadow-gold`/`glow`/`card`, keyframes (shimmer, float, shine, steam, shake, marquee, glow-ring, pulse-soft). Reusable classes in `app/globals.css`: `.btn-primary`, `.btn-gold`, `.btn-ghost`, `.btn-shine`, `.card`, `.gold-text`, `.skeleton`.
- New header (`components/shop/Header.js`, client): slides in, turns into blurred glass on scroll, logo tilts on hover, sliding gold underline on the active link, avatar + Logout on desktop, Admin link for admins.
- Mobile bottom tab bar (`components/shop/MobileNav.js`): Home, Menu, Cart (with badge), Orders, Account/Login, with a sliding highlight. Cart badge pops whenever the count changes (`CartBadge`). Logout on mobile is now on the Profile page.
- Page transitions via `app/(shop)/template.js` (fade + slide up on every navigation). Shimmering skeletons for loading. Branded toasts. Redesigned footer. `components/shop/UserMenu.js` removed (merged into the header).
- Verified: production build (in `.next-test`) passes; pages return 200 (protected ones redirect) and the font loads. Not visually checked in a browser.

### Admin responsiveness (UI refresh part 3, done early), 2026-12-02
- `components/admin/AdminShell.js` (used by `app/admin/layout.js`): desktop (lg+) sticky sidebar with icons and a sliding gold highlight; phones/tablets get a top bar (page title, hamburger, "Live" shortcut) and a slide-in drawer menu that closes on navigation and locks page scroll. Includes "View shop" and Logout. Pages fade in on navigation.
- `components/admin/ui.js`: shared `PageHeader`, animated `Toggle` switch (replaces small checkboxes, easier to tap), `VegDot`, `MobileCard`, `Empty`, `ListSkeleton`, `field` input style, `itemMotion` (staggered fade-up).
- Inventory and Customers: card list on phones, table on md+ (with dish thumbnails, sticky-friendly filters stacked in a grid). Customers gained sorting (newest, top spenders, most orders) and email search.
- Add-ons: form in a responsive grid, category chips instead of checkboxes, cards grid.
- Coupons: labelled form (2 columns on phones, 4 on desktop), coupons as ticket-style cards with an animated usage bar and expired badge. The label helper is defined at module level so inputs keep focus while typing.
- Live orders: on phones/tablets a status tab bar (sliding highlight, counts, orange count when there are unacknowledged orders) shows one column at a time (2 cards per row on tablets); 4 columns on xl. Cards animate in, move between columns and slide out; new orders glow. `OrderCard` has larger thumb-friendly buttons, tap-to-call phone, payment badge.
- Dashboard: greeting, count-up numbers, warning glow on pending/out-of-stock, top-dishes bars.
- Settings: two-column on desktop, switches with descriptions, animated delivery-area list, status chips for WhatsApp/payment, sticky Save bar on phones.
- Verified: production build passes; logged in as admin on a test server and every admin page returned 200 with the new shell and no errors. Not visually checked in a browser.

### Add-ons removed (owner's request), 2026-12-02
- Removed completely from the app: admin Add-ons page and sidebar link, `/api/addons` routes, `models/Addon.js`, `addonSchema`/`addonUpdateSchema`, add-on checkboxes on dish cards, add-ons in cart/checkout/reorder, and the seed entries (Extra Gravy, Extra Schezwan, Packing, Extra Time Pass).
- Cart line key is now dish + size. Carts saved in the browser before this change are cleaned on load (add-ons dropped, duplicate lines merged).
- The server ignores any `addonIds` a browser still sends (Zod strips unknown keys), so nothing can be charged for an add-on.
- Kept on purpose: the `addons` field on saved orders, so old orders that had add-ons still show them on the bill, tracking page, admin order card and CSV. The `addons` collection in MongoDB was not deleted (unused now; can be dropped by hand).

## Dish images
- Each dish now has its own photo: `public/dishes/<slug>.jpg`, downloaded from Openverse (CC licensed). Sources and licenses are listed in `public/dishes/CREDITS.txt`.
- `scripts/fetch-dish-images.mjs` downloads the images and updates `data/menu.json`. `scripts/sync-dish-images.mjs` writes the new images to the DB, but only for items still using an old placeholder.
- Still on the generic image: veg-veg-paneer-noodle and veg-veg-manchurian-noodle (the image host rate-limited the download).

### Animated background, 2026-12-02
- `components/ui/AnimatedBackground.js` replaces the flat black on the shop, login/register and admin pages. Layers: warm dark gradient base, a very dim blurred noodle photo (shop only), three drifting gold/red/orange glows (`animate-blob`), a faint Chinese lattice pattern sliding slowly (`bg-lattice`, `animate-pan-slow`), rising gold embers (`animate-ember`), and a vignette that darkens the edges so text stays readable.
- Pure CSS, fixed positions (no hydration mismatch), stops under "reduce motion", has `no-print` so bills print clean. Admin uses a calmer variant (fewer embers, lower glow).
- Header is now see-through until you scroll; footer, auth card and admin sidebar are semi-transparent with blur so the background shows behind them.
- To tune: brightness is the `opacity-[...]` values in that file (glows, photo, lattice); the photo is `/dishes/noodle.jpeg`.
- Verified: build passes, keyframes/pattern compiled, pages return 200 with the background, image is served. Not checked by eye.

### Dine-in and takeaway (Option A: staff use the same menu/cart), 2026-12-03
- Flow: Admin > **Tables** > tap a free table > guests (+ optional name/phone) > the normal menu opens with a gold "Dine-in · Table T4 · 3 guests" banner > Cart > Continue > **Send to kitchen**. "Add items" on an occupied table repeats this as round 2, 3... "New takeaway" is the same without a table. **Settle bill** (Cash / UPI / Card) closes the bill and frees the table. Bills print with the existing bill page; kitchen slips (KOT, per round, no prices) at `/admin/orders/[id]/kot`.
- Data: `Order.orderType` (`delivery` default, `dine_in`, `takeaway`), `tableNo`, `guests`, `customerName`, `createdBy`, `rounds`, item `round`; `user` is now optional (null for walk-ins) and `phone` optional. New statuses `served` (takeaway shows it as "Ready") and `completed` (bill settled). Payment methods `cash`, `upi`, `card`, and `pending` until settled. `Setting.tables` (default T1-T8, editable in Settings).
- APIs (all admin-only): `POST /api/orders/counter` (prices from DB, no delivery fee, no coupon, table must exist and be free, works even when online ordering is closed, no new-order alarm), `POST /api/orders/[id]/items` (next round, back to "preparing", guarded against a bill settled meanwhile), `GET /api/tables` (tables with running order, open takeaways, orphan tables). `PATCH /api/orders/[id]`: transitions now depend on order type (`lib/orderOps.js` `nextStatuses`); `completed` requires `paymentMethod` cash/upi/card and marks paid; dine-in/takeaway can be settled from any open status. Stock reservation shared in `reserveStock()`.
- Live board shows every order: columns New / Preparing / Served-On the way / Done today, with Dine-in (table, guests) and Takeaway badges, round markers, KOT link, "Settle bill on Tables".
- Reports: daily report "Online vs shop" (delivery / dine-in / takeaway sales and counts), guests served, average per guest; dashboard tiles "Dine-in guests today" and "Tables occupied now"; CSV adds Type, Table, Guests. WhatsApp is never sent for dine-in/takeaway.
- Not included (by choice): coupons and manual discount for counter orders, GST, QR self-ordering (Option B, later).
- Tests: `scripts/test-dinein.mjs` 44 checks pass; re-ran `test-orders.mjs` (43) and `test-payments.mjs` (38): all pass. Admin pages (Tables, KOT, board, report, settings) and menu/cart/checkout load without errors as admin. Not checked by eye or on a printer.
- Fix: `POST /api/orders` now answers "Address not found" (400) for a malformed address id instead of crashing with a 500 (found in the test server log).

### Dine-in / takeaway REVERTED (owner's request), 2026-12-03
- Everything from the "Dine-in and takeaway" section above was removed: Tables page, KOT page, `/api/orders/counter`, `/api/orders/[id]/items`, `/api/tables`, CounterBanner/CounterCheckout, cart counter mode, dine-in statuses/payment modes/fields on `Order`, `Setting.tables`, report/dashboard/CSV additions, the Tables sidebar link, `scripts/test-dinein.mjs`. Files were restored by hand to their pre-dine-in content (no git history). `Order.user` and `Order.phone` are required again.
- Kept: the unrelated fix for a malformed address id in `POST /api/orders`.
- Database: the `tables` field written into the Settings record by the test run was removed. One real dine-in order the owner created through the UI (bill #45, table T2, ₹120, paid) was deleted at the owner's request.
- Verified after the revert: build passes, `test-orders.mjs` 43/43 and `test-payments.mjs` 38/38 pass, dine-in routes are gone.

### Customer takeaway (pickup from the shop) + free delivery, 2026-12-10
- Customers choose **Home delivery** or **Takeaway** with a switch on the cart and checkout pages (`components/shop/OrderTypeToggle.js`, kept in `CartContext.orderType`, saved in the browser).
- Takeaway: no address, no delivery fee, no delivery-area check; shows shop address, Google Maps link (`SHOP.mapsUrl`) and phone; pickup time "As soon as possible" / 30 / 45 / 60 min; payment "Pay at the shop" or online (Razorpay, if configured). No minimum order. Shop-closed still blocks it.
- Order model: `orderType` (`delivery` default, `takeaway`), `pickupInMinutes`, `pickupAt`; new statuses `ready` (ready for pickup) and `picked-up`; payment method `pay_at_shop`. Old orders without a type count as delivery.
- Server: `orderCreateSchema` validates per type (delivery needs an address and COD/UPI on delivery/online; takeaway needs pay at shop/online and a pickup time of 0/30/45/60). `calcTotals(..., orderType)` never charges takeaway a delivery fee; `/api/cart/price` takes `orderType` and returns `deliveryFeeSetting`. Status flow per type: takeaway placed > preparing > ready > picked-up (picked-up marks pay-at-shop as paid). WhatsApp event `status_ready_for_pickup` (new template `order_ready_for_pickup`, toggle in Settings); no message on picked-up.
- Screens: tracking page shows pickup steps, pickup time, and a green "Ready for pickup" panel with the map link; orders list marks takeaway; admin board shows a Takeaway badge and pickup time, "Ready for pickup" / "Mark picked up" buttons (columns: Placed, Preparing, On the way / Ready, Done today); bill prints "TAKEAWAY" without address/delivery line; daily report "Delivery vs takeaway"; CSV gains a Type column and pickup time; pending count includes "ready".
- Free delivery: the delivery fee in Settings was changed from ₹30 to ₹0 at the owner's request (change it back in Admin > Settings any time). The "add ₹X more for free delivery" hint only appears when a fee is set. Home page and footer read the live setting (`lib/deliveryText.js`, refreshed every 60 s, falls back to config if the DB is down); SEO descriptions no longer mention ₹250.
- Tests: `scripts/test-orders.mjs` now 62 checks (19 new for takeaway: no address, pickup saved, never a delivery fee even when one is set, cart preview, payment rules, pickup times, shop closed, status flow, paid on pickup, report split, CSV); all pass. `test-payments.mjs` 38/38 pass.

### Code review fixes (independent backend + frontend review), 2026-12-10
Backend:
- Declined-card online orders (`paymentStatus: failed`) now expire after 30 min like unpaid ones, releasing stock and coupon (`expireUnpaidOnlineOrders`).
- Cancelling a paid online order: the order is locked (`refundInProgress`) before refunding, every other status change honours the lock, failure unlocks and leaves the order unchanged; refunds send a `receipt` so repeats are recognisable.
- A failed automatic refund (payment arrived after expiry) sets `refundPending` + `refundError`; such orders are visible to admin (`ADMIN_VISIBLE`), listed on the dashboard and retryable (`GET/POST /api/payments/refund-retry`, locked against double clicks).
- `requireUser`/`requireAdmin` re-read the account from the DB on every call: a demoted admin gets 403 and a deleted account 401 immediately (the token alone is no longer trusted for the role).
- Per-customer coupon limit is race-safe: new `CouponUse` collection with a unique (coupon, user, slot) index, claimed at order time and released on cancel/expiry/failure. First-order-only counts as a limit of 1. Orders store `coupon.id`, so renaming a coupon keeps counts correct.
- WhatsApp sends use `after()` from next/server (`notifyLater`) so Vercel does not cut them off.
- Coupon edit validates the merged result (percent <= 100 even if only `value` is sent). Online payment refused when the total is below ₹1. Dish edit (`PUT /api/menu/[id]`) no longer touches stock (edited only from the Inventory list). Impossible dates (2026-13-45, 2026-02-30) fall back to today instead of a 500. Address edit checks ownership first and keeps the default unless another address is made default (`addressUpdateSchema`). OTP attempts counted atomically before comparing. CSV also neutralises a leading tab/CR. Rate-limit IP prefers `x-vercel-forwarded-for` / `x-real-ip`. Indexes on `razorpayOrderId` and the expiry sweep fields.
Frontend:
- Profile: each address opens its own form (`key`), Edit buttons hidden while a form is open (fixes saving one address over another).
- Coupon rejection message now stays visible (`couponNotice` in `usePricedCart`); price-loading errors show with a Try again button on cart and checkout.
- Checkout: shows why "Place order" is disabled (sold-out item, closed, no/undeliverable address, bad phone), blocks double taps (ref guard), empties the cart only after the payment step. Cart "Proceed" is a real disabled button.
- Tracking page keeps the order on screen if a refresh fails and stops polling when the order is finished. My Orders ignores stale tab responses and shows an error with retry instead of loading forever. Register checks the auto-login result.
- Live board: "alerts on" remembered per browser tab (sessionStorage); if the browser blocks the sound after a reload, a large "Order sound is OFF" banner returns; Bill opens in a new tab so the board stays open.
- Dashboard: "Refunds needing attention" panel with Retry. Dish edit form hides stock (edit it on Inventory).
- Bigger tap targets (cart and dish +/-, Add, Remove), aria-labels on search, sort, coupon, phone, note; admin drawer closes on Escape, focuses its close button, is a labelled dialog.
Tests: new `scripts/test-review-fixes.mjs` 35 checks + 6 unit checks (CSV, dates, client IP) pass; `test-orders.mjs` 62/62 and `test-payments.mjs` 38/38 pass; all customer, admin and auth pages load without errors.
Not done (listed as later ideas): cron for expiry, "shop opens at", sticky mobile checkout bar, accept & print, reorder on tracking page, 8-character passwords, settings caching.

### UI refresh, part 2 of 3 (customer page animations), 2026-12-10
- Home (`app/(shop)/page.js`, `components/shop/HomeHero.js`, `DishMarquee.js`): logo springs in and floats with rising steam, headline "Hot. Fresh. Wok-tossed." appears word by word, pulsing delivery-promise pill, shining Order Now button; endless strip of round dish photos (pauses on hover); category tiles with photos that pop in on scroll and zoom on hover; Veg / Non-Veg tiles; takeaway call-out. `components/ui/Reveal.js` = fade-up-on-scroll wrapper.
- Menu: filter bar sticks under the header (glass blur); Veg / Non-Veg / All switch with a sliding coloured highlight; category tabs with a gliding gold underline; cards animate in, re-flow smoothly when filtering (layout animation), empty state with "Clear filters". Dish card: lifts on hover with photo zoom, veg dot and category badge on the photo, "Sold out" stamp, Half/Full switch with sliding highlight, price ticks when size/qty change, Add button turns green "✓ Added" and the dish photo flies to the cart icon (`lib/flyToCart.js`, Web Animations API; header icon on desktop, bottom-bar icon on phones; skipped with reduce-motion).
- Cart: items slide in/out, quantity and line totals tick, animated free-delivery progress bar (only when a delivery fee is set), coupon applied pops with "you save ₹X", wrong code shakes, animated empty state, phones get a fixed Total + Checkout bar above the bottom tabs.
- Checkout: selected address glows; Pay / Place order bar fixed above the bottom tabs on phones with a spinner while placing; full-screen "Order placed!" celebration (drawn tick + confetti, `components/shop/OrderSuccess.js`) for 1.7 s before the tracking page (not shown if an online payment was not completed).
- Tracking: animated gold progress line between steps, steps pop in, current step pulses.
- Auth: card springs in (`components/ui/AuthCard.js`); OTP is 6 boxes with auto-advance, Backspace/arrow navigation, paste-to-fill, shake + clear on a wrong code.
- All animations respect "reduce motion" (MotionConfig + CSS rule + flyToCart check). No API or business-logic change.
- Verified: build passes; customer and auth pages load without errors; test-orders 62/62, test-payments 38/38, test-review-fixes 35/35. Not checked by eye.

### Kitchen Stock (raw-material inventory), 2026-12-10
- New admin section **Kitchen Stock** (`/admin/stock`, sidebar after Inventory). Items: name (unique, case-insensitive via `nameKey`), category (Meat & Eggs, Vegetables, Rice & Noodles, Sauces & Spices, Oil, Packaging, Other), unit (kg, g, litre, ml, pcs, packet, box), quantity (3 decimals), low-stock alert level, cost per unit (last purchase price), supplier name/phone, notes. Constants and the 31-item starter list live in `lib/stock.js`.
- Full CRUD: add (with optional opening stock, recorded as the first history entry), edit details (quantity is NOT editable here), delete = real delete if no history, otherwise **archive** (kept for records; "Archived" filter; Restore).
- Stock changes only through movements (`models/StockMovement.js`, `lib/stockOps.js` `applyMovement`): **Purchase** (+qty, remembers price, records total cost), **Use** and **Wastage** (-qty, never below 0), **Adjust** (set to the counted quantity, records the difference). Each update is one atomic MongoDB pipeline update with rounding to 3 decimals; if the history entry cannot be saved the stock change is undone. History shows who, when, change, stock after, cost, note.
- APIs (admin only, Zod): `GET/POST /api/stock` (filters search, category, low=1, archived=1; returns items + summary), `GET/PUT/DELETE /api/stock/[id]`, `POST /api/stock/[id]/movements`, `GET /api/stock/movements?from&to&type`, `POST /api/stock/starter` (adds missing starter items, safe to repeat), `GET /api/export/stock` (stock CSV) and `?history=1&from&to` (movement CSV).
- Page: tiles (items, low/out, stock value, bought this month), search + category + "Low only" + "Archived" filters, cards on phones / table on desktop with coloured stock bars and LOW/OUT badges, pop-ups for add/edit, purchase/use/wastage/adjust (live "after this" preview, blocks going below 0) and history. Reusable `components/admin/Modal.js`. Dashboard shows a "Kitchen stock running low" card. `scripts/seed.mjs` also adds the starter list.
- Data: the 31 starter items were added to the database (quantity 0) as agreed; fill in amounts with Adjust or Purchase.
- Not included: automatic deduction from recipes when dishes sell (possible later step).
- Tests: `scripts/test-stock.mjs` 36 checks pass (access, create, duplicates, validation, purchase/use/wastage/adjust, decimals, 10 parallel uses never below 0, low list, summary, filters, edit cannot change quantity, history, archive/restore/delete, CSVs, starter idempotent). Other suites still pass: orders 62, payments 38, review fixes 35.

### Fix: home category tiles now filter the menu, 2026-12-11
- Bug: Starters / Soups / Rice / Noodles tiles on the home page all opened `/menu` unfiltered.
- Fix: tiles link to `/menu?category=<name>`; the menu page reads `category` (and `type`) from the address on load and whenever the address changes. Verified: build passes and the home page renders the 4 category links plus the veg / non-veg links.

### Fix: "Use my current location" now fills the address, 2026-12-11
- Before: the button only stored latitude/longitude; the address and pincode stayed empty.
- Now: the browser location is sent to our own `GET /api/geocode?lat&lng` (logged-in customers only, Zod, 10 lookups / 10 min per customer), which asks OpenStreetMap Nominatim (free, no key; identified with an app User-Agent as their policy asks) and returns `{ line, area, pincode }` (`lib/geocode.js`). The form fills the address line and pincode, asks before replacing an address the customer already typed, shows "Finding your address..." while working, and tells the customer to add their flat/house number.
- Clear messages when permission is denied, when the lookup fails, and when the page is not https (browsers only give location on https:// or localhost, so it will not work when testing on a phone through the http://10.x.x.x network address; it works on localhost and after deploying with https).
- Verified: build passes; logged-out 401, bad coordinates refused; a Kalamboli point returned "D Mart Road, Kalamboli, Panvel" + 410218, a Panvel point returned 410206.

### Real dish photos (from the owner), 2026-12-12
- 19 photos from the owner's folder were centre-cropped to the 4:3 shape the dish cards use, shrunk to at most 800x600 (small ones are never enlarged, to avoid blur) and saved as WebP (9-109 KB each) in `public/dishes/menu/<dish-slug>.webp`.
- Matched dishes: Chicken Chilly Dry, Chicken Chilly Gravy, Chicken Chinese Bhel, Chicken Crispy, Chicken Garlic, Chicken Hongkong, Chicken Manchow Soup, Chicken Triple Rice, Veg Manchurian Dry, Manchurian Gravy, Paneer Chilly Dry, Paneer Chilli Gravy, Paneer Crispy, Hot Chinese Bhel, Veg Crispy, Chilli Potato, Crispy Babycorn, Veg Manchow Soup, Veg Singapore Rice. The other 49 dishes keep the placeholder photos.
- Updated in the database (only where the dish still had a placeholder image) and in `data/menu.json` (for a fresh seed). Home page scrolling strip and the Starters / Soups / Rice tiles now use these photos; Noodles keeps the noodle photo from the printed menu.
- Notes: "Non Veg Triple Rice" was matched to Chicken Triple Rice. The Veg Manchow Soup source is only 225x225 px (looks soft on large screens). Two photos carry website watermarks (Manchurian Dry, Paneer Chilly Dry); photos copied from websites may be copyrighted, so the shop's own photos are safer for the live site.
- Verified: build passes, the menu API returns the new paths for 19 dishes, images serve as image/webp, the home page uses 10 of them.

### Photo importer + 11 more rice photos, 2026-12-12
- New `npm run import-photos -- "<folder>" [--dry] [--force]` (`scripts/import-dish-photos.mjs`, uses sharp from Next): matches every photo file name to a dish name (case, punctuation and word order ignored; chilly/chilli, hong kong/hongkong, lollypop/lollipop, noodles/noodle treated alike; "Non Veg X" = "Chicken X"; "Dry Manchurian" = "Manchurian Dry"), smart-crops to 4:3 keeping the food (`attention` strategy), max 800x600 without enlarging, WebP q82 to `public/dishes/menu/<slug>.webp`, and updates the database and `data/menu.json`. If two files match one dish, the exact name wins, then the newest. Photos uploaded in admin (Cloudinary) are kept unless `--force`. `--dry` only lists the matches; unmatched files are listed so they can be renamed.
- Run on the owner's folder: 30 photos -> 29 dishes. New: Chicken Combination, Fried, Garlic, Hong Kong, Lollipop, Malaysian, Manchurian, Packing, Singapore, Thousand and Triple Rice. Chicken Triple Rice now uses "Chicken Triple Rice.webp" (the earlier "Non Veg Triple Rice.jpg" is ignored as an older alias). 29 of 68 dishes now have their own photo.

### 16 noodle photos imported, 2026-12-13
- Imported with `npm run import-photos` from the owner's folder (46 photos -> 45 dishes, no unmatched files): Veg and Chicken Fried, Schezwan, Triple, Hong Kong, Malaysian, Garlic and Manchurian Noodle, Veg Singapore Noodle, Veg Paneer Noodle. 45 of 68 dishes now have their own photo.
- Checked by eye (contact sheet) and for duplicates: Chicken Hong Kong Noodle and Veg Hongkong Noodle are the same picture; Chicken Malaysian Noodle carries a "SWASTHI'S RECIPES" watermark.
- Still needed (23): Chicken Singapore/Packing/Lollipop Noodle; 10 Veg rice dishes (all except Singapore); Chicken Schezwan Rice; 6 soups (hot & sour, noodle, garlic; veg and chicken); Chicken Lollypop Oil Fry, Chicken Lollypop Masala, Chicken 65.

### Dine-in Billing (counter billing for guests eating at the shop), 2026-12-14
- Admin > **Dine-in Billing** (`/admin/dine`): open a bill ("Table 3" or a name; guests, customer name and phone optional), tap dishes to add them one by one (Half/Full buttons, a badge shows how many are on the bill), change quantities with - / +, remove with x. Several open bills at once, shown as tabs (an orange dot = dishes not yet sent to the kitchen). Phones: Dishes / Bill tabs. Bills refresh every 20 s so two staff see each other's changes.
- Optional discount (% or ₹, never above the subtotal), note for the kitchen, edit details. **Kitchen** button prints a kitchen slip (KOT) with only the dishes added since the last slip (`/admin/dine/[id]/kot`, prints itself). **Checkout & Print bill**: choose Cash / UPI / Card, the bill is closed and opens in the normal bill layout (80mm / A4) with the print dialog (`/admin/dine/[id]/bill?print=1`). Preview opens the bill before checkout. **Cancel bill** needs a reason (works on open or paid bills; stock is given back). "Today's bills" lists paid and cancelled bills with reprint links.
- Separate model `models/DineBill.js` (online orders untouched): bill number from the shared series, items with menu price snapshot and `kotQty`, KOT history, subtotal / discount / total, status open / paid / cancelled, payment method, who opened/closed, cancel reason. `optimisticConcurrency` so simultaneous edits get "try again" instead of losing an update. Logic in `lib/dine.js` (prices from the database, sold-out/unknown size refused, dish stock taken and given back atomically, totals recalculated).
- APIs (admin only, Zod): `GET/POST /api/dine` (open bills; `?closed=1&date=` closed that day), `GET/PATCH /api/dine/[id]`, `POST /api/dine/[id]/items` (set qty, 0 removes), `/checkout`, `/cancel`, `/kot`.
- Reports: paid dine-in bills count in the daily report (sales, order count, sales by category, top dishes, a Dine-in figure next to Delivery / Takeaway) and in the dashboard's today numbers; cancelled ones do not. Orders CSV includes dine-in rows (type "Dine-in", table in the last column). Bill layout shows "DINE-IN · Table 3 · 3 guests"; payment labels Cash / UPI / Card.
- Tests: `scripts/test-dine.mjs` 43 checks pass (access, create, duplicate open name, menu prices, sizes as separate lines, remove, unknown dish/size, sold out, stock take/give back, discount incl. cap, KOT only new dishes, parallel adds never lost, checkout rules, locked after payment, open/closed lists, report + CSV, cancel with reason restores stock and leaves sales).

## Shop open/closed quick switch
- `components/admin/ShopToggle.js`: on/off pill in the admin sidebar (desktop) and top bar (phone). Uses the existing `shopOpen` setting via PUT /api/settings (admin-only, Zod). Asks to confirm before closing. Same switch as Settings → "Shop is open".
- 2026-12-15: delivery fee set back to ₹30, free home delivery on orders of ₹250 and above (Settings in DB). Takeaway stays free.

## Dine-in: table floor + styled pop-ups (2026-12-16)
- Problem: bills were only shown as a row of tabs and the page auto-selected the first bill, so staff could not easily get to "Table 2" or start an order on a specific table.
- Table floor on `/admin/dine`: tiles for Table 1..N (`Setting.tableCount`, default 10, 1-100, editable in Admin > Settings) plus tiles for any other running bill (e.g. "Parcel"). Free = grey, occupied = gold with total and item count, active = gold gradient, orange dot = dishes not yet sent to the kitchen. Tap a free table: a bill "Table N" opens at once (server still blocks a second open bill with the same name; on that error the list reloads). Tap an occupied table: its bill is selected. No bill is auto-selected any more. "+ Other order" opens a named bill without a table number.
- Pop-ups: `sweetalert2` via `lib/popup.js` (`confirmPopup`, `promptPopup`; dark + gold; titles are plain text). Used for checkout, cancel bill (reason prompt; the old cancel modal was removed), removing a dish already sent to the kitchen, closing the shop, and the admin deletes / cancel order.
- Build passes. Integration tests could not run: MongoDB Atlas timed out from this machine at test time.
- 2026-12-16: Card removed from dine-in payment (Cash / UPI only; server rejects card). Old card bills still display.
- 2026-12-19: Checkout no longer asks for a phone; it shows the account number with "Use another number". Server falls back to the account phone when none is sent. Admin order card shows the phone larger (tap to call) and the account number too if the customer used a different one.
- 2026-12-19: Bill numbers restart at #1 every day (IST). Counter key `billNo-YYYY-MM-DD` in `lib/billNo.js`, shared by online orders and dine-in bills; old unique indexes on billNo dropped (also dropped automatically once per server start); Razorpay receipt now `order-<id>`. Guests field removed from dine-in (model, validators, APIs, page, bill, KOT, CSV) and unset in the DB (5 bills). Tests: dine 43, orders 62, payments 38, review-fixes 35 all pass.

## Bill picture (80 mm JPG) on WhatsApp (2026-12-25)
- `lib/receiptImage.js`: draws a bill as a 576 px wide JPG (80 mm thermal look) with next/og + sharp, for online orders and dine-in bills.
- `GET /api/orders/[id]/receipt` (owner or admin) and `GET /api/dine/[id]/receipt` (admin); `?download=1` saves the file.
- Direct send, no setup (`lib/shareBill.js`): "📲 WhatsApp / Send bill" buttons on the bill page (online + dine-in), the admin order card and Today's dine-in bills. Phone/tablet: share sheet with the JPG attached. Computer: JPG is saved and the customer's chat opens on wa.me with a message typed in; staff attach the picture.
- Automatic send (needs WhatsApp Business keys + approved template `bill_receipt` with an IMAGE header, body "Hi {{1}}, thank you for choosing Maharaja Chinese Food Court. Your bill no {{2}} for Rs {{3}} is attached. Visit again!"): dine-in checkout with a phone, online order delivered / picked up. Uploads the JPG to WhatsApp media, then sends the template. Switch: Settings > notifications > Bill picture. `POST /api/dine/[id]/send-bill` (admin) resends via the API.
- 2026-12-25: `.env` switch `WHATSAPP_SEND_BILL_IMAGE` (true/false, default false) for the automatic bill picture via the API (dine checkout, delivered / picked up, send-bill route). The 📲 button is not affected.

## Sign-up: birthdate, strict email, strong + confirm password, new-customer alert (2026-12-25)
- Register needs date of birth (real date, age 5-110; `User.birthDate`). Email must look real (`EMAIL_RE`: name@domain.tld). Password rules (register + reset): 8+ chars, lowercase, uppercase, number, special; `confirmPassword` must match (checked on the server too). Login is unchanged, so old passwords still work.
- `components/ui/PasswordFields.js`: password + confirm with show/hide, live checklist and match message (register and forgot-password pages).
- New customers get `adminSeen: false`. `GET /api/customers/new` (admin) lists them; `POST` marks all seen. `components/admin/useNewCustomers.js` polls every 30 s: SweetAlert popup once per new customer (name, phone, email, birthday, "View customers"), red "N new" badge on Customers in the side menu (dot on the phone menu button). Opening Customers clears it. Customers page shows Birthdate and a NEW tag.
- Test: `scripts/test-register.mjs` (16 checks; server needs EMAIL_VERIFICATION=false). Orders 62 and dine 43 still pass.
- 2026-12-25: Customers page: "📞 Call" button appears when hovering a row (always shown on phones). Order card: green "📞 Call customer" button with the other actions (tel: link).
- 2026-12-25: Daily report filters: Today / Yesterday / Last 7 days / Last 30 days / Custom (From - To). `GET /api/reports/daily?from&to` (IST, inclusive, max 366 days, checked on the server via `periodRange` in lib/dates.js); `?date=` still works for the dashboard. Adds `byDay` (orders + sales per day) shown as a day-by-day bar list for periods. CSV download follows the chosen period.
- 2026-12-25: Bug: dish switched Available but stock 0 still showed Sold out (Chicken 65). Inventory now asks to remove the stock limit when switching on a dish with 0 left. Chicken 65 stock reset to unlimited in the DB.
- 2026-12-25: Name, phone, email and date of birth are all required at sign-up (email also when EMAIL_VERIFICATION=false); fields marked with *. test-register: 19 checks.

## Customer end-to-end test + fixes (2026-12-26)
- Fixed: sign-up could get stuck on step 3 (phone already registered / name too short only failed at the end, with no way back). New `POST /api/auth/check-signup` (rate-limited, Zod) checks phone + email at step 1; step 3 has "← Edit details"; any non-password error returns to step 1; name length checked on the page.
- Fixed: bill picture route returned a bare 500 if drawing failed (now a clear error); JPG link hidden for cancelled and unpaid online orders.
- Fixed: checkout sent the phone saved in the login token, which could be out of date; now it sends nothing unless "Use another number" is used, so the server uses the account's current phone.
- Fixed: a pending unpaid online order blocked first-order coupons.
- Fixed: `GET /api/orders?status=` now only accepts real statuses.
- New `scripts/test-customer-e2e.mjs` (64 checks: pages, sign-up, login, addresses, delivery fee rule, takeaway, coupons, sold out / stock, server totals, my orders, tracking, bill JPG, privacy between customers). All suites: e2e 64, register 19, orders 62, payments 38, review-fixes 35, stock 36, dine 43 = 297 checks pass.

## Razorpay removed (2026-12-26)
- Online payment is gone. Payment options: cash or UPI on delivery (delivery orders), or pay at the shop (takeaway). The `online` value is refused by the order API.
- Deleted: `lib/razorpay.js`, `lib/razorpayClient.js`, `app/api/payments/*` (create, verify, webhook, refund-retry), `scripts/test-payments.mjs`, the `razorpay` package, and the `RAZORPAY_*` keys in `.env.example`.
- Also removed: the expiry sweep for unpaid online orders, auto-refund on cancel, the admin "Refunds needing attention" panel, the Pay now buttons, the settings badge for `onlinePaymentEnabled`, and the `payment_received` WhatsApp event.
- History kept: Order still has `online` and the `razorpay*`/refund fields, so past orders show as before. Old unpaid online orders stay hidden from the admin.
- `docs/PAYMENTS_AND_WHATSAPP_SETUP.md` was replaced by `docs/WHATSAPP_SETUP.md`. Deleted 51 dish images that nothing used (checked against code, `menu.json` and the DB) and the 282 MB `.next-test/` build folder. `npm run build` passes.

## Admin end-to-end test (2026-12-26)
- New `scripts/test-admin-e2e.mjs` (78 checks): every admin page loads for admin and is blocked for customers / logged out; customer blocked from admin APIs; shop open/closed switch stops orders; settings validation (table count, negative fee, duplicate pincode); inventory add / edit price (customer price follows) / switch off / stock / delete (old orders keep the dish name); coupons (create, duplicate, >100%, 10% applied); live orders show customer phone; status flow and wrong jumps refused (takeaway and delivery); picked-up marks pay-at-shop paid; cancel restores stock, double cancel refused; bill JPG + bill page; reports today / last 7 days / reversed dates; CSV with today's order, blocked for customers; customers list with birthdate.
- Fixed (minor): new-customer popup was remembered as shown before it actually opened; now saved in `didOpen`.
- Ran on the code after "Razorpay removed": admin-e2e 78, customer-e2e 64, register 19, orders 62, review-fixes 23, stock 36, dine 43 = 325 checks pass. `.next-test/` deleted again after testing.

## Forgot password (2026-12-27)
- Login: after a failed login an orange box "Wrong password? ... 🔑 Reset my password" appears; the link pre-fills what was typed (`/forgot-password?id=`). A plain "Forgot password?" link is always shown.
- New `.env` switch `PASSWORD_RESET_EMAIL` (true/false), separate from `EMAIL_VERIFICATION`; reset is on if either is true (`passwordResetOn` in lib/authConfig.js). `/api/auth/config` returns `passwordReset`.
- Reset by email OR phone: otp send / verify / reset resolve the account (`resetEmailFor`) and the code always goes to the email saved on the account; the page shows it masked (vi*****@gmail.com). Unknown accounts get the same calm reply and nothing is sent. Code 10 min, limited tries, single-use token (unchanged).
- When reset is off: the page shows "📞 Call shop" and "💬 WhatsApp" buttons.
- Added empty SMTP_* / MAIL_FROM lines to `.env`. Test: `scripts/test-forgot-password.mjs` (17 checks; server with PASSWORD_RESET_EMAIL=true, no SMTP, NEXTAUTH_SECRET=testsecretxyz). Register 19 and customer e2e 64 still pass.

## Images optimized (2026-12-27)
- `scripts/optimize-images.mjs` converted every dish photo to WebP (max width 800px, quality 72) and updated the paths in `menu.json`, the code and the DB, including the image paths saved on past orders. `public/dishes` went from 37.8 MB to 2.7 MB. The logo went from 203 KB to 19 KB.
- Any new photo added to `public/dishes`: run the script again. Images uploaded through the admin panel go to Cloudinary, which shrinks them itself.

## Delivery config file (2026-12-27)
- `lib/deliveryConfig.js` (`DELIVERY_CONFIG`) is the one place for the default `freeDeliveryMin` (250) and `deliveryFee` (30). `lib/config.js`, `models/Setting.js` and `scripts/seed.mjs` read from it. The values saved in Admin > Settings (DB) still win.
- Admin > Settings now has its own "Delivery charges" block: both fields, a preview of what customers will see, and a "Reset to default" button that uses `DELIVERY_CONFIG`.

## New dish photos (2026-12-27)
- `scripts/import-new-photos.mjs "<folder>"` matches photo file names to dish names, saves each one as WebP (max width 800px) at `public/dishes/<slug>.webp`, and updates `menu.json` and the DB. 63 dishes updated from the owner's photos. Chicken Garlic Soup and Chicken Hot & Sour Soup use the Veg soup photos (the `SHARE` map in the script).
- Kept their old photos: Chicken Lollypop Oil Fry, Chicken Lollypop Masala, Chicken 65, Chicken Packing Noodle, Veg Fried Rice.

## Automatic WhatsApp removed, bill draft only (2026-12-27)
- Deleted `lib/notify.js`, `models/Notification.js`, `app/api/whatsapp/webhook`, `app/api/notifications`, `app/api/dine/[id]/send-bill`, `docs/WHATSAPP_SETUP.md`, the notification switches (Setting model, validator, `getSettings`, the WhatsApp card in Admin > Settings) and the `WHATSAPP_*` keys in `.env.example`. Orders and dine-in checkout send nothing automatically.
- Kept: `lib/shareBill.js`. Staff press the 📲 button, WhatsApp opens with the bill as a draft, and staff press Send. The button is hidden when the bill has no valid Indian mobile number (`hasWhatsAppNumber`), and `shareBillOnWhatsApp` stops before doing anything if it is called without one.
- The old `notifications` collection and fields stay in the DB (harmless).
- 2026-12-27: Forgot password / sign-up code step shows where the code went (email typed: in full; phone typed: account email partly hidden) with an "✏️ Edit" button back to step 1. The code still only goes to the email saved on the account (no redirect to a new email, to prevent account takeover). Tests: forgot 17, register 19.

## Stage: ES modules everywhere
- package.json now has "type": "module", so `npm run seed` and the scripts work on older Node versions too.
- postcss.config.js -> postcss.config.cjs, tailwind.config.js -> tailwind.config.cjs (they use module.exports).
- Build passes.
- 2027-01-01 (main): Password rule simplified to at least 6 characters, anything allowed (no upper/lower/number/special rules). Confirm password must still match. Applies to sign-up and forgot password.
- 2027-01-01 (main): Sign-up date of birth now starts on today's date (calendar opens on the current month, not 1916). The customer must pick their real birthday: today is refused ("Please select your date of birth"), and the server still needs age 5-110.
- 2027-01-01 (main): All 8 soup photos replaced with the owner's "Indo-Chinese Soup Collection" PDF images (Veg/Chicken Manchow, Hot & Sour, Garlic, Noodle). Taken from the PDF at 1024x1024, cropped to 4:3 (bowl centred, the corner ✦ mark cut off), saved as 800x600 WebP (quality 72, effort 6, about 38 KB each, 309 KB for all 8; same setting as scripts/optimize-images.mjs) over the same files in public/dishes/, so the DB and data/menu.json paths did not change. The PDF was only read.
