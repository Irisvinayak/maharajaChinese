"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { api } from "@/lib/fetcher";
import { CATEGORIES } from "@/lib/validators";

const inp = "w-full rounded border border-neutral-700 bg-neutral-800 px-3 py-2 text-white outline-none focus:border-brand-gold";

export default function DishForm({ initial }) {
  const router = useRouter();
  const editing = Boolean(initial?._id);
  const [form, setForm] = useState({
    name: initial?.name ?? "",
    type: initial?.type ?? "nonveg",
    category: initial?.category ?? CATEGORIES[0],
    variants: initial?.variants?.length ? initial.variants : [{ label: "Regular", price: "" }],
    image: initial?.image ?? "",
    isAvailable: initial?.isAvailable ?? true,
    stockCount: initial?.stockCount ?? "",
  });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const setVariant = (idx, k, v) =>
    set("variants", form.variants.map((x, i) => (i === idx ? { ...x, [k]: v } : x)));

  async function upload(file) {
    if (!file) return;
    setUploading(true);
    const fd = new FormData();
    fd.append("file", file);
    const r = await api("/api/upload", { method: "POST", body: fd });
    setUploading(false);
    if (r.success) set("image", r.data.url);
    else toast.error(r.error);
  }

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    const body = {
      ...form,
      variants: form.variants.map((v) => ({ label: v.label, price: Number(v.price) })),
      stockCount: form.stockCount === "" ? null : Number(form.stockCount),
    };
    // Editing never sends stock: it is changed on the Inventory list (orders change it all the time)
    if (editing) delete body.stockCount;
    const r = await api(editing ? `/api/menu/${initial._id}` : "/api/menu", { method: editing ? "PUT" : "POST", body });
    setSaving(false);
    if (!r.success) return toast.error(r.error);
    toast.success(editing ? "Saved" : "Dish added");
    router.push("/admin/inventory");
  }

  return (
    <form onSubmit={submit} className="max-w-xl space-y-4">
      <h1 className="text-2xl font-bold text-brand-gold">{editing ? "Edit dish" : "New dish"}</h1>
      <input value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Dish name" required className={inp} />
      <div className="grid grid-cols-2 gap-3">
        <select value={form.type} onChange={(e) => set("type", e.target.value)} className={inp}>
          <option value="nonveg">Non-Veg</option>
          <option value="veg">Veg</option>
        </select>
        <select value={form.category} onChange={(e) => set("category", e.target.value)} className={inp}>
          {CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>

      <div>
        <p className="mb-1 text-sm text-gray-400">Prices (e.g. Half / Full, or just Regular)</p>
        {form.variants.map((v, i) => (
          <div key={i} className="mb-2 flex gap-2">
            <input value={v.label} onChange={(e) => setVariant(i, "label", e.target.value)} placeholder="Label" required className={inp} />
            <input type="number" min="0" value={v.price} onChange={(e) => setVariant(i, "price", e.target.value)} placeholder="₹" required className={inp} />
            {form.variants.length > 1 && (
              <button type="button" onClick={() => set("variants", form.variants.filter((_, j) => j !== i))} className="px-2 text-red-500">✕</button>
            )}
          </div>
        ))}
        <button type="button" onClick={() => set("variants", [...form.variants, { label: "", price: "" }])} className="text-sm text-brand-gold">
          + Add price
        </button>
      </div>

      <div>
        <p className="mb-1 text-sm text-gray-400">Image</p>
        {form.image && <img src={form.image} alt="" className="mb-2 h-24 w-24 rounded object-cover" />}
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => upload(e.target.files?.[0])} className="text-sm" />
        {uploading && <span className="ml-2 text-sm text-gray-400">Uploading...</span>}
      </div>

      <div className="grid grid-cols-2 items-center gap-3">
        {editing ? (
          <p className="text-xs text-gray-500">Stock: change it on the Inventory list.</p>
        ) : (
          <input type="number" min="0" value={form.stockCount} onChange={(e) => set("stockCount", e.target.value)} placeholder="Stock (blank = unlimited)" aria-label="Stock" className={inp} />
        )}
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={form.isAvailable} onChange={(e) => set("isAvailable", e.target.checked)} className="h-4 w-4 accent-brand-gold" />
          Available
        </label>
      </div>

      <div className="flex gap-3">
        <button disabled={saving || uploading} className="rounded bg-brand-red px-5 py-2 font-bold disabled:opacity-60">{saving ? "Saving..." : "Save"}</button>
        <button type="button" onClick={() => router.push("/admin/inventory")} className="rounded border border-neutral-600 px-5 py-2">Cancel</button>
      </div>
    </form>
  );
}
