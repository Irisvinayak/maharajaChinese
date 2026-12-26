import Image from "next/image";
import Link from "next/link";
import { SHOP } from "@/lib/config";
import { deliveryText } from "@/lib/deliveryText";

export default async function Footer() {
  const promise = await deliveryText();
  return (
    <footer className="relative mt-16 border-t border-brand-gold/20 bg-brand-ink/85 backdrop-blur-md">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-brand-gold/60 to-transparent" />
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 text-sm text-gray-400 sm:grid-cols-3">
        <div>
          <div className="mb-3 flex items-center gap-3">
            <Image src={SHOP.logo} alt="" width={48} height={48} />
            <p className="text-lg font-bold gold-text">{SHOP.name}</p>
          </div>
          <p>Hot, fresh Indo-Chinese food. Veg and Non-Veg. {promise}</p>
        </div>
        <div>
          <p className="mb-2 font-semibold text-gray-200">Visit us</p>
          <p>{SHOP.address}</p>
        </div>
        <div>
          <p className="mb-2 font-semibold text-gray-200">Order by phone</p>
          {SHOP.phones.map((p) => (
            <a key={p} href={`tel:${p}`} className="block transition hover:translate-x-1 hover:text-brand-gold">📞 {p}</a>
          ))}
          <a href={`https://wa.me/${SHOP.whatsapp}`} target="_blank" rel="noreferrer" className="mt-1 block transition hover:translate-x-1 hover:text-green-400">💬 WhatsApp us</a>
          <Link href="/menu" className="btn-ghost mt-4 px-4 py-1.5 text-sm">See the menu</Link>
        </div>
      </div>
      <p className="border-t border-white/5 py-4 text-center text-xs text-gray-600">© {new Date().getFullYear()} {SHOP.name}, Karanjade, Panvel</p>
    </footer>
  );
}
