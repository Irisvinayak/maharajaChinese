const base = process.env.NEXTAUTH_URL || "http://localhost:3000";

export default function robots() {
  return {
    rules: [{ userAgent: "*", allow: ["/", "/menu"], disallow: ["/admin", "/api", "/cart", "/checkout", "/orders", "/profile", "/login", "/register", "/forgot-password"] }],
    sitemap: `${base}/sitemap.xml`,
  };
}
