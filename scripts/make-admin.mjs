// Promote (or demote) an account.
//   npm run make-admin -- someone@example.com                 -> role becomes admin
//   npm run make-admin -- someone@example.com --user          -> role back to user
//   npm run make-admin -- someone@example.com --password NEW  -> also set a new password
// The account must already exist (register it on the site first, or use `npm run seed` for the .env admin).
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import User from "../models/User.js";

const args = process.argv.slice(2);
const email = (args.find((a) => !a.startsWith("--")) || "").toLowerCase();
const demote = args.includes("--user");
const pwIdx = args.indexOf("--password");
const newPassword = pwIdx >= 0 ? args[pwIdx + 1] : null;

if (!email || !email.includes("@")) {
  console.log("Usage: npm run make-admin -- someone@example.com [--user] [--password NEW]");
  process.exit(1);
}
if (pwIdx >= 0 && (!newPassword || newPassword.length < 6)) {
  console.log("Password must be at least 6 characters.");
  process.exit(1);
}
if (!process.env.MONGODB_URI) {
  console.log("MONGODB_URI missing in .env");
  process.exit(1);
}

try {
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 15000 });
  const user = await User.findOne({ email });
  if (!user) {
    console.log(`No account with email ${email}. Register it on the site first.`);
    process.exit(1);
  }
  if (demote) {
    const admins = await User.countDocuments({ role: "admin" });
    if (user.role === "admin" && admins <= 1) {
      console.log("This is the only admin. Make another admin first.");
      process.exit(1);
    }
  }
  user.role = demote ? "user" : "admin";
  if (newPassword) user.passwordHash = await bcrypt.hash(newPassword, 10);
  await user.save();
  console.log(`${email} is now: ${user.role}${newPassword ? " (password updated)" : ""}`);
} catch (e) {
  console.log("Failed:", e.reason?.type === "ReplicaSetNoPrimary" ? "cannot reach MongoDB (check Atlas Network Access)" : e.message);
  process.exit(1);
} finally {
  await mongoose.disconnect().catch(() => {});
}
