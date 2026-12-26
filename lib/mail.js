import nodemailer from "nodemailer";
import { SHOP } from "@/lib/config";

let transport;
function getTransport() {
  if (!transport) {
    const port = Number(process.env.SMTP_PORT) || 465;
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transport;
}

export async function sendOtpEmail(to, code, purpose) {
  if (!process.env.SMTP_HOST) {
    if (process.env.NODE_ENV === "production") throw new Error("SMTP is not configured");
    console.log(`\n[DEV] OTP for ${to} (${purpose}): ${code}\n`); // development only
    return;
  }
  const what = purpose === "reset" ? "reset your password" : "verify your email";
  await getTransport().sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to,
    subject: `${code} is your ${SHOP.shortName} verification code`,
    text: `Your code to ${what} is ${code}. It is valid for 10 minutes. If you did not ask for it, ignore this email.\n\n${SHOP.name}\n${SHOP.phones.join(" / ")}`,
    html: `<div style="font-family:sans-serif;max-width:420px"><h2>${SHOP.name}</h2><p>Your code to ${what}:</p><p style="font-size:30px;font-weight:bold;letter-spacing:6px">${code}</p><p>Valid for 10 minutes. If you did not ask for it, ignore this email.</p></div>`,
  });
}
