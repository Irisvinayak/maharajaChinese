"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import toast from "react-hot-toast";
import { AnimatePresence, motion } from "motion/react";
import { useCart } from "@/context/CartContext";
import usePricedCart from "@/lib/usePricedCart";
import Totals from "@/components/shop/Totals";
import AddressForm from "@/components/shop/AddressForm";
import OrderTypeToggle from "@/components/shop/OrderTypeToggle";
import OrderSuccess from "@/components/shop/OrderSuccess";
import { api } from "@/lib/fetcher";
import { SHOP } from "@/lib/config";

const PICKUP = [
  [0, "As soon as possible"],
  [30, "In 30 min"],
  [45, "In 45 min"],
  [60, "In 1 hour"],
];

const PAYMENTS = {
  delivery: [
    ["cod", "💵 Cash on delivery"],
    ["upi_on_delivery", "📱 UPI on delivery"],
  ],
  takeaway: [["pay_at_shop", "🏪 Pay at the shop (cash / UPI)"]],
};

export default function CheckoutPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const { items, ready, couponCode, clear, orderType } = useCart();
  const { priced, loading, error: priceError, retry } = usePricedCart();
  const busyRef = useRef(false); // blocks a double tap before React re-renders
  const takeaway = orderType === "takeaway";
  const [addresses, setAddresses] = useState(null);
  const [addressId, setAddressId] = useState("");
  const [adding, setAdding] = useState(false);
  const [phone, setPhone] = useState("");
  const [editPhone, setEditPhone] = useState(false);
  const [note, setNote] = useState("");
  const [payment, setPayment] = useState(takeaway ? "pay_at_shop" : "cod");
  const [pickupIn, setPickupIn] = useState(0);
  const [placing, setPlacing] = useState(false);
  const [success, setSuccess] = useState(null); // { billNo } while the celebration shows

  async function loadAddresses(selectId) {
    const r = await api("/api/addresses");
    if (!r.success) return toast.error(r.error);
    setAddresses(r.data);
    const pick = r.data.find((a) => a._id === selectId) || r.data.find((a) => a.isDefault && a.deliverable) || r.data.find((a) => a.deliverable);
    setAddressId(pick?._id || "");
    if (r.data.length === 0) setAdding(true);
  }
  useEffect(() => {
    loadAddresses();
  }, []);
  useEffect(() => {
    if (session?.user?.phone && !phone) setPhone(session.user.phone);
  }, [session]); // eslint-disable-line react-hooks/exhaustive-deps
  // Switching delivery <-> takeaway: pick a payment method that fits
  useEffect(() => {
    setPayment(takeaway ? "pay_at_shop" : "cod");
  }, [takeaway]);

  if (!ready) return <p className="text-gray-400">Loading...</p>;
  if (items.length === 0) {
    return (
      <div className="py-10 text-center">
        <p className="mb-4 text-gray-300">Your cart is empty.</p>
        <Link href="/menu" className="rounded bg-brand-red px-5 py-2 font-bold">Browse menu</Link>
      </div>
    );
  }

  const selected = addresses?.find((a) => a._id === addressId);
  // First reason the order cannot be placed yet (shown next to the button)
  const blockReason = priceError
    ? "Prices could not be loaded"
    : !priced
      ? ""
      : priced.issues.length > 0
        ? `${priced.issues[0].message}. Remove it from your cart.`
        : !priced.shopOpen
          ? "The shop is closed right now"
          : !takeaway && !selected
            ? "Choose or add a delivery address"
            : !takeaway && !selected.deliverable
              ? "We do not deliver to this address. Choose another address or Takeaway."
              : !/^[6-9]\d{9}$/.test(phone)
                ? "Enter a valid 10-digit mobile number"
                : "";
  const blocked = !priced || Boolean(blockReason);
  const payOptions = PAYMENTS[orderType];

  async function place() {
    if (busyRef.current) return;
    busyRef.current = true;
    setPlacing(true);
    const r = await api("/api/orders", {
      method: "POST",
      body: {
        orderType,
        items: items.map(({ menuItemId, variant, qty }) => ({ menuItemId, variant, qty })),
        addressId: takeaway ? "" : addressId,
        pickupInMinutes: takeaway ? pickupIn : 0,
        phone: session?.user?.phone && !editPhone ? "" : phone, // empty = server uses the account's current phone
        note,
        paymentMethod: payment,
        couponCode,
      },
    });
    if (!r.success) {
      busyRef.current = false;
      setPlacing(false);
      return toast.error(r.error);
    }
    setSuccess({ billNo: r.data.billNo });
    await new Promise((res) => setTimeout(res, 1700));
    // Empty the cart only now, so the page does not flash "Your cart is empty" behind the payment window
    clear();
    router.push(`/orders/${r.data.id}`);
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5 pb-28 md:pb-0">
      <h1 className="text-2xl font-bold gold-text">Checkout</h1>
      {priced && !priced.shopOpen && <p className="rounded bg-red-900/40 p-3 text-red-400">The shop is closed right now. Please try again later.</p>}

      <OrderTypeToggle layoutId="checkout-order-type" />

      <AnimatePresence mode="wait">
        {takeaway ? (
          <motion.section key="pickup" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-3">
            <div className="rounded-2xl border border-brand-gold/30 bg-brand-gold/5 p-4">
              <p className="font-semibold">🥡 Collect your order from the shop</p>
              <p className="mt-1 text-sm text-gray-300">{SHOP.address}</p>
              <div className="mt-2 flex flex-wrap gap-3 text-sm">
                <a href={SHOP.mapsUrl} target="_blank" rel="noreferrer" className="text-brand-gold underline">📍 Open in Google Maps</a>
                <a href={`tel:${SHOP.phones[0]}`} className="text-brand-gold underline">📞 {SHOP.phones[0]}</a>
              </div>
              <p className="mt-2 text-xs text-gray-500">No delivery charge for takeaway.</p>
            </div>
            <div>
              <h2 className="mb-2 font-semibold">Pickup time</h2>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {PICKUP.map(([m, label]) => (
                  <button key={m} type="button" onClick={() => setPickupIn(m)} className={`rounded-xl border px-3 py-2 text-sm transition ${pickupIn === m ? "border-brand-gold bg-brand-gold/15 font-semibold text-brand-gold" : "border-white/10 text-gray-300 hover:border-white/30"}`}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </motion.section>
        ) : (
          <motion.section key="delivery" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
            <h2 className="mb-2 font-semibold">Delivery address</h2>
            {!addresses ? (
              <p className="text-gray-400">Loading...</p>
            ) : (
              <div className="space-y-2">
                {addresses.map((a) => (
                  <label key={a._id} className={`block cursor-pointer rounded-2xl border p-3 transition-all duration-300 ${a._id === addressId ? "border-brand-gold bg-brand-gold/10 shadow-gold" : "border-white/10 hover:border-white/30"} ${a.deliverable ? "" : "cursor-not-allowed opacity-60"}`}>
                    <input type="radio" name="addr" disabled={!a.deliverable} checked={a._id === addressId} onChange={() => setAddressId(a._id)} className="mr-2 accent-brand-gold" />
                    <span className="font-semibold">{a.label}</span>
                    <span className="text-sm text-gray-300"> · {a.line}{a.landmark ? `, ${a.landmark}` : ""} - {a.pincode}</span>
                    {!a.deliverable && <p className="mt-1 text-sm text-red-500">{SHOP.notDeliverableMsg} You can choose Takeaway instead.</p>}
                  </label>
                ))}
                {adding ? (
                  <AddressForm onSaved={(a) => { setAdding(false); loadAddresses(a._id); }} onCancel={addresses.length ? () => setAdding(false) : undefined} />
                ) : (
                  <button onClick={() => setAdding(true)} className="text-sm text-brand-gold">+ Add new address</button>
                )}
              </div>
            )}
          </motion.section>
        )}
      </AnimatePresence>

      <section className="space-y-2">
        {session?.user?.phone && !editPhone ? (
          <div className="flex items-center justify-between gap-2 rounded border border-neutral-700 bg-neutral-800/60 px-3 py-2 text-sm">
            <span>📞 We will call you on <b>{phone}</b></span>
            <button type="button" onClick={() => setEditPhone(true)} className="text-xs text-brand-gold underline">Use another number</button>
          </div>
        ) : (
          <input value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))} placeholder="Contact phone (10 digits)" aria-label="Contact phone" inputMode="numeric" className="w-full rounded border border-neutral-700 bg-neutral-800 px-3 py-2" />
        )}
        <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} rows={2} placeholder="Instructions (e.g. less spicy, no onion)" aria-label="Instructions for the kitchen" className="w-full rounded border border-neutral-700 bg-neutral-800 px-3 py-2" />
      </section>

      <section>
        <h2 className="mb-2 font-semibold">Payment</h2>
        <div className="space-y-2">
          {payOptions.map(([v, label]) => (
            <label key={v} className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 transition ${payment === v ? "border-brand-gold bg-brand-gold/10" : "border-white/10"}`}>
              <input type="radio" name="pay" checked={payment === v} onChange={() => setPayment(v)} className="accent-brand-gold" /> {label}
            </label>
          ))}
        </div>
      </section>

      {priced && (
        <section className="rounded-lg border border-neutral-800 bg-neutral-900 p-3">
          <Totals p={priced} />
        </section>
      )}
      {priceError && (
        <div role="alert" className="rounded-lg border border-red-800 bg-red-900/30 p-3 text-center text-sm text-red-300">
          {priceError}. <button onClick={retry} className="font-semibold underline">Try again</button>
        </div>
      )}
      {!priceError && blockReason && !loading && <p role="status" className="text-center text-sm text-brand-orange">{blockReason}</p>}

      {/* Desktop: normal button. Phones: fixed bar above the bottom tabs so it is always reachable */}
      <div className="fixed inset-x-0 bottom-[calc(60px+env(safe-area-inset-bottom))] z-30 border-t border-brand-gold/20 bg-brand-black/95 px-4 py-3 backdrop-blur-xl md:static md:border-0 md:bg-transparent md:p-0">
        <motion.button
          whileTap={{ scale: 0.97 }}
          onClick={place}
          disabled={blocked || placing || loading}
          className="btn-primary btn-shine mx-auto flex w-full max-w-2xl py-3.5 text-base"
        >
          {placing ? (
            <span className="flex items-center gap-2">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> Please wait...
            </span>
          ) : (
            `Place order${priced ? ` · ₹${priced.total}` : ""}`
          )}
        </motion.button>
      </div>

      <AnimatePresence>{success && <OrderSuccess billNo={success.billNo} takeaway={takeaway} />}</AnimatePresence>
    </div>
  );
}
