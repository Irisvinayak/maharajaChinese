const base = process.env.NEXTAUTH_URL || "http://localhost:3000";

export default function sitemap() {
  return [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/menu`, changeFrequency: "daily", priority: 0.9 },
  ];
}
