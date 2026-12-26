"use client";

// Little "fly to cart" effect: a dish thumbnail jumps from the Add button to the cart icon
// (header icon on desktop, bottom-bar icon on phones). Uses the Web Animations API, no library.
// Skipped when the phone's "reduce motion" setting is on or the cart icon is not on screen.
export function flyToCart(fromEl, imageSrc) {
  if (typeof window === "undefined" || !fromEl) return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

  const targets = [document.getElementById("cart-target-mobile"), document.getElementById("cart-target")];
  const target = targets.find((t) => t && t.offsetParent !== null);
  if (!target) return;

  const from = fromEl.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  const size = 44;
  const el = document.createElement("div");
  el.setAttribute("aria-hidden", "true");
  Object.assign(el.style, {
    position: "fixed",
    left: `${from.left + from.width / 2 - size / 2}px`,
    top: `${from.top + from.height / 2 - size / 2}px`,
    width: `${size}px`,
    height: `${size}px`,
    borderRadius: "9999px",
    zIndex: "9999",
    pointerEvents: "none",
    border: "2px solid #d4a017",
    boxShadow: "0 0 18px rgba(245,158,11,0.7)",
    background: imageSrc ? `center / cover no-repeat url("${imageSrc}")` : "#d4a017",
  });
  document.body.appendChild(el);

  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + from.height / 2);
  const anim = el.animate(
    [
      { transform: "translate(0, 0) scale(1)", opacity: 1 },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 90}px) scale(1.15)`, opacity: 1, offset: 0.45 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.25)`, opacity: 0.6 },
    ],
    { duration: 750, easing: "cubic-bezier(0.5, 0, 0.6, 1)" }
  );
  anim.onfinish = () => {
    el.remove();
    // small bump on the cart icon when the dish "lands"
    target.animate([{ transform: "scale(1)" }, { transform: "scale(1.3)" }, { transform: "scale(1)" }], { duration: 350, easing: "ease-out" });
  };
}
