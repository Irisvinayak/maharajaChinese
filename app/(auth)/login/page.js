"use client";
import { Suspense, useState } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";

const input = "w-full rounded border border-neutral-700 bg-neutral-800 px-3 py-2 text-white outline-none focus:border-brand-gold";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(""); // what was typed when login failed (to prefill the reset page)
  const [wrongCount, setWrongCount] = useState(0);

  async function onSubmit(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setLoading(true);
    const res = await signIn("credentials", {
      identifier: f.get("identifier"),
      password: f.get("password"),
      redirect: false,
    });
    setLoading(false);
    if (res?.error) {
      setFailed(String(f.get("identifier") || "").trim());
      setWrongCount((n) => n + 1);
      return toast.error(res.error.startsWith("Too many") ? res.error : "Invalid email/phone or password");
    }
    const cb = params.get("callbackUrl");
    router.push(cb && cb.startsWith("/") ? cb : "/");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <h1 className="text-xl font-bold text-brand-gold">Login</h1>
      <input name="identifier" placeholder="Email or phone" autoComplete="username" required className={input} />
      <input name="password" type="password" placeholder="Password" autoComplete="current-password" required className={input} />
      <button disabled={loading} className="w-full rounded bg-brand-red py-2 font-bold text-white disabled:opacity-60">
        {loading ? "Signing in..." : "Login"}
      </button>
      {wrongCount > 0 && (
        <div role="alert" className="rounded-lg border border-brand-orange/40 bg-brand-orange/10 p-3 text-sm">
          <p className="text-gray-200">{wrongCount > 1 ? "Still not working?" : "Wrong password?"} You can set a new one.</p>
          <Link href={`/forgot-password${failed ? `?id=${encodeURIComponent(failed)}` : ""}`} className="mt-2 block rounded bg-brand-gold py-2 text-center font-bold text-black">🔑 Reset my password</Link>
        </div>
      )}
      <p className="text-center text-sm"><Link href={`/forgot-password${failed ? `?id=${encodeURIComponent(failed)}` : ""}`} className="text-gray-400 hover:text-brand-gold">Forgot password?</Link></p>
      <p className="text-center text-sm text-gray-400">
        New here? <Link href="/register" className="text-brand-gold">Create an account</Link>
      </p>
    </form>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
