import "./globals.css";
import { SHOP } from "@/lib/config";
import Providers from "@/components/ui/Providers";
import { Poppins } from "next/font/google";

const poppins = Poppins({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-poppins", display: "swap" });

const siteUrl = process.env.NEXTAUTH_URL || "http://localhost:3000";

export const metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: `${SHOP.name} | Order online, Karanjade Panvel`, template: `%s | ${SHOP.name}` },
  description: `Order Chinese food online from ${SHOP.name}, Karanjade, Panvel. Veg and Non-Veg. Home delivery or takeaway.`,
  openGraph: { title: SHOP.name, description: "Chinese food, delivered in Panvel.", images: [SHOP.logo], type: "website", locale: "en_IN" },
  icons: { icon: SHOP.logo },
};

export const viewport = { themeColor: "#0a0a0a" };

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={poppins.variable}>
      <body className="min-h-screen font-sans antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
