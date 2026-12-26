/** @type {import('next').NextConfig} */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
];

const nextConfig = {
  // Lets tests build/run in a separate folder (NEXT_DIST_DIR=.next-test) without disturbing `npm run dev`
  distDir: process.env.NEXT_DIST_DIR || ".next",
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  // Images are small and Cloudinary already optimises uploads; skipping Next's optimizer avoids slow
  // first loads (and missing images) on machines where its image engine is slow.
  images: { unoptimized: true, remotePatterns: [{ protocol: "https", hostname: "res.cloudinary.com" }] },
};
export default nextConfig;
