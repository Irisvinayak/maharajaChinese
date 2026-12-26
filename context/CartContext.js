"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

// Cart stores only references (item id, variant label, qty) + display name.
// Prices are always re-fetched from the server (/api/cart/price).
const CartContext = createContext(null);
const KEY = "maharaja_cart_v1";

export const lineKey = (menuItemId, variant) => `${menuItemId}|${variant}`;

export function CartProvider({ children }) {
  const [items, setItems] = useState([]);
  const [couponCode, setCouponCode] = useState("");
  const [ready, setReady] = useState(false);
  const [orderType, setOrderType] = useState("delivery"); // "delivery" | "takeaway"

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || "{}");
      if (Array.isArray(saved.items)) {
        // Older carts could hold add-ons: drop them and merge lines that become the same dish + size
        const merged = new Map();
        for (const it of saved.items) {
          if (!it?.menuItemId || !it?.variant) continue;
          const key = lineKey(it.menuItemId, it.variant);
          const prev = merged.get(key);
          merged.set(key, { key, menuItemId: it.menuItemId, name: it.name, type: it.type, variant: it.variant, qty: Math.min(20, (prev?.qty || 0) + (Number(it.qty) || 1)) });
        }
        setItems([...merged.values()]);
      }
      if (typeof saved.couponCode === "string") setCouponCode(saved.couponCode);
      if (saved.orderType === "takeaway") setOrderType("takeaway");
    } catch {}
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(KEY, JSON.stringify({ items, couponCode, orderType }));
    } catch {}
  }, [items, couponCode, orderType, ready]);

  const add = useCallback(({ menuItemId, name, type, variant, qty = 1 }) => {
    const key = lineKey(menuItemId, variant);
    setItems((list) => {
      const found = list.find((i) => i.key === key);
      if (found) return list.map((i) => (i.key === key ? { ...i, qty: Math.min(20, i.qty + qty) } : i));
      return [...list, { key, menuItemId, name, type, variant, qty }];
    });
  }, []);

  const setQty = useCallback((key, qty) => {
    setItems((list) => (qty < 1 ? list.filter((i) => i.key !== key) : list.map((i) => (i.key === key ? { ...i, qty: Math.min(20, qty) } : i))));
  }, []);
  const remove = useCallback((key) => setItems((l) => l.filter((i) => i.key !== key)), []);
  const clear = useCallback(() => {
    setItems([]);
    setCouponCode("");
  }, []);

  const value = useMemo(
    () => ({ items, ready, count: items.reduce((s, i) => s + i.qty, 0), add, setQty, remove, clear, couponCode, setCouponCode, orderType, setOrderType }),
    [items, ready, add, setQty, remove, clear, couponCode, orderType]
  );
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);
