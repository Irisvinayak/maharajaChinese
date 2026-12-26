"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import OtpVerify from "@/components/ui/OtpVerify";
import { api } from "@/lib/fetcher";
import PasswordFields, { passwordOk } from "@/components/ui/PasswordFields";

const input = "w-full rounded border border-neutral-700 bg-neutral-800 px-3 py-2 text-white outline-none focus:border-brand-gold";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [verifyOn, setVerifyOn] = useState(null);
  useEffect(() => {
    api("/api/auth/config").then((r) => setVerifyOn(r.success ? r.data.emailVerification : false));
  }, []);

  async function sendCode(e) {
    e.preventDefault();
    setBusy(true);
    const r = await api("/api/auth/otp/send", { method: "POST", body: { email, purpose: "reset" } });
    setBusy(false);
    if (!r.success) return toast.error(r.error);
    toast.success("If this email is registered, a code was sent");
    setStep(2);
  }

  async function reset(e) {
    e.preventDefault();
    if (!passwordOk(password)) return toast.error("Please make the password stronger (see the list)");
    if (password !== confirm) return toast.error("Passwords do not match");
    setBusy(true);
    const r = await api("/api/auth/reset", { method: "POST", body: { email, password, confirmPassword: confirm, token } });
    setBusy(false);
    if (!r.success) return toast.error(r.error);
    toast.success("Password changed. Please log in.");
    router.push("/login");
  }

  return (
    <div className="space-y-3">
      <h1 className="text-xl font-bold text-brand-gold">Reset password</h1>
      {verifyOn === false && (
        <p className="text-sm text-gray-300">Password reset by email is not available right now. Please call the shop on 8828032630.</p>
      )}
      {verifyOn && step === 1 && (
        <form onSubmit={sendCode} className="space-y-3">
          <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="Your registered email" required className={input} />
          <button disabled={busy} className="w-full rounded bg-brand-red py-2 font-bold text-white disabled:opacity-60">{busy ? "Sending..." : "Send OTP"}</button>
        </form>
      )}
      {step === 2 && <OtpVerify email={email} purpose="reset" onBack={() => setStep(1)} onVerified={(t) => { setToken(t); setStep(3); }} />}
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
