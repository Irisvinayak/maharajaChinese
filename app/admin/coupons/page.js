"use client";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { api } from "@/lib/fetcher";
import { motion } from "motion/react";
import { PageHeader, Toggle, Empty, ListSkeleton, field, itemMotion } from "@/components/admin/ui";
import { confirmPopup } from "@/lib/popup";

const blank = { code: "", description: "", type: "percent", value: "", minOrder: 0, maxDiscount: "", startsAt: "", expiresAt: "", usageLimit: "", perUserLimit: 1, firstOrderOnly: false, isActive: true };
const day = (d) => (d ? new Date(d).toISOString().slice(0, 10) : "");

// Labelled field wrapper (module level so inputs keep focus while typing)
function L({ label, children, className = "" }) {
  return (
    <label className={`block text-xs text-gray-500 ${className}`}>
      <span className="mb-1 block">{label}</span>
      {children}
    </label>
  );
}

export default function CouponsPage() {
  const [list, setList] = useState(null);
  const [f, setF] = useState(blank);
  const [editId, setEditId] = useState(null);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));

  async function load() {
    const r = await api("/api/coupons");
    if (r.success) setList(r.data);
    else toast.error(r.error);
  }
  useEffect(() => {
    load();
  }, []);

  async function save(e) {
    e.preventDefault();
    const r = await api(editId ? `/api/coupons/${editId}` : "/api/coupons", { method: editId ? "PUT" : "POST", body: f });
    if (!r.success) return toast.error(r.error);
    toast.success("Saved");
    setF(blank);
    setEditId(null);
    load();
  }

  async function toggle(c) {
    const r = await api(`/api/coupons/${c._id}`, { method: "PUT", body: { isActive: !c.isActive } });
    if (r.success) setList((l) => l.map((x) => (x._id === c._id ? r.data : x)));
    else toast.error(r.error);
  }

  async function remove(c) {
    if (!(await confirmPopup({ title: `Delete coupon ${c.code}?`, confirmText: "Delete", cancelText: "Keep", danger: true }))) return;
    const r = await api(`/api/coupons/${c._id}`, { method: "DELETE" });
    if (r.success) setList((l) => l.filter((x) => x._id !== c._id));
    else toast.error(r.error);
  }

  const discountText = (c) => (c.type === "percent" ? `${c.value}% off${c.maxDiscount != null ? ` (max ₹${c.maxDiscount})` : ""}` : `₹${c.value} off`);
  const expired = (c) => c.expiresAt && new Date(c.expiresAt) < new Date();

  return (
    <div className="max-w-5xl">
      <PageHeader title="Coupons" subtitle="Discount codes customers can apply at checkout" />

      <form onSubmit={save} className="card mb-6 grid grid-cols-2 gap-3 p-4 lg:grid-cols-4">
        <p className="col-span-2 font-semibold lg:col-span-4">{editId ? `Edit ${f.code}` : "New coupon"}</p>
        <L label="Code"><input value={f.code} onChange={(e) => set("code", e.target.value.toUpperCase())} placeholder="SAVE20" required className={`${field} uppercase`} /></L>
        <L label="Type">
          <select value={f.type} onChange={(e) => set("type", e.target.value)} className={field}>
            <option value="percent">Percent %</option>
            <option value="flat">Flat ₹</option>
          </select>
        </L>
        <L label={f.type === "percent" ? "Percent off" : "Rupees off"}><input type="number" min="0" step="any" inputMode="decimal" value={f.value} onChange={(e) => set("value", e.target.value)} required className={field} /></L>
        <L label="Min order ₹"><input type="number" min="0" inputMode="numeric" value={f.minOrder} onChange={(e) => set("minOrder", e.target.value)} className={field} /></L>
        <L label="Description" className="col-span-2 lg:col-span-4"><input value={f.description} onChange={(e) => set("description", e.target.value)} placeholder="Shown to staff only" className={field} /></L>
        <L label="Max discount ₹ (percent)"><input type="number" min="0" inputMode="numeric" value={f.maxDiscount ?? ""} onChange={(e) => set("maxDiscount", e.target.value)} placeholder="No cap" className={field} /></L>
        <L label="Total uses allowed"><input type="number" min="0" inputMode="numeric" value={f.usageLimit ?? ""} onChange={(e) => set("usageLimit", e.target.value)} placeholder="Unlimited" className={field} /></L>
        <L label="Uses per customer"><input type="number" min="0" inputMode="numeric" value={f.perUserLimit ?? ""} onChange={(e) => set("perUserLimit", e.target.value)} placeholder="Unlimited" className={field} /></L>
        <L label="Starts"><input type="date" value={day(f.startsAt)} onChange={(e) => set("startsAt", e.target.value)} className={field} /></L>
        <L label="Expires"><input type="date" value={day(f.expiresAt)} onChange={(e) => set("expiresAt", e.target.value)} className={field} /></L>
        <div className="col-span-2 flex flex-wrap items-center gap-x-6 gap-y-3 lg:col-span-3">
          <span className="flex items-center gap-2 text-sm"><Toggle checked={f.firstOrderOnly} onChange={(v) => set("firstOrderOnly", v)} label="First order only" /> First order only</span>
          <span className="flex items-center gap-2 text-sm"><Toggle checked={f.isActive} onChange={(v) => set("isActive", v)} label="Active" /> Active</span>
        </div>
        <div className="col-span-2 flex gap-2 lg:col-span-4">
          <button className="btn-primary px-5 py-2 text-sm">{editId ? "Save changes" : "Create coupon"}</button>
          {editId && <button type="button" onClick={() => { setEditId(null); setF(blank); }} className="btn-ghost px-5 py-2 text-sm">Cancel</button>}
        </div>
      </form>

      {!list ? (
        <ListSkeleton rows={3} />
      ) : list.length === 0 ? (
        <Empty>No coupons yet.</Empty>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((c, idx) => {
            const pct = c.usageLimit ? Math.min(100, (c.usedCount / c.usageLimit) * 100) : 0;
            return (
              <motion.div key={c._id} {...itemMotion(idx)}>
                <div className={`relative h-full overflow-hidden rounded-2xl border border-dashed p-4 ${c.isActive && !expired(c) ? "border-brand-gold/50 bg-brand-gold/[0.06]" : "border-white/10 bg-brand-panel opacity-70"}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-lg font-bold tracking-widest text-brand-gold">{c.code}</p>
                      <p className="font-semibold">{discountText(c)}</p>
                    </div>
                    <Toggle checked={c.isActive} onChange={() => toggle(c)} label={`${c.code} active`} />
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                    {c.minOrder > 0 && <span className="rounded-full bg-white/5 px-2 py-0.5 text-gray-400">Min ₹{c.minOrder}</span>}
                    {c.firstOrderOnly && <span className="rounded-full bg-white/5 px-2 py-0.5 text-gray-400">1st order</span>}
                    {c.expiresAt && <span className={`rounded-full px-2 py-0.5 ${expired(c) ? "bg-red-900/40 text-red-400" : "bg-white/5 text-gray-400"}`}>{expired(c) ? "Expired" : "Till"} {day(c.expiresAt)}</span>}
                  </div>
                  <div className="mt-3">
                    <div className="mb-1 flex justify-between text-xs text-gray-500">
                      <span>Used</span>
                      <span>{c.usedCount}{c.usageLimit != null ? ` / ${c.usageLimit}` : ""}</span>
                    </div>
                    {c.usageLimit != null && (
                      <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                        <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.6 }} className="h-full rounded-full bg-gold-gradient" />
                      </div>
                    )}
                  </div>
                  <div className="mt-3 flex gap-4 border-t border-white/5 pt-3 text-sm">
                    <button onClick={() => { setEditId(c._id); setF({ ...blank, ...c, startsAt: day(c.startsAt), expiresAt: day(c.expiresAt) }); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="font-medium text-brand-gold">Edit</button>
                    <button onClick={() => remove(c)} className="font-medium text-red-500">Delete</button>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
