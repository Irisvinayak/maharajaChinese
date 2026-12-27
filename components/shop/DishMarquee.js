import Image from "next/image";

// The shop's own dish photos (public/dishes/<slug>.webp)
const PHOTOS = [
  "nonveg-chicken-crispy",
  "veg-veg-singapore-rice",
  "veg-manchurian-gravy",
  "nonveg-chicken-chilly-dry",
  "veg-paneer-crispy",
  "nonveg-chicken-manchow-soup",
  "veg-chilli-potato",
  "nonveg-chicken-garlic",
  "veg-crispy-babycorn",
  "nonveg-chicken-triple-rice",
].map((slug) => `/dishes/${slug}.webp`);

// Endless strip of food photos (pure CSS; pauses while hovered; stops with "reduce motion").
export default function DishMarquee() {
  const row = [...PHOTOS, ...PHOTOS]; // twice, so the loop is seamless at -50%
  return (
    <div aria-hidden="true" className="group relative -mx-4 overflow-hidden py-2 [mask-image:linear-gradient(90deg,transparent,#000_8%,#000_92%,transparent)]">
      <div className="flex w-max animate-marquee gap-4 group-hover:[animation-play-state:paused]">
        {row.map((src, i) => (
          <div key={i} className="relative h-28 w-28 shrink-0 overflow-hidden rounded-full border-2 border-brand-gold/40 shadow-gold sm:h-32 sm:w-32">
            <Image src={src} alt="" fill sizes="128px" className="object-cover" />
          </div>
        ))}
      </div>
    </div>
  );
}
