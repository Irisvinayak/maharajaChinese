// Kitchen stock (raw materials): shared constants and the starter list.
// Plain module (no "@/" imports) so scripts/seed.mjs can use it too.

export const STOCK_CATEGORIES = ["Meat & Eggs", "Vegetables", "Rice & Noodles", "Sauces & Spices", "Oil", "Packaging", "Other"];
export const STOCK_UNITS = ["kg", "g", "litre", "ml", "pcs", "packet", "box"];
export const MOVEMENT_TYPES = ["purchase", "usage", "wastage", "adjustment"];

// Quantities keep 3 decimals (e.g. 1.250 kg) and never drift (0.1 + 0.2)
export const roundQty = (n) => Math.round(Number(n) * 1000) / 1000;

// Status for colours/badges: "out" (0), "low" (at or below the alert level), "ok"
export function stockStatus(item) {
  if (item.quantity <= 0) return "out";
  if (item.lowStockLevel > 0 && item.quantity <= item.lowStockLevel) return "low";
  return "ok";
}

// Common items for a Chinese kitchen, added with quantity 0 so the owner only fills in amounts
export const STARTER_ITEMS = [
  { name: "Chicken (boneless)", category: "Meat & Eggs", unit: "kg", lowStockLevel: 5 },
  { name: "Chicken lollipop", category: "Meat & Eggs", unit: "pcs", lowStockLevel: 50 },
  { name: "Eggs", category: "Meat & Eggs", unit: "pcs", lowStockLevel: 30 },
  { name: "Cabbage", category: "Vegetables", unit: "kg", lowStockLevel: 3 },
  { name: "Capsicum", category: "Vegetables", unit: "kg", lowStockLevel: 2 },
  { name: "Onion", category: "Vegetables", unit: "kg", lowStockLevel: 5 },
  { name: "Spring onion", category: "Vegetables", unit: "kg", lowStockLevel: 1 },
  { name: "Carrot", category: "Vegetables", unit: "kg", lowStockLevel: 2 },
  { name: "Garlic", category: "Vegetables", unit: "kg", lowStockLevel: 1 },
  { name: "Ginger", category: "Vegetables", unit: "kg", lowStockLevel: 1 },
  { name: "Green chilli", category: "Vegetables", unit: "kg", lowStockLevel: 0.5 },
  { name: "Potato", category: "Vegetables", unit: "kg", lowStockLevel: 5 },
  { name: "Baby corn", category: "Vegetables", unit: "packet", lowStockLevel: 5 },
  { name: "Basmati rice", category: "Rice & Noodles", unit: "kg", lowStockLevel: 10 },
  { name: "Hakka noodles", category: "Rice & Noodles", unit: "packet", lowStockLevel: 20 },
  { name: "Soy sauce", category: "Sauces & Spices", unit: "litre", lowStockLevel: 2 },
  { name: "Schezwan sauce", category: "Sauces & Spices", unit: "kg", lowStockLevel: 2 },
  { name: "Red chilli sauce", category: "Sauces & Spices", unit: "litre", lowStockLevel: 2 },
  { name: "Green chilli sauce", category: "Sauces & Spices", unit: "litre", lowStockLevel: 1 },
  { name: "Vinegar", category: "Sauces & Spices", unit: "litre", lowStockLevel: 1 },
  { name: "Tomato ketchup", category: "Sauces & Spices", unit: "kg", lowStockLevel: 2 },
  { name: "Cornflour", category: "Sauces & Spices", unit: "kg", lowStockLevel: 2 },
  { name: "Salt", category: "Sauces & Spices", unit: "kg", lowStockLevel: 2 },
  { name: "Black pepper", category: "Sauces & Spices", unit: "g", lowStockLevel: 200 },
  { name: "Cooking oil", category: "Oil", unit: "litre", lowStockLevel: 10 },
  { name: "Parcel containers", category: "Packaging", unit: "pcs", lowStockLevel: 100 },
  { name: "Soup containers", category: "Packaging", unit: "pcs", lowStockLevel: 50 },
  { name: "Carry bags", category: "Packaging", unit: "pcs", lowStockLevel: 100 },
  { name: "Spoons & forks", category: "Packaging", unit: "pcs", lowStockLevel: 100 },
  { name: "Paneer", category: "Other", unit: "kg", lowStockLevel: 2 },
  { name: "Gas cylinder", category: "Other", unit: "pcs", lowStockLevel: 1 },
];
