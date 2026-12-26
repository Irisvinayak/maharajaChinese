"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import OrderCard from "@/components/admin/OrderCard";
import { api } from "@/lib/fetcher";
import { istDateString } from "@/lib/dates";
import { AnimatePresence, motion } from "motion/react";
import { confirmPopup } from "@/lib/popup";

// Takeaway "ready" sits with "out for delivery", "picked up" with "delivered"
const COLUMNS = ["placed", "preparing", "out-for-delivery", "delivered"];
const COLUMN_TITLE = { placed: "Placed", preparing: "Preparing", "out-for-delivery": "On the way / Ready", delivered: "Done today" };
const columnOf = (status) => ({ ready: "out-for-delivery", "picked-up": "delivered" })[status] || status;
const POLL_MS = 10000;

export default function LiveOrdersPage() {
  const [orders, setOrders] = useState(null);
  const [unseen, setUnseen] = useState(0);
  const [serverAlerts, setServerAlerts] = useState(true); // Settings > alertsEnabled
  const [armed, setArmed] = useState(false); // admin tapped "Enable alerts"
  const [busyId, setBusyId] = useState(null);
  const [tab, setTab] = useState("placed"); // mobile/tablet: which status column is shown
  const audioRef = useRef(null);
  const sinceRef = useRef(Date.now());
  const prevUnseen = useRef(0);
  const baseTitle = useRef("");

  // Remember "alerts on" while moving around the admin pages (same browser tab)
  useEffect(() => {
    try {
      if (sessionStorage.getItem("alertsArmed") === "1") setArmed(true);
    } catch {}
  }, []);
  useEffect(() => {
    try {
      if (armed) sessionStorage.setItem("alertsArmed", "1");
      else sessionStorage.removeItem("alertsArmed");
    } catch {}
  }, [armed]);

  const loadOrders = useCallback(async () => {
    const r = await api("/api/orders?limit=150");
    if (r.success) setOrders(r.data);
  }, []);

  // Poll every 10 seconds
  useEffect(() => {
    baseTitle.current = document.title;
    loadOrders();
    const tick = async () => {
      const r = await api(`/api/orders/new-count?since=${sinceRef.current}`);
      if (!r.success) return;
      setUnseen(r.data.unseen);
      setServerAlerts(r.data.alertsEnabled);
      if (r.data.newSince > 0 || r.data.unseen !== prevUnseen.current) loadOrders();
    };
    tick();
    const t = setInterval(tick, POLL_MS);
    return () => clearInterval(t);
  }, [loadOrders]);

  const alerting = armed && serverAlerts && unseen > 0;

  // Looping sound until acknowledged
  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    // After a full page reload the browser blocks sound until a tap: show the "Enable alerts" banner again
    if (alerting) a.play().catch(() => setArmed(false));
    else {
      a.pause();
      a.currentTime = 0;
    }
  }, [alerting]);

  // Browser notification when the unseen count goes up
  useEffect(() => {
    if (armed && serverAlerts && unseen > prevUnseen.current && "Notification" in window && Notification.permission === "granted") {
      new Notification("New order", { body: `${unseen} order(s) waiting`, tag: "new-order" });
    }
    prevUnseen.current = unseen;
  }, [unseen, armed, serverAlerts]);

  // Flash page title
  useEffect(() => {
    if (!unseen) {
      if (baseTitle.current) document.title = baseTitle.current;
      return;
    }
    let on = false;
    const t = setInterval(() => {
      on = !on;
      document.title = on ? `(${unseen}) New Order` : baseTitle.current;
    }, 1000);
    return () => {
      clearInterval(t);
      if (baseTitle.current) document.title = baseTitle.current;
    };
  }, [unseen]);

  // Stop sound when leaving the page
  useEffect(() => () => audioRef.current?.pause(), []);

  async function enableAlerts() {
    const a = audioRef.current;
    try {
      await a.play(); // user gesture unlocks audio
      a.pause();
      a.currentTime = 0;
    } catch {}
    if ("Notification" in window && Notification.permission === "default") await Notification.requestPermission();
    setArmed(true);
    toast.success("Alerts enabled");
  }

  function patchLocal(o) {
    setOrders((l) => l.map((x) => (x._id === o._id ? { ...x, ...o } : x)));
  }

  async function changeStatus(order, status) {
    if (status === "cancelled" && !(await confirmPopup({ title: `Cancel order #${order.billNo}?`, text: "The customer will be told and any online payment refunded.", confirmText: "Cancel order", cancelText: "Back", danger: true }))) return;
    setBusyId(order._id);
    const r = await api(`/api/orders/${order._id}`, { method: "PATCH", body: { status } });
    setBusyId(null);
    if (!r.success) {
      toast.error(r.error);
      return loadOrders();
    }
    patchLocal({ _id: order._id, status: r.data.status, seenByAdmin: true, paymentStatus: r.data.paymentStatus });
    setUnseen((u) => (order.status === "placed" && !order.seenByAdmin ? Math.max(0, u - 1) : u));
  }

  async function acknowledge(order) {
    const r = await api(`/api/orders/${order._id}`, { method: "PATCH", body: { seen: true } });
    if (!r.success) return toast.error(r.error);
    patchLocal({ _id: order._id, seenByAdmin: true });
    setUnseen((u) => Math.max(0, u - 1));
  }

  const today = istDateString();
  const visible = (orders || []).filter((o) => {
    if (o.status === "cancelled") return false;
    if (o.status === "delivered" || o.status === "picked-up") return istDateString(new Date(o.createdAt)) === today;
    return true;
  });

  return (
    <div>
      <audio ref={audioRef} src="/alert.wav" loop preload="auto" />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-bold gold-text">Live orders</h1>
        <AnimatePresence>
          {unseen > 0 && (
            <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} className="animate-glow-ring rounded-full bg-brand-orange px-3 py-1 text-sm font-bold text-brand-black">
              {unseen} new
            </motion.span>
          )}
        </AnimatePresence>
        {!serverAlerts && <span className="text-xs text-gray-500">Alerts muted in Settings</span>}
        {armed ? (
          <span className="rounded-full bg-green-900/40 px-3 py-1 text-sm text-green-400">🔔 Alerts on</span>
        ) : (
          <button onClick={enableAlerts} className="btn-gold btn-shine px-4 py-1.5 text-sm">🔔 Enable alerts</button>
        )}
      </div>

      {!armed && (
        <button onClick={enableAlerts} className="mb-4 flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-brand-orange bg-brand-orange/10 px-4 py-4 text-base font-bold text-brand-orange animate-pulse-soft">
          🔕 Order sound is OFF. Tap here to turn on alerts.
        </button>
      )}

      {!orders ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton h-56" />)}
        </div>
      ) : (
        <>
          {/* Phones and tablets: one status at a time, chosen with tabs */}
          <div className="-mx-4 mb-4 overflow-x-auto px-4 xl:hidden">
            <div className="flex w-max gap-1 rounded-2xl bg-brand-ink p-1">
              {COLUMNS.map((col) => {
                const n = visible.filter((o) => columnOf(o.status) === col).length;
                const fresh = col === "placed" && visible.some((o) => o.status === "placed" && !o.seenByAdmin);
                return (
                  <button key={col} onClick={() => setTab(col)} className={`relative flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-medium transition-colors ${tab === col ? "text-brand-black" : "text-gray-400"}`}>
                    {tab === col && <motion.span layoutId="orders-tab" transition={{ type: "spring", stiffness: 420, damping: 34 }} className="absolute inset-0 rounded-xl bg-gold-gradient" />}
                    <span className="relative">{COLUMN_TITLE[col]}</span>
                    <span className={`relative rounded-full px-1.5 text-xs ${tab === col ? "bg-black/20" : fresh ? "bg-brand-orange text-brand-black" : "bg-white/10"}`}>{n}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 xl:grid-cols-4">
            {COLUMNS.map((col) => {
              const list = visible.filter((o) => columnOf(o.status) === col);
              return (
                <section key={col} className={`${tab === col ? "block" : "hidden"} xl:block`}>
                  <h2 className="mb-3 hidden items-center justify-between rounded-xl bg-brand-ink px-3 py-2 text-sm font-semibold xl:flex">
                    {COLUMN_TITLE[col]} <span className="rounded-full bg-white/10 px-2 text-xs">{list.length}</span>
                  </h2>
                  <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-1">
                    {list.length === 0 && <p className="rounded-2xl border border-dashed border-white/10 p-6 text-center text-sm text-gray-600 md:col-span-2 xl:col-span-1">No orders</p>}
                    <AnimatePresence mode="popLayout">
                      {list.map((o) => (
                        <motion.div
                          key={o._id}
                          layout
                          initial={{ opacity: 0, y: -16, scale: 0.97 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, x: 40, scale: 0.95 }}
                          transition={{ type: "spring", stiffness: 320, damping: 30 }}
                        >
                          <OrderCard order={o} busy={busyId === o._id} onStatus={changeStatus} onSeen={acknowledge} />
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                </section>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
