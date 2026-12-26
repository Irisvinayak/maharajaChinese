import Header from "@/components/shop/Header";
import Footer from "@/components/shop/Footer";
import MobileNav from "@/components/shop/MobileNav";
import AnimatedBackground from "@/components/ui/AnimatedBackground";

export default function ShopLayout({ children }) {
  return (
    <div className="relative min-h-screen">
      <AnimatedBackground variant="shop" />
      <div className="relative z-10">
        <Header />
        {/* pb-24 leaves room for the mobile bottom bar */}
        <main className="mx-auto min-h-[60vh] max-w-6xl px-4 pb-24 pt-6 md:pb-10">{children}</main>
        <div className="pb-16 md:pb-0">
          <Footer />
        </div>
      </div>
      <MobileNav />
    </div>
  );
}
