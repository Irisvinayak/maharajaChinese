"use client";
import { useCallback, useEffect, useState } from "react";
import { useCart } from "@/context/CartContext";
import { api } from "@/lib/fetcher";

// Asks the server for prices (never trusts anything stored in the browser).
// Returns { priced, loading, error, retry, couponNotice, items, remove }.
export default function usePricedCart() {
  const { items, ready, couponCode, setCouponCode, remove, orderType } = useCart();
  const [priced, setPriced] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  // Why the last coupon was rejected. Kept separately because the bad code is removed from the cart,
  // which re-prices without it (otherwise the message would vanish immediately).
  const [couponNotice, setCouponNotice] = useState("");

  const sig = JSON.stringify(items.map((i) => [i.menuItemId, i.variant, i.qty])) + "|" + couponCode + "|" + orderType;

  // A new code clears the old message
  useEffect(() => {
    if (couponCode) setCouponNotice("");
  }, [couponCode]);

  useEffect(() => {
    if (!ready) return;
    if (items.length === 0) {
      setPriced(null);
      setError("");
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    api("/api/cart/price", {
      method: "POST",
      body: {
        items: items.map(({ menuItemId, variant, qty }) => ({ menuItemId, variant, qty })),
        couponCode,
        orderType,
      },
    }).then((r) => {
      if (cancelled) return;
      if (r.success) {
        setPriced(r.data);
        setError("");
        if (r.data.couponError && couponCode) {
          setCouponNotice(r.data.couponError);
          if (r.data.couponError !== "Login to apply a coupon") setCouponCode("");
        }
      } else {
        // Do not keep showing old prices that may be wrong
        setPriced(null);
        setError(r.error || "Could not load prices");
      }
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, ready, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { priced, loading, error, retry, couponNotice, items, remove };
}
