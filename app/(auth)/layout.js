import Link from "next/link";
import Image from "next/image";
import { SHOP } from "@/lib/config";
import AnimatedBackground from "@/components/ui/AnimatedBackground";
import AuthCard from "@/components/ui/AuthCard";

export default function AuthLayout({ children }) {
  return (
    <div className="relative min-h-screen">
      <AnimatedBackground variant="auth" />
      <div className="relative z-10 flex min-h-screen flex-col items-center justify-center gap-4 px-4 py-8">
        <Link href="/" className="animate-float">
          <Image src={SHOP.logo} alt={SHOP.name} width={96} height={96} priority className="drop-shadow-[0_0_24px_rgba(212,160,23,0.45)]" />
        </Link>
        <AuthCard>{children}</AuthCard>
      </div>
    </div>
  );
}
