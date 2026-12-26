"use client";

export default function ShopError({ reset }) {
  return (
    <div className="py-16 text-center">
      <h1 className="mb-2 text-2xl font-bold text-brand-gold">Something went wrong</h1>
      <p className="mb-4 text-gray-400">Please try again.</p>
      <button onClick={reset} className="rounded bg-brand-red px-5 py-2 font-bold">Try again</button>
    </div>
  );
}
