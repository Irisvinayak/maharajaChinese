import Image from "next/image";
import Link from "next/link";
import { CATEGORIES } from "@/lib/validators";
import { deliveryText } from "@/lib/deliveryText";
import HomeHero from "@/components/shop/HomeHero";
import DishMarquee from "@/components/shop/DishMarquee";
import Reveal from "@/components/ui/Reveal";

// Re-read the delivery promise from Settings at most once a minute
export const revalidate = 60;

const CATEGORY_LOOK = {
  Starters: { img: "/dishes/menu/nonveg-chicken-crispy.webp", emoji: "🍗" },
  Soups: { img: "/dishes/menu/nonveg-chicken-manchow-soup.webp", emoji: "🍲" },
  Rice: { img: "/dishes/menu/veg-veg-singapore-rice.webp", emoji: "🍚" },
  Noodles: { img: "/dishes/noodle.jpeg", emoji: "🍜" },
};

export default async function Home() {
  const promise = await deliveryText();
  return (
    <div>
      <HomeHero promise={promise} />
      <DishMarquee />

      <Reveal className="mb-3 mt-10 flex items-end justify-between">
        <h2 className="text-xl font-bold">What are you craving?</h2>
        <Link href="/menu" className="text-sm text-brand-gold hover:underline">Full menu →</Link>
      </Reveal>
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {CATEGORIES.map((c, i) => (
          <Reveal key={c} i={i}>
            <Link href={`/menu?category=${encodeURIComponent(c)}`} className="group relative block h-36 overflow-hidden rounded-2xl border border-brand-gold/30 shadow-card transition duration-300 hover:-translate-y-1 hover:border-brand-gold hover:shadow-gold">
              <Image src={CATEGORY_LOOK[c]?.img || "/dishes/rice.jpeg"} alt="" fill sizes="(max-width: 640px) 50vw, 25vw" className="object-cover transition duration-500 group-hover:scale-110" />
              <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
              <span className="absolute bottom-3 left-3 text-lg font-bold">
                {CATEGORY_LOOK[c]?.emoji} {c}
              </span>
            </Link>
          </Reveal>
        ))}
      </section>

      <section className="mt-6 grid grid-cols-2 gap-3">
        <Reveal i={0}>
          <Link href="/menu?type=veg" className="group flex items-center justify-center gap-2 rounded-2xl border border-green-700/50 bg-green-900/30 p-5 font-bold transition hover:-translate-y-1 hover:bg-green-900/50">
            <span className="flex h-5 w-5 items-center justify-center rounded-sm border-2 border-green-500"><span className="h-2 w-2 rounded-full bg-green-500 transition group-hover:scale-150" /></span>
            Veg Menu
          </Link>
        </Reveal>
        <Reveal i={1}>
          <Link href="/menu?type=nonveg" className="group flex items-center justify-center gap-2 rounded-2xl border border-red-800/50 bg-red-900/30 p-5 font-bold transition hover:-translate-y-1 hover:bg-red-900/50">
            <span className="flex h-5 w-5 items-center justify-center rounded-sm border-2 border-red-600"><span className="h-2 w-2 rounded-full bg-red-600 transition group-hover:scale-150" /></span>
            Non-Veg Menu
          </Link>
        </Reveal>
      </section>

      <Reveal className="mt-6">
        <div className="card flex flex-col items-center gap-2 p-5 text-center sm:flex-row sm:justify-between sm:text-left">
          <div>
            <p className="font-bold">🥡 Prefer to pick it up?</p>
            <p className="text-sm text-gray-400">Choose Takeaway in your cart and collect it hot from the shop.</p>
          </div>
          <Link href="/menu" className="btn-gold px-5 py-2 text-sm">Start an order</Link>
        </div>
      </Reveal>
    </div>
  );
}
