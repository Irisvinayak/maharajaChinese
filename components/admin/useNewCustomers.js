"use client";
import { useEffect, useState } from "react";
import Swal from "sweetalert2";
import { api } from "@/lib/fetcher";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const bday = (d) => (d ? new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }) : "-");
const SHOWN_KEY = "admin_new_customers_shown";

// Polls for new sign-ups. Returns the count for the side menu badge and shows a popup
// once per new customer (per browser). The badge clears when the Customers page is opened.
export default function useNewCustomers(onView) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let stop = false;
    async function check() {
      const r = await api("/api/customers/new");
      if (stop || !r.success) return;
      setCount(r.data.count);
      let shown = [];
      try { shown = JSON.parse(localStorage.getItem(SHOWN_KEY) || "[]"); } catch {}
      const fresh = r.data.users.filter((u) => !shown.includes(u._id));
      if (!fresh.length || Swal.isVisible()) return;
      // Remembered only once the popup is really on screen
      const remember = () => { try { localStorage.setItem(SHOWN_KEY, JSON.stringify([...fresh.map((u) => u._id), ...shown].slice(0, 200))); } catch {} };
      const rows = fresh
        .slice(0, 5)
        .map((u) => `<div style="text-align:left;padding:8px 10px;margin:6px 0;border-radius:10px;background:#1f1f1f">
            <b>👤 ${esc(u.name)}</b><br/>📞 ${esc(u.phone || "-")}<br/>✉️ ${esc(u.email || "-")}<br/>🎂 ${esc(bday(u.birthDate))}</div>`)
        .join("");
      const res = await Swal.fire({
        title: fresh.length === 1 ? "🎉 New customer registered" : `🎉 ${fresh.length} new customers registered`,
        html: rows + (fresh.length > 5 ? `<p style="color:#9ca3af">+ ${fresh.length - 5} more</p>` : ""),
        background: "#141414",
        color: "#f3f4f6",
        showCancelButton: true,
        confirmButtonText: "View customers",
        cancelButtonText: "Close",
        confirmButtonColor: "#d4a017",
        cancelButtonColor: "#374151",
        reverseButtons: true,
        didOpen: remember,
        customClass: { popup: "rounded-2xl border border-white/10", confirmButton: "!text-black !font-semibold" },
      });
      if (res.isConfirmed) onView?.();
    }
    check();
    const t = setInterval(check, 30000);
    const cleared = () => setCount(0);
    window.addEventListener("customers-seen", cleared);
    return () => {
      stop = true;
      clearInterval(t);
      window.removeEventListener("customers-seen", cleared);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return count;
}
