import mongoose from "mongoose";
import Counter from "../models/Counter.js";

// Today's date in India, e.g. "2026-12-19"
export function istDay(d = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(d);
}

// Bill numbers used to be unique for ever; now they restart at 1 each day, so the old
// unique indexes must go. Done once per server start, ignored if already dropped.
let indexesChecked = false;
async function dropOldUniqueIndexes() {
  if (indexesChecked) return;
  indexesChecked = true;
  for (const coll of ["orders", "dinebills"]) {
    try {
      await mongoose.connection.db.collection(coll).dropIndex("billNo_1");
    } catch {
      /* not there: fine */
    }
  }
}

// Atomic per-day counter shared by online orders and dine-in bills (IST day). Call after connectDB().
export async function getNextBillNo() {
  await dropOldUniqueIndexes();
  const c = await Counter.findOneAndUpdate({ name: `billNo-${istDay()}` }, { $inc: { seq: 1 } }, { new: true, upsert: true });
  return c.seq;
}
