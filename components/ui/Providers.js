"use client";
import { SessionProvider } from "next-auth/react";
import { Toaster } from "react-hot-toast";
import { MotionConfig } from "motion/react";
import { CartProvider } from "@/context/CartContext";

export default function Providers({ children }) {
  return (
    <SessionProvider>
      {/* reducedMotion="user": animations switch off when the phone's "reduce motion" setting is on */}
      <MotionConfig reducedMotion="user">
        <CartProvider>{children}</CartProvider>
      </MotionConfig>
      <Toaster
        position="top-center"
        toastOptions={{
          duration: 2500,
          style: {
            background: "#1a1a1a",
            color: "#f5f5f5",
            border: "1px solid rgba(212,160,23,0.35)",
            borderRadius: "14px",
            boxShadow: "0 10px 30px -10px rgba(0,0,0,0.8)",
            fontWeight: 500,
          },
          success: { iconTheme: { primary: "#d4a017", secondary: "#0a0a0a" } },
          error: { iconTheme: { primary: "#e0301e", secondary: "#fff" } },
        }}
      />
    </SessionProvider>
  );
}
