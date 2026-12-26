"use client";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { api } from "@/lib/fetcher";
import { confirmPopup } from "@/lib/popup";

// Quick "Shop open / closed today" switch shown on every admin page
export default function ShopToggle({ compact = false }) {
  const [open, setOpen] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api("/api/settings").then((r) => r.success && setOpen(!!r.data.shopOpen));
  }, []);

  async function toggle() {
    if (busy || open === null) return;
    const next = !open;
    if (!next && !(await confirmPopup({ title: "Close the shop?", text: "Customers will not be able to place online orders until you open it again.", confirmText: "Close shop", cancelText: "Keep open", danger: true }))) return;
    setBusy(true);
    const r = await api("/api/settings", { method: "PUT", body: { shopOpen: next } });
    setBusy(false);
    if (!r.success) return toast.error(r.error || "Could not update");
    setOpen(!!r.data.shopOpen);
    toast.success(r.data.shopOpen ? "Shop is OPEN — taking orders" : "Shop is CLOSED for orders");
  }

  if (open === null) return null;
  return (
    <button
      onClick={toggle}
      disabled={busy}
      aria-pressed={open}
      title={open ? "Shop is open — tap to close" : "Shop is closed — tap to open"}
      className={`flex items-center gap-2 rounded-full border font-semibold transition-colors disabled:opacity-60 ${compact ? "px-2.5 py-1 text-xs" : "w-full px-3 py-2 text-sm"} ${open ? "border-green-500/40 bg-green-500/10 text-green-400" : "border-red-500/40 bg-red-500/10 text-red-400"}`}
    >
      <span className={`relative inline-flex h-4 w-7 shrink-0 rounded-full ${open ? "bg-green-500" : "bg-gray-600"}`}>
        <span className={`absolute top-0.5 h-3 w-3 rounded-full bg-white transition-all ${open ? "left-3.5" : "left-0.5"}`} />
      </span>
      {compact ? (open ? "Open" : "Closed") : open ? "Shop open today" : "Shop closed today"}
    </button>
  );
}
