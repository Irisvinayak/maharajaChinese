"use client";
// Styled pop-ups (SweetAlert2) in the shop's dark + gold look. Use instead of window.confirm / prompt.
import Swal from "sweetalert2";

const base = Swal.mixin({
  background: "#141414",
  color: "#f3f4f6",
  confirmButtonColor: "#d4a017",
  cancelButtonColor: "#374151",
  reverseButtons: true,
  focusCancel: true,
  customClass: { popup: "rounded-2xl border border-white/10", confirmButton: "!text-black !font-semibold" },
});

// Yes / no question. Resolves true when confirmed.
export async function confirmPopup({ title, text, html, confirmText = "Yes", cancelText = "No", danger = false, icon = "question" }) {
  const r = await base.fire({
    titleText: title,
    text,
    html,
    icon: danger ? "warning" : icon,
    showCancelButton: true,
    confirmButtonText: confirmText,
    cancelButtonText: cancelText,
    confirmButtonColor: danger ? "#dc2626" : "#d4a017",
    customClass: { popup: "rounded-2xl border border-white/10", confirmButton: danger ? "!font-semibold" : "!text-black !font-semibold" },
  });
  return r.isConfirmed;
}

// Ask for some text. Resolves the text, or null when cancelled.
export async function promptPopup({ title, text, placeholder = "", confirmText = "OK", minLength = 1, danger = false }) {
  const r = await base.fire({
    titleText: title,
    text,
    input: "text",
    inputPlaceholder: placeholder,
    showCancelButton: true,
    confirmButtonText: confirmText,
    cancelButtonText: "Back",
    confirmButtonColor: danger ? "#dc2626" : "#d4a017",
    customClass: { popup: "rounded-2xl border border-white/10", confirmButton: danger ? "!font-semibold" : "!text-black !font-semibold", input: "!bg-neutral-900 !text-white !border-white/20" },
    inputValidator: (v) => ((v || "").trim().length < minLength ? `Please type at least ${minLength} characters` : undefined),
  });
  return r.isConfirmed ? r.value.trim() : null;
}
