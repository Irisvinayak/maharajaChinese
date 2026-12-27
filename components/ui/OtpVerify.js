"use client";
import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { motion } from "motion/react";
import { api } from "@/lib/fetcher";

const LEN = 6;

// Step that asks for the 6-digit code sent to `email`. Calls onVerified(token).
// Six boxes: typing jumps to the next box, Backspace goes back, pasting fills all of them.
export default function OtpVerify({ email, display, purpose, onVerified, onBack, onEdit }) {
  const [digits, setDigits] = useState(Array(LEN).fill(""));
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(60);
  const [shake, setShake] = useState(0); // bump to replay the shake
  const refs = useRef([]);
  const code = digits.join("");

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);
  useEffect(() => {
    refs.current[0]?.focus();
  }, []);

  function setAt(i, v) {
    setDigits((d) => d.map((x, j) => (j === i ? v : x)));
  }

  function onChange(i, e) {
    const v = e.target.value.replace(/\D/g, "");
    if (!v) return setAt(i, "");
    if (v.length > 1) return fill(v, i); // typed fast or autofill
    setAt(i, v);
    if (i < LEN - 1) refs.current[i + 1]?.focus();
  }

  function fill(text, from = 0) {
    const chars = text.replace(/\D/g, "").slice(0, LEN - from).split("");
    setDigits((d) => d.map((x, j) => (j >= from && j - from < chars.length ? chars[j - from] : x)));
    refs.current[Math.min(from + chars.length, LEN - 1)]?.focus();
  }

  function onKeyDown(i, e) {
    if (e.key === "Backspace" && !digits[i] && i > 0) refs.current[i - 1]?.focus();
    if (e.key === "ArrowLeft" && i > 0) refs.current[i - 1]?.focus();
    if (e.key === "ArrowRight" && i < LEN - 1) refs.current[i + 1]?.focus();
  }

  async function verify(e) {
    e.preventDefault();
    if (code.length !== LEN) return;
    setBusy(true);
    const r = await api("/api/auth/otp/verify", { method: "POST", body: { email, purpose, code } });
    setBusy(false);
    if (!r.success) {
      setShake((n) => n + 1);
      setDigits(Array(LEN).fill(""));
      refs.current[0]?.focus();
      return toast.error(r.error);
    }
    onVerified(r.data.token);
  }

  async function resend() {
    const r = await api("/api/auth/otp/send", { method: "POST", body: { email, purpose } });
    if (r.success) {
      toast.success("New code sent");
      setWait(60);
      setDigits(Array(LEN).fill(""));
      refs.current[0]?.focus();
    } else toast.error(r.error);
  }

  return (
    <form onSubmit={verify} className="space-y-4">
      <div className="rounded-lg border border-white/10 bg-black/30 p-3 text-sm text-gray-300">
        <p>We sent a 6-digit code to:</p>
        <div className="mt-1 flex items-center justify-between gap-2">
          <b className="break-all text-base text-white">📧 {display || email}</b>
          {onEdit && <button type="button" onClick={onEdit} className="shrink-0 rounded border border-brand-gold/60 px-2 py-0.5 text-xs font-semibold text-brand-gold">✏️ Edit</button>}
        </div>
        <p className="mt-1 text-xs text-gray-500">Check your spam folder if you do not see it.</p>
      </div>
      <div key={shake} className={`flex justify-between gap-2 ${shake ? "animate-shake" : ""}`} onPaste={(e) => { e.preventDefault(); fill(e.clipboardData.getData("text")); }}>
        {digits.map((d, i) => (
          <motion.input
            key={i}
            ref={(el) => (refs.current[i] = el)}
            value={d}
            onChange={(e) => onChange(i, e)}
            onKeyDown={(e) => onKeyDown(i, e)}
            inputMode="numeric"
            autoComplete={i === 0 ? "one-time-code" : "off"}
            maxLength={LEN}
            aria-label={`Digit ${i + 1}`}
            animate={d ? { scale: [1.15, 1] } : { scale: 1 }}
            transition={{ duration: 0.15 }}
            className={`h-12 w-full min-w-0 rounded-xl border bg-neutral-900 text-center text-2xl font-bold text-white outline-none transition-colors focus:border-brand-gold focus:ring-2 focus:ring-brand-gold/30 ${d ? "border-brand-gold/60" : "border-white/10"}`}
          />
        ))}
      </div>
      <button disabled={busy || code.length !== LEN} className="btn-primary w-full py-2.5">{busy ? "Checking..." : "Verify"}</button>
      <div className="flex justify-between text-sm">
        <button type="button" onClick={onBack} className="text-gray-400">← Back</button>
        <button type="button" disabled={wait > 0} onClick={resend} className="text-brand-gold disabled:text-gray-500">{wait > 0 ? `Resend in ${wait}s` : "Resend code"}</button>
      </div>
    </form>
  );
}
