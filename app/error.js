"use client";

export default function Error({ reset }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-4 text-center">
      <h1 className="text-2xl font-bold text-brand-gold">Something went wrong</h1>
      <p className="text-gray-400">Please try again. If it keeps happening, call us on 8828032630.</p>
      <button onClick={reset} className="rounded bg-brand-red px-5 py-2 font-bold">Try again</button>
    </div>
  );
}
