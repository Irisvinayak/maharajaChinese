"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import OtpVerify from "@/components/ui/OtpVerify";
import { api } from "@/lib/fetcher";
import { EMAIL_RE } from "@/lib/validators";
import PasswordFields, { passwordOk } from "@/components/ui/PasswordFields";

// Date of birth limits: age 5 to 110
// Local date as "YYYY-MM-DD" (not UTC, so it is the right day in India)
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const yearsAgo = (n) => { const d = new Date(); d.setFullYear(d.getFullYear() - n); return ymd(d); };
const today = ymd(new Date()); // the calendar opens on today; customer picks their real birthday
const maxBirth = yearsAgo(5); // must be at least 5 years old
const minBirth = yearsAgo(110);

const input = "w-full rounded border border-neutral-700 bg-neutral-800 px-3 py-2 text-white outline-none focus:border-brand-gold";

export default function RegisterPage() {
  const router = useRouter();
  const [step, setStep] = useState(1); // 1 details, 2 OTP, 3 password
  const [form, setForm] = useState({ name: "", phone: "", email: "", birthDate: today });
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [verifyOn, setVerifyOn] = useState(null); // null = still loading config
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  useEffect(() => {
    api("/api/auth/config").then((r) => setVerifyOn(r.success ? r.data.emailVerification : false));
  }, []);

  async function sendCode(e) {
    e.preventDefault();
    if (form.name.trim().length < 2) return toast.error("Enter your full name");
    if (!/^[6-9]\d{9}$/.test(form.phone)) return toast.error("Enter a valid 10-digit mobile number");
    if (!form.birthDate || form.birthDate === today) return toast.error("Please select your date of birth");
    if (form.birthDate > maxBirth || form.birthDate < minBirth) return toast.error("Enter a valid date of birth");
    if (!form.email.trim()) return toast.error("Enter your email");
    if (!EMAIL_RE.test(form.email.trim())) return toast.error("Enter a valid email (like name@gmail.com)");
    setBusy(true);
    const free = await api("/api/auth/check-signup", { method: "POST", body: { phone: form.phone, email: form.email.trim() } });
    if (!free.success) {
      setBusy(false);
      return toast.error(free.error);
    }
    if (!verifyOn) {
      setBusy(false);
      return setStep(3); // verification off: go straight to password
    }
    const r = await api("/api/auth/otp/send", { method: "POST", body: { email: form.email, purpose: "register" } });
    setBusy(false);
    if (!r.success) return toast.error(r.error);
    toast.success("Code sent to your email");
    setStep(2);
  }

  async function createAccount(e) {
    e.preventDefault();
    if (!passwordOk(password)) return toast.error("Password must be at least 6 characters");
    if (password !== confirm) return toast.error("Passwords do not match");
    setBusy(true);
    const r = await api("/api/auth/register", { method: "POST", body: { ...form, email: form.email.trim(), password, confirmPassword: confirm, token } });
    if (!r.success) {
      setBusy(false);
      if (!/password/i.test(r.error || "")) setStep(1); // details problem: back to the form so it can be fixed
      return toast.error(r.error);
    }
    const login = await signIn("credentials", { identifier: form.phone, password, redirect: false });
    setBusy(false);
    if (login?.error) {
      // The account exists; only the automatic login failed
      toast.success("Account created. Please log in.");
      return router.push("/login");
    }
    toast.success("Welcome!");
    router.push("/");
    router.refresh();
  }

  return (
    <div className="space-y-3">
      <h1 className="text-xl font-bold text-brand-gold">Create account</h1>
      {verifyOn && <p className="text-xs text-gray-500">Step {step} of 3</p>}

      {verifyOn === null && <p className="text-gray-400">Loading...</p>}

      {verifyOn !== null && step === 1 && (
        <form onSubmit={sendCode} className="space-y-3">
          <input value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Full name *" required className={input} />
          <input value={form.phone} onChange={(e) => set("phone", e.target.value.replace(/\D/g, "").slice(0, 10))} placeholder="Mobile number (10 digits) *" inputMode="numeric" required className={input} />
          <label className="block text-xs text-gray-400">
            Date of birth *
            <input value={form.birthDate} onChange={(e) => set("birthDate", e.target.value)} type="date" min={minBirth} max={today} required className={`${input} mt-1 [color-scheme:dark]`} />
          </label>
          <input value={form.email} onChange={(e) => set("email", e.target.value)} type="email" placeholder={verifyOn ? "Email * (we send a code here)" : "Email *"} required className={input} />
          <button disabled={busy} className="w-full rounded bg-brand-red py-2 font-bold text-white disabled:opacity-60">{busy ? "Sending..." : verifyOn ? "Send OTP" : "Continue"}</button>
        </form>
      )}

      {step === 2 && (
        <OtpVerify email={form.email} purpose="register" onBack={() => setStep(1)} onEdit={() => setStep(1)} onVerified={(t) => { setToken(t); setStep(3); }} />
      )}

      {step === 3 && (
        <form onSubmit={createAccount} className="space-y-3">
          {verifyOn && <p className="text-sm text-green-500">✓ Email verified. Now set your password.</p>}
          <button type="button" onClick={() => setStep(1)} className="text-xs text-brand-gold underline">← Edit details</button>
          <PasswordFields password={password} confirm={confirm} onPassword={setPassword} onConfirm={setConfirm} />
          <button disabled={busy} className="w-full rounded bg-brand-red py-2 font-bold text-white disabled:opacity-60">{busy ? "Creating..." : "Create account"}</button>
        </form>
      )}

      <p className="text-center text-sm text-gray-400">
        Already registered? <Link href="/login" className="text-brand-gold">Login</Link>
      </p>
    </div>
  );
}
