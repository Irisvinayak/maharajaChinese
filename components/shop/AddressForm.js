"use client";
import { useRef, useState } from "react";
import toast from "react-hot-toast";
import { api } from "@/lib/fetcher";

const inp = "w-full rounded border border-neutral-700 bg-neutral-800 px-3 py-2 text-white outline-none focus:border-brand-gold";

export default function AddressForm({ initial, onSaved, onCancel }) {
  const [f, setF] = useState({
    label: initial?.label ?? "Home",
    line: initial?.line ?? "",
    landmark: initial?.landmark ?? "",
    pincode: initial?.pincode ?? "",
    lat: initial?.lat ?? null,
    lng: initial?.lng ?? null,
    isDefault: initial?.isDefault ?? false,
  });
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const latest = useRef(f); // the form as it is now (read inside the location callback)
  latest.current = f;

  // Gets the phone's location, then fills the address and pincode from it (OpenStreetMap lookup on our server).
  function locate() {
    if (!navigator.geolocation) return toast.error("Location is not supported on this device");
    // Browsers only give the location on https:// (or localhost)
    if (!window.isSecureContext) return toast.error("Location needs a secure (https) website. Please type the address.", { duration: 6000 });
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setF((x) => ({ ...x, lat, lng }));
        const r = await api(`/api/geocode?lat=${lat}&lng=${lng}`);
        setLocating(false);
        if (!r.success) return toast.error(r.error || "Could not find the address. Please type it.");
        // Keep what the customer already typed unless they agree to replace it
        const typed = latest.current.line.trim();
        const replace = !typed || typed === r.data.line || confirm(`Replace the address you typed with:\n${r.data.line}?`);
        setF((x) => ({ ...x, line: replace ? r.data.line : x.line, pincode: r.data.pincode || x.pincode }));
        toast.success("Address filled from your location. Add your flat / house number and check it.", { duration: 5000 });
      },
      (err) => {
        setLocating(false);
        toast.error(
          err.code === 1
            ? "Location permission was denied. Allow it in your browser settings, or type the address."
            : "Could not get your location. Please type the address."
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
    );
  }

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    const r = await api(initial?._id ? `/api/addresses/${initial._id}` : "/api/addresses", {
      method: initial?._id ? "PUT" : "POST",
      body: f,
    });
    setSaving(false);
    if (!r.success) return toast.error(r.error);
    if (!r.data.deliverable) toast.error("Saved, but we do not deliver to this area yet. Call 8828032630.", { duration: 6000 });
    else toast.success("Address saved");
    onSaved?.(r.data);
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-lg border border-neutral-700 bg-neutral-900 p-3">
      <div className="grid grid-cols-2 gap-2">
        <input value={f.label} onChange={(e) => set("label", e.target.value)} placeholder="Label (Home, Work)" className={inp} required />
        <input value={f.pincode} onChange={(e) => set("pincode", e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="Pincode" inputMode="numeric" className={inp} required />
      </div>
      <textarea value={f.line} onChange={(e) => set("line", e.target.value)} placeholder="House / flat, building, street, area" rows={2} className={inp} required />
      <input value={f.landmark} onChange={(e) => set("landmark", e.target.value)} placeholder="Landmark (optional)" className={inp} />
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <button type="button" onClick={locate} disabled={locating} className="flex items-center gap-2 rounded border border-brand-gold px-3 py-1 text-brand-gold disabled:opacity-60">
          {locating ? <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-brand-gold/40 border-t-brand-gold" /> : "📍"}
          {locating ? "Finding your address..." : "Use my current location"}
        </button>
        {f.lat != null && !locating && <span className="text-gray-400">✓ Location saved</span>}
        <label className="ml-auto flex items-center gap-2">
          <input type="checkbox" checked={f.isDefault} onChange={(e) => set("isDefault", e.target.checked)} className="accent-brand-gold" /> Make default
        </label>
      </div>
      <div className="flex gap-2">
        <button disabled={saving} className="rounded bg-brand-red px-4 py-2 font-semibold disabled:opacity-60">{saving ? "Saving..." : "Save address"}</button>
        {onCancel && <button type="button" onClick={onCancel} className="rounded border border-neutral-600 px-4 py-2">Cancel</button>}
      </div>
    </form>
  );
}
