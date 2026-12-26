"use client";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { motion } from "motion/react";
import { api } from "@/lib/fetcher";
import { PageHeader, MobileCard, Empty, ListSkeleton, field, itemMotion } from "@/components/admin/ui";

export default function CustomersPage() {
  const [list, setList] = useState(null);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("recent");

  useEffect(() => {
    api("/api/customers").then((r) => {
      if (!r.success) return toast.error(r.error);
      setList(r.data);
      // Opening this page clears the "new" badge in the side menu
      if (r.data.some((c) => c.adminSeen === false)) {
        api("/api/customers/new", { method: "POST" }).then(() => window.dispatchEvent(new Event("customers-seen")));
      }
    });
  }, []);

  const s = q.trim().toLowerCase();
  const bday = (d) => (d ? new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }) : "-");
  const isNew = (c) => c.adminSeen === false;
  const newTag = <span className="ml-2 rounded-full bg-brand-red px-2 py-0.5 text-[10px] font-bold text-white">NEW</span>;
  const shown = (list || [])
    .filter((c) => !s || c.name.toLowerCase().includes(s) || (c.phone || "").includes(s) || (c.email || "").includes(s))
    .sort((a, b) => (sort === "spent" ? b.spent - a.spent : sort === "orders" ? b.orders - a.orders : 0));

  return (
    <div className="max-w-5xl">
      <PageHeader title="Customers" subtitle={list ? `${list.length} registered` : " "} />

      <div className="mb-4 grid grid-cols-[1fr_auto] gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔍 Name, phone or email" className={field} />
        <select value={sort} onChange={(e) => setSort(e.target.value)} className={field}>
          <option value="recent">Newest</option>
          <option value="spent">Top spenders</option>
          <option value="orders">Most orders</option>
        </select>
      </div>

      {!list ? (
        <ListSkeleton rows={6} />
      ) : shown.length === 0 ? (
        <Empty>No customers found.</Empty>
      ) : (
        <>
          {/* Phones: cards */}
          <div className="space-y-2 md:hidden">
            {shown.map((c, idx) => (
              <motion.div key={c._id} {...itemMotion(idx)}>
                <MobileCard>
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gold-gradient font-bold text-brand-black">{c.name.charAt(0).toUpperCase()}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{c.name}{isNew(c) && newTag}</p>
                      {c.birthDate && <p className="text-xs text-gray-500">🎂 {bday(c.birthDate)}</p>}
                      {c.phone ? (
                        <a href={`tel:${c.phone}`} className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-green-600 px-2.5 py-1 text-xs font-semibold text-white">📞 Call {c.phone}</a>
                      ) : <span className="text-sm text-gray-500">No phone</span>}
                    </div>
                    <div className="text-right">
                      <p className="font-bold">₹{c.spent}</p>
                      <p className="text-xs text-gray-500">{c.orders} order{c.orders === 1 ? "" : "s"}</p>
                    </div>
                  </div>
                </MobileCard>
              </motion.div>
            ))}
          </div>

          {/* Tablets and desktop: table */}
          <div className="hidden overflow-hidden rounded-2xl border border-white/5 md:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-brand-ink text-xs uppercase tracking-wide text-gray-500">
                <tr><th className="p-3">Customer</th><th className="p-3">Phone</th><th className="p-3">Email</th><th className="p-3">Birthdate</th><th className="p-3 text-right">Orders</th><th className="p-3 text-right">Total spent</th></tr>
              </thead>
              <tbody>
                {shown.map((c) => (
                  <tr key={c._id} className="group border-t border-white/5 transition-colors hover:bg-white/[0.03]">
                    <td className="p-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gold-gradient text-sm font-bold text-brand-black">{c.name.charAt(0).toUpperCase()}</span>
                        <span className="font-medium">{c.name}{isNew(c) && newTag}</span>
                      </div>
                    </td>
                    <td className="p-3">
                      {c.phone ? (
                        <span className="flex items-center gap-2">
                          <span>{c.phone}</span>
                          <a href={`tel:${c.phone}`} title={`Call ${c.name}`} className="rounded-lg bg-green-600 px-2.5 py-1 text-xs font-semibold text-white opacity-0 transition-opacity focus:opacity-100 group-hover:opacity-100">📞 Call</a>
                        </span>
                      ) : "-"}
                    </td>
                    <td className="p-3 text-gray-400">{c.email || "-"}</td>
                    <td className="p-3 text-gray-400">{bday(c.birthDate)}</td>
                    <td className="p-3 text-right">{c.orders}</td>
                    <td className="p-3 text-right font-semibold">₹{c.spent}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
