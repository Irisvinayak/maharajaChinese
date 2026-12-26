"use client";
// Send a bill picture from the admin's own WhatsApp. No WhatsApp Business setup needed.
// Phone / tablet: opens the share sheet with the JPG attached -> pick WhatsApp -> pick the customer.
// Computer: saves the JPG and opens the customer's chat on WhatsApp (web or app) -> attach the saved picture.
import toast from "react-hot-toast";
import { SHOP } from "@/lib/config";

const wa = (phone) => {
  const d = String(phone || "").replace(/\D/g, "");
  return d.length === 10 ? `91${d}` : d;
};

export async function shareBillOnWhatsApp({ imageUrl, billNo, total, phone, name }) {
  const t = toast.loading("Preparing bill picture...");
  let blob;
  try {
    const res = await fetch(imageUrl);
    if (!res.ok) throw new Error();
    blob = await res.blob();
  } catch {
    toast.dismiss(t);
    return toast.error("Could not make the bill picture. Please try again.");
  }
  toast.dismiss(t);

  const text = `Hi ${name || ""}, thank you for choosing ${SHOP.name}. Your bill no ${billNo}, total Rs ${total}. Visit again!`.replace("Hi ,", "Hi,");
  const file = new File([blob], `maharaja-bill-${billNo}.jpg`, { type: "image/jpeg" });

  // Phones: share sheet with the picture attached
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text });
      return;
    } catch (e) {
      if (e?.name === "AbortError") return; // staff closed the share sheet
    }
  }

  // Computer: save the picture, then open the customer's chat with the message typed in
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  const to = wa(phone);
  window.open(`https://wa.me/${to.length >= 11 ? to : ""}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  toast.success("Bill picture saved. In WhatsApp, attach it (📎) and send.", { duration: 6000 });
}
