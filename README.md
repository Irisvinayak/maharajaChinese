# Maharaja Chinese Food Court: Online Ordering

Next.js (App Router, JavaScript) + Tailwind CSS + MongoDB (Mongoose) + Auth.js.
Roles: **admin** (owner) and **user** (customer). Progress log: [IMPLEMENTATION.md](IMPLEMENTATION.md).

## Local setup

1. `npm install`
2. Copy `.env.example` to `.env` and fill in:
   - `MONGODB_URI`: MongoDB Atlas connection string (database name at the end, e.g. `.../maharaja`)
   - `NEXTAUTH_URL`: `http://localhost:3000`
   - `NEXTAUTH_SECRET`: a long random string (`node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`)
   - `CLOUDINARY_*`: from your Cloudinary dashboard (needed only for dish image upload)
   - `EMAIL_VERIFICATION`: `true` = customers verify their email with an OTP at sign-up and can reset passwords by email (needs the SMTP settings below); `false` or missing = plain sign-up
   - `SMTP_*` and `MAIL_FROM`: for the email OTP (Gmail: host `smtp.gmail.com`, port 465, user = your Gmail, pass = a Google App Password). Leave `SMTP_HOST` empty in development and the OTP prints in the terminal.
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD`: the owner login created by the seed
3. `npm run seed` (menu of 68 dishes, settings, `WELCOME10` coupon, admin user; safe to run again)
4. `npm run dev` and open http://localhost:3000. Admin is at `/admin`.

## First things to do as admin

- **Settings**: replace the sample delivery pincodes (410206, 410208, 410221) with the areas you really deliver to. With no active pincode nobody can order.
- **Coupons**: review `WELCOME10` (10%, min ₹150, max ₹50, first order only).
- **Live orders**: open `/admin/orders` and tap **Enable alerts** once per visit (browsers block sound until you interact).
- Replace `public/alert.wav` with your own sound if you like.

## Deploy (Vercel + MongoDB Atlas + Cloudinary)

1. **Atlas**: create a free cluster, a database user, and allow network access (for Vercel use `0.0.0.0/0`, or Vercel's IP options). Copy the connection string.
2. **Cloudinary**: create a free account and copy cloud name, API key and secret.
3. **Vercel**: import the project, then add these environment variables (Production): `MONGODB_URI`, `NEXTAUTH_URL` (your live URL, https), `NEXTAUTH_SECRET`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`.
4. Deploy. Then run the seed once against production from your computer with the production values in `.env`: `npm run seed`. Remove or change `ADMIN_PASSWORD` in `.env` afterwards.
5. Log in at `/login` with the admin email, change nothing else, and finish the "First things to do" list.

## Security notes

- Prices, discounts and totals are always recomputed on the server from the database; the browser cart only stores item ids.
- `proxy.js` protects `/admin` (admin only) and `/orders`, `/checkout`, `/profile` (login). Every admin API also re-checks the role.
- Every API input is validated with Zod. Passwords are hashed with bcrypt.
- Rate limits: login (10 per 15 min per IP and account), register (5 per hour per IP), coupon check (20 per 10 min per user). The limiter is in memory, so on Vercel it is per instance (best effort). For strict limits use a shared store such as Upstash Redis.
- Security headers are set in `next.config.mjs`.

## Known limits (V1)

- Orders are not wrapped in a database transaction (works on any MongoDB). Failures roll back stock and coupon usage on a best-effort basis.
- Alert sound and browser notifications only work while the live orders page is open.
- Payment is cash or UPI on delivery, or pay at the shop (no online payment). WhatsApp notifications: `lib/notify.js`.

## Test checklist

See section 11 of the plan. Key manual checks once the DB is connected: place an order as a customer, see the alert on `/admin/orders`, change status and watch the customer tracking page, cancel and confirm stock and coupon count are restored, print a bill.
