"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { SHOP } from "@/lib/config";
import toast from "react-hot-toast";
import OtpVerify from "@/components/ui/OtpVerify";
import { api } from "@/lib/fetcher";
import PasswordFields, { passwordOk } from "@/components/ui/PasswordFields";

const input = "w-full rounded border border-neutral-700 bg-neutral-800 px-3 py-2 text-white outline-none focus:border-brand-gold";

function ForgotPasswordForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState(params.get("id") || ""); // email or phone
  const [sentTo, setSentTo] = useState("");
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [verifyOn, setVerifyOn] = useState(null);
  useEffect(() => {
    api("/api/auth/config").then((r) => setVerifyOn(r.success ? r.data.passwordReset : false));
  }, []);

  async function sendCode(e) {
    e.preventDefault();
    setBusy(true);
    const id = email.trim();
    const r = await api("/api/auth/otp/send", { method: "POST", body: { email: id, purpose: "reset" } });
    setBusy(false);
    if (!r.success) return toast.error(r.error);
    // Typed an email: show it in full (they know it). Typed a phone: show the account email partly hidden.
    setSentTo(id.includes("@") ? id.toLowerCase() : r.data.to || "the email saved on your account");
    toast.success("If this account exists, a code was sent to its email");
    setStep(2);
  }

  async function reset(e) {
    e.preventDefault();
    if (!passwordOk(password)) return toast.error("Please make the password stronger (see the list)");
    if (password !== confirm) return toast.error("Passwords do not match");
    setBusy(true);
    const r = await api("/api/auth/reset", { method: "POST", body: { email: email.trim(), password, confirmPassword: confirm, token } });
    setBusy(false);
    if (!r.success) return toast.error(r.error);
    toast.success("Password changed. Please log in.");
    router.push("/login");
  }

  return (
    <div className="space-y-3">
      <h1 className="text-xl font-bold text-brand-gold">Reset password</h1>
      {verifyOn === false && (
        <div className="space-y-3 text-sm text-gray-300">
          <p>Password reset by email is not available right now. Please call or WhatsApp the shop and we will help you.</p>
          <div className="grid grid-cols-2 gap-2">
            <a href={`tel:${SHOP.phones[0]}`} className="rounded bg-green-600 py-2 text-center font-semibold text-white">📞 Call shop</a>
            <a href={`https://wa.me/91${SHOP.phones[0]}?text=${encodeURIComponent("Hi, I forgot my password for the Maharaja website. Please help me reset it.")}`} target="_blank" rel="noreferrer" className="rounded border border-green-600 py-2 text-center font-semibold text-green-400">💬 WhatsApp</a>
          </div>
        </div>
      )}
      {verifyOn && step === 1 && (
        <form onSubmit={sendCode} className="space-y-3">
          <p className="text-sm text-gray-400">Enter the email or mobile number of your account. We will send a 6-digit code to the email saved on it.</p>
          <p className="text-xs text-gray-500">For your safety the code only goes to the email saved on your account. Changed your email? Call the shop.</p>
          <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email or 10-digit mobile number" autoComplete="username" required className={input} />
          <button disabled={busy} className="w-full rounded bg-brand-red py-2 font-bold text-white disabled:opacity-60">{busy ? "Sending..." : "Send OTP"}</button>
        </form>
      )}
      {step === 2 && <OtpVerify email={email.trim()} display={sentTo} purpose="reset" onBack={() => setStep(1)} onEdit={() => setStep(1)} onVerified={(t) => { setToken(t); setStep(3); }} />}
      {step === 3 && (
        <form onSubmit={reset} className="space-y-3">
          <PasswordFields password={password} confirm={confirm} onPassword={setPassword} onConfirm={setConfirm} />
          <button disabled={busy} className="w-full rounded bg-brand-red py-2 font-bold text-white disabled:opacity-60">{busy ? "Saving..." : "Set new password"}</button>
        </form>
      )}
      <p className="text-center text-sm text-gray-400"><Link href="/login" className="text-brand-gold">Back to login</Link></p>
    </div>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense>
      <ForgotPasswordForm />
    </Suspense>
  );
}
