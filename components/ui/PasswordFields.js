"use client";
import { useState } from "react";
import { PASSWORD_RULES } from "@/lib/validators";

const input = "w-full rounded border border-neutral-700 bg-neutral-800 px-3 py-2 pr-16 text-white outline-none focus:border-brand-gold";

export const passwordOk = (p) => PASSWORD_RULES.every(([re]) => re.test(p));

// Password + confirm password with a live checklist of the strong-password rules
export default function PasswordFields({ password, confirm, onPassword, onConfirm }) {
  const [show, setShow] = useState(false);
  const mismatch = confirm.length > 0 && confirm !== password;
  return (
    <div className="space-y-2">
      <div className="relative">
        <input value={password} onChange={(e) => onPassword(e.target.value)} type={show ? "text" : "password"} placeholder="New password" autoComplete="new-password" required maxLength={72} className={input} />
        <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-brand-gold">{show ? "Hide" : "Show"}</button>
      </div>
      <ul className="grid grid-cols-1 gap-x-3 gap-y-0.5 text-xs sm:grid-cols-2">
        {PASSWORD_RULES.map(([re, label]) => {
          const ok = re.test(password);
          return (
            <li key={label} className={ok ? "text-green-500" : "text-gray-500"}>
              {ok ? "✓" : "○"} {label}
            </li>
          );
        })}
      </ul>
      <input
        value={confirm}
        onChange={(e) => onConfirm(e.target.value)}
        type={show ? "text" : "password"}
        placeholder="Confirm password"
        autoComplete="new-password"
        required
        maxLength={72}
        className={`${input} ${mismatch ? "!border-red-500" : confirm && !mismatch ? "!border-green-600" : ""}`}
      />
      {mismatch && <p className="text-xs text-red-500">Passwords do not match</p>}
      {confirm && !mismatch && <p className="text-xs text-green-500">✓ Passwords match</p>}
    </div>
  );
}
