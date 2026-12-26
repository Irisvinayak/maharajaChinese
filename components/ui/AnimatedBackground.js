// Page background: warm dark base, drifting colour glows, faint lattice pattern,
// a very dim food photo and a few rising embers. Pure CSS (cheap on phones),
// switched off by the "reduce motion" rule in globals.css and hidden when printing.
// variant: "shop" (full), "auth" (full, no photo), "admin" (calmer).

// Fixed positions so the server and browser render the same thing
const EMBERS = [
  { left: "6%", delay: "0s", dur: "13s", size: 3 },
  { left: "17%", delay: "4s", dur: "16s", size: 2 },
  { left: "29%", delay: "8s", dur: "12s", size: 3 },
  { left: "41%", delay: "2s", dur: "15s", size: 2 },
  { left: "53%", delay: "6s", dur: "14s", size: 4 },
  { left: "64%", delay: "10s", dur: "17s", size: 2 },
  { left: "76%", delay: "1s", dur: "13s", size: 3 },
  { left: "87%", delay: "7s", dur: "15s", size: 2 },
  { left: "95%", delay: "11s", dur: "12s", size: 3 },
];

export default function AnimatedBackground({ variant = "shop" }) {
  const admin = variant === "admin";
  const embers = admin ? EMBERS.filter((_, i) => i % 3 === 0) : EMBERS;
  return (
    <div aria-hidden="true" className="no-print pointer-events-none fixed inset-0 z-0 overflow-hidden">
      {/* warm, slightly lighter base than pure black */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#1a110b] via-[#120c08] to-[#0b0806]" />

      {/* dim, blurred noodle photo for texture */}
      {variant === "shop" && (
        <div className="absolute inset-0 scale-110 bg-[url('/dishes/noodle.jpeg')] bg-cover bg-center opacity-[0.10] blur-[6px]" />
      )}

      {/* drifting glows */}
      <div className={`absolute -left-[10vw] -top-[10vh] h-[55vh] w-[55vh] rounded-full bg-brand-gold blur-[110px] animate-blob ${admin ? "opacity-[0.10]" : "opacity-[0.22]"}`} />
      <div className={`absolute -right-[12vw] top-[25vh] h-[60vh] w-[60vh] rounded-full bg-brand-red blur-[120px] animate-blob [animation-delay:-8s] [animation-duration:28s] ${admin ? "opacity-[0.10]" : "opacity-[0.25]"}`} />
      <div className={`absolute -bottom-[15vh] left-[20vw] h-[50vh] w-[50vh] rounded-full bg-brand-orange blur-[120px] animate-blob [animation-delay:-15s] [animation-duration:32s] ${admin ? "opacity-[0.06]" : "opacity-[0.16]"}`} />

      {/* Chinese lattice pattern, slowly sliding */}
      <div className={`absolute inset-0 bg-lattice animate-pan-slow ${admin ? "opacity-[0.035]" : "opacity-[0.07]"}`} />

      {/* rising embers */}
      {embers.map((e, i) => (
        <span
          key={i}
          className="absolute bottom-[-10px] rounded-full bg-brand-orange shadow-[0_0_8px_2px_rgba(245,158,11,0.7)] animate-ember"
          style={{ left: e.left, width: e.size, height: e.size, animationDelay: e.delay, animationDuration: e.dur }}
        />
      ))}

      {/* darker edges keep the centre readable */}
      <div className="absolute inset-0 bg-vignette" />
    </div>
  );
}
