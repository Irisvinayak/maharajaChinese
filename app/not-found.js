import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-4 text-center">
      <h1 className="text-3xl font-bold text-brand-gold">Page not found</h1>
      <p className="text-gray-400">The page you are looking for does not exist.</p>
      <Link href="/" className="rounded bg-brand-red px-5 py-2 font-bold">Go home</Link>
    </div>
  );
}
