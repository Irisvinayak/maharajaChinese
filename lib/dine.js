// Dine-in bill logic (server). Prices always come from the menu in the database.
import DineBill from "@/models/DineBill";
import MenuItem from "@/models/MenuItem";

const round2 = (n) => Math.round(n * 100) / 100;

// Recalculate subtotal, discount and total on a bill document (in place)
export function recalc(bill) {
  for (const i of bill.items) i.lineTotal = round2(i.unitPrice * i.qty);
  bill.subtotal = round2(bill.items.reduce((s, i) => s + i.lineTotal, 0));
  let d = 0;
  if (bill.discountType === "percent") d = (bill.subtotal * bill.discountValue) / 100;
  else if (bill.discountType === "flat") d = bill.discountValue;
  bill.discount = round2(Math.max(0, Math.min(d, bill.subtotal)));
  bill.total = round2(bill.subtotal - bill.discount);
  return bill;
}

// Take (delta > 0) or give back (delta < 0) dish stock. Only dishes that track stock are touched.
// Returns { ok } or { error }.
async function moveStock(menuItemId, delta, dishName) {
  if (!delta) return { ok: true };
  const dish = await MenuItem.findById(menuItemId).select("stockCount").lean();
  if (dish?.stockCount == null) return { ok: true };
  if (delta > 0) {
    const r = await MenuItem.updateOne({ _id: menuItemId, stockCount: { $gte: delta } }, { $inc: { stockCount: -delta } });
    if (!r.modifiedCount) return { error: `Only ${dish.stockCount} ${dishName} left` };
  } else {
    await MenuItem.updateOne({ _id: menuItemId }, { $inc: { stockCount: -delta } });
  }
  return { ok: true };
}

// Set the quantity of one dish + size on an open bill (0 removes it).
// Returns { bill } or { error, status }.
export async function setItemQty(billId, { menuItemId, variant, qty }) {
  const bill = await DineBill.findById(billId);
  if (!bill) return { error: "Bill not found", status: 404 };
  if (bill.status !== "open") return { error: "This bill is already closed", status: 400 };

  const idx = bill.items.findIndex((i) => String(i.menuItem) === String(menuItemId) && i.variant === variant);
  const oldQty = idx >= 0 ? bill.items[idx].qty : 0;
  if (qty === oldQty) return { bill };

  let dishName = idx >= 0 ? bill.items[idx].name : "";
  if (qty > oldQty) {
    // adding: the dish must exist, be available and have that size
    const dish = await MenuItem.findById(menuItemId).lean();
    if (!dish) return { error: "Dish not found", status: 404 };
    if (!dish.isAvailable || dish.stockCount === 0) return { error: `${dish.name} is sold out`, status: 400 };
    const v = dish.variants.find((x) => x.label === variant);
    if (!v) return { error: `${dish.name}: size "${variant}" does not exist`, status: 400 };
    dishName = dish.name;
    if (idx < 0) bill.items.push({ menuItem: dish._id, name: dish.name, type: dish.type, variant: v.label, unitPrice: v.price, qty, lineTotal: 0, kotQty: 0 });
    else bill.items[idx].qty = qty;
  } else if (qty === 0) {
    bill.items.splice(idx, 1);
  } else {
    bill.items[idx].qty = qty;
    // never show "already sent to kitchen" above what is on the bill
    if (bill.items[idx].kotQty > qty) bill.items[idx].kotQty = qty;
  }

  const stock = await moveStock(menuItemId, qty - oldQty, dishName);
  if (stock.error) return { error: stock.error, status: 400 };
  recalc(bill);
  try {
    await bill.save();
  } catch (e) {
    await moveStock(menuItemId, oldQty - qty, dishName); // undo the stock change
    if (e?.name === "VersionError") return { error: "Someone else changed this bill. Please try again.", status: 409 };
    throw e;
  }
  return { bill };
}

// Give back all reserved stock of a bill (cancel)
export async function releaseBillStock(bill) {
  for (const i of bill.items) await moveStock(i.menuItem, -i.qty, i.name);
}
