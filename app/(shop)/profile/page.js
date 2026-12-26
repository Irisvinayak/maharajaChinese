"use client";
import { useCallback, useEffect, useState } from "react";
import { useSession, signOut } from "next-auth/react";
import toast from "react-hot-toast";
import AddressForm from "@/components/shop/AddressForm";
import { api } from "@/lib/fetcher";

export default function ProfilePage() {
  const { data: session } = useSession();
  const [addresses, setAddresses] = useState(null);
  const [editing, setEditing] = useState(null); // address | "new" | null

  const load = useCallback(async () => {
    const r = await api("/api/addresses");
    if (r.success) setAddresses(r.data);
    else toast.error(r.error);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  async function remove(a) {
    if (!confirm("Delete this address?")) return;
    const r = await api(`/api/addresses/${a._id}`, { method: "DELETE" });
    if (r.success) load();
    else toast.error(r.error);
  }

  async function makeDefault(a) {
    const { _id, deliverable, area, user, createdAt, updatedAt, __v, ...rest } = a;
    const r = await api(`/api/addresses/${a._id}`, { method: "PUT", body: { ...rest, isDefault: true } });
    if (r.success) load();
    else toast.error(r.error);
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-brand-gold">Profile</h1>
        <button onClick={() => signOut({ callbackUrl: "/" })} className="btn-ghost px-4 py-1.5 text-sm">Logout</button>
      </div>
      {session && (
        <p className="mb-5 text-gray-300">
          {session.user.name}
          {session.user.phone ? ` · ${session.user.phone}` : ""}
          {session.user.email ? ` · ${session.user.email}` : ""}
        </p>
      )}

      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-semibold">Saved addresses</h2>
        {editing === null && <button onClick={() => setEditing("new")} className="rounded bg-brand-red px-3 py-1 font-semibold">+ Add address</button>}
      </div>

      {editing && (
        <div className="mb-4">
          <AddressForm key={editing === "new" ? "new" : editing._id} initial={editing === "new" ? null : editing} onSaved={() => { setEditing(null); load(); }} onCancel={() => setEditing(null)} />
        </div>
      )}

      {!addresses ? (
        <p className="text-gray-400">Loading...</p>
      ) : addresses.length === 0 && !editing ? (
        <p className="text-gray-400">No saved addresses yet.</p>
      ) : (
        <div className="space-y-3">
          {addresses.map((a) => (
            <div key={a._id} className="rounded-lg border border-neutral-800 bg-neutral-900 p-3">
              <div className="flex items-center gap-2">
                <span className="font-semibold">{a.label}</span>
                {a.isDefault && <span className="rounded bg-brand-gold px-2 text-xs font-bold text-brand-black">Default</span>}
              </div>
              <p className="text-sm text-gray-300">{a.line}{a.landmark ? `, ${a.landmark}` : ""} - {a.pincode}</p>
              {!a.deliverable && <p className="mt-1 text-sm text-red-500">We do not deliver to this area yet. Call 8828032630.</p>}
              {!editing && <div className="mt-2 flex gap-4 text-sm">
                <button onClick={() => setEditing(a)} className="text-brand-gold">Edit</button>
                {!a.isDefault && <button onClick={() => makeDefault(a)} className="text-brand-gold">Make default</button>}
                <button onClick={() => remove(a)} className="text-red-500">Delete</button>
              </div>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
