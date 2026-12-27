import { z } from "zod";

export const phoneSchema = z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number");

// Real-looking email: name@domain.tld (no spaces, a dot in the domain, 2+ letter ending)
export const EMAIL_RE = /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i;
const emailSchema = z.string().trim().toLowerCase().max(120).email("Enter a valid email").regex(EMAIL_RE, "Enter a valid email (like name@gmail.com)");
// Strong password: 8+ characters with a lowercase, an uppercase, a number and a special character
export const PASSWORD_RULES = [
  [/.{8,}/, "at least 8 characters"],
  [/[a-z]/, "one lowercase letter"],
  [/[A-Z]/, "one uppercase letter"],
  [/\d/, "one number"],
  [/[^A-Za-z0-9]/, "one special character (like @ # $ !)"],
];
const passwordSchema = z
  .string()
  .max(72, "Password is too long")
  .superRefine((v, ctx) => {
    const missing = PASSWORD_RULES.filter(([re]) => !re.test(v)).map(([, m]) => m);
    if (missing.length) ctx.addIssue({ code: "custom", message: `Password needs ${missing.join(", ")}` });
  });

// Birthdate "YYYY-MM-DD": a real date, not in the future, age 5 to 110
export const birthDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter your date of birth")
  .refine((v) => {
    const d = new Date(`${v}T00:00:00Z`);
    if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) return false;
    const age = (Date.now() - d.getTime()) / (365.25 * 24 * 3600 * 1000);
    return age >= 5 && age <= 110;
  }, "Enter a valid date of birth");

const registerBase = {
  name: z.string().trim().min(2, "Name is too short").max(60),
  phone: phoneSchema,
  birthDate: birthDateSchema,
  password: passwordSchema,
  confirmPassword: z.string(),
};
const passwordsMatch = (v) => v.password === v.confirmPassword;
const matchMsg = { message: "Passwords do not match", path: ["confirmPassword"] };

export const registerSchema = z
  .object({ ...registerBase, email: emailSchema, token: z.string().min(10, "Verify your email first") })
  .refine(passwordsMatch, matchMsg);

// Used when EMAIL_VERIFICATION is off: no OTP (email still required)
export const registerPlainSchema = z
  .object({ ...registerBase, email: z.string({ error: "Enter your email" }).trim().min(1, "Enter your email").pipe(emailSchema) })
  .refine(passwordsMatch, matchMsg);

// For "reset" the email field may hold the email OR the 10-digit phone of the account
const otpIdentity = z.string().trim().toLowerCase().min(3, "Enter your email or phone").max(120);
const emailOrPhoneByPurpose = (v, ctx) => {
  if (v.purpose === "register" && !EMAIL_RE.test(v.email)) ctx.addIssue({ code: "custom", path: ["email"], message: "Enter a valid email" });
  if (v.purpose === "reset" && !EMAIL_RE.test(v.email) && !/^[6-9]\d{9}$/.test(v.email)) ctx.addIssue({ code: "custom", path: ["email"], message: "Enter your registered email or 10-digit phone" });
};
export const otpSendSchema = z.object({
  email: otpIdentity,
  purpose: z.enum(["register", "reset"]),
}).superRefine(emailOrPhoneByPurpose);

export const otpVerifySchema = z.object({
  email: otpIdentity,
  purpose: z.enum(["register", "reset"]),
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code"),
}).superRefine(emailOrPhoneByPurpose);

export const resetSchema = z
  .object({
    email: otpIdentity, // email or phone of the account
    password: passwordSchema,
    confirmPassword: z.string(),
    token: z.string().min(10, "Verify your email first"),
  })
  .refine(passwordsMatch, matchMsg);

export const loginSchema = z.object({
  identifier: z.string().trim().min(3, "Enter email or phone"),
  password: z.string().min(1, "Enter password"),
});

// Returns { data } or { error } (first message)
export function parse(schema, input) {
  const r = schema.safeParse(input);
  if (r.success) return { data: r.data };
  return { error: r.error.issues[0]?.message || "Invalid input" };
}

export const CATEGORIES = ["Starters", "Soups", "Rice", "Noodles"];
export const CATEGORY_ORDER = { Starters: 1, Soups: 2, Rice: 3, Noodles: 4 };

export const menuItemSchema = z.object({
  name: z.string().trim().min(2).max(80),
  type: z.enum(["veg", "nonveg"]),
  category: z.string().trim().min(1),
  variants: z
    .array(z.object({ label: z.string().trim().min(1).max(20), price: z.coerce.number().min(0).max(100000) }))
    .min(1, "Add at least one price"),
  image: z
    .string()
    .trim()
    .max(500)
    .refine((v) => v === "" || v.startsWith("/dishes/") || v.startsWith("https://res.cloudinary.com/"), "Image must be uploaded through the form")
    .optional()
    .default(""),
  isAvailable: z.boolean().optional().default(true),
  stockCount: z.coerce.number().int().min(0).nullable().optional(),
});

export const availabilitySchema = z.object({
  isAvailable: z.boolean().optional(),
  stockCount: z.coerce.number().int().min(0).nullable().optional(),
});



export const cartItemSchema = z.object({
  menuItemId: z.string().min(1),
  variant: z.string().min(1),
  qty: z.coerce.number().int().min(1).max(20),
});

export const cartPriceSchema = z.object({
  items: z.array(cartItemSchema).max(50),
  couponCode: z.string().trim().max(30).optional().or(z.literal("")),
  orderType: z.enum(["delivery", "takeaway"]).optional().default("delivery"),
});

export const couponValidateSchema = z.object({
  items: z.array(cartItemSchema).min(1).max(50),
  code: z.string().trim().min(1).max(30),
});

export const addressSchema = z.object({
  label: z.string().trim().min(1).max(30).default("Home"),
  line: z.string().trim().min(5, "Enter the full address").max(250),
  landmark: z.string().trim().max(100).optional().default(""),
  pincode: z.string().trim().regex(/^\d{6}$/, "Pincode must be 6 digits"),
  lat: z.coerce.number().min(-90).max(90).nullable().optional(),
  lng: z.coerce.number().min(-180).max(180).nullable().optional(),
  isDefault: z.boolean().optional().default(false),
});

export const PICKUP_MINUTES = [0, 30, 45, 60]; // 0 = as soon as possible

// Editing an address: "isDefault" is only changed when it is sent
export const addressUpdateSchema = addressSchema.extend({ isDefault: z.boolean().optional() });

export const orderCreateSchema = z
  .object({
    orderType: z.enum(["delivery", "takeaway"]).optional().default("delivery"),
    items: z.array(cartItemSchema).min(1, "Your cart is empty").max(50),
    addressId: z.string().optional().default(""),
    pickupInMinutes: z.coerce.number().int().optional().default(0),
    phone: phoneSchema.optional().or(z.literal("")), // empty = use the phone on the customer's account
    note: z.string().trim().max(200).optional().default(""),
    paymentMethod: z.enum(["cod", "upi_on_delivery", "pay_at_shop"]),
    couponCode: z.string().trim().max(30).optional().or(z.literal("")),
  })
  .superRefine((v, ctx) => {
    if (v.orderType === "delivery") {
      if (!v.addressId) ctx.addIssue({ code: "custom", message: "Select a delivery address", path: ["addressId"] });
      if (v.paymentMethod === "pay_at_shop") ctx.addIssue({ code: "custom", message: "Choose cash or UPI on delivery", path: ["paymentMethod"] });
    } else {
      if (v.paymentMethod !== "pay_at_shop") ctx.addIssue({ code: "custom", message: "For takeaway choose pay at the shop", path: ["paymentMethod"] });
      if (!PICKUP_MINUTES.includes(v.pickupInMinutes)) ctx.addIssue({ code: "custom", message: "Choose a pickup time", path: ["pickupInMinutes"] });
    }
  });

export const orderPatchSchema = z
  .object({
    status: z.enum(["preparing", "out-for-delivery", "delivered", "ready", "picked-up", "cancelled"]).optional(),
    seen: z.boolean().optional(),
  })
  .refine((v) => v.status || v.seen !== undefined, "Nothing to update");

const dateOrNull = z.preprocess((v) => (v === "" || v == null ? null : v), z.coerce.date().nullable());
const numOrNull = z.preprocess((v) => (v === "" || v == null ? null : v), z.coerce.number().min(0).nullable());

export const couponSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,20}$/, "Code: 3-20 letters/numbers"),
  description: z.string().trim().max(120).default(""),
  type: z.enum(["percent", "flat"]),
  value: z.coerce.number().positive(),
  minOrder: z.coerce.number().min(0).default(0),
  maxDiscount: numOrNull.default(null),
  startsAt: dateOrNull.default(null),
  expiresAt: dateOrNull.default(null),
  usageLimit: numOrNull.default(null),
  perUserLimit: numOrNull.default(1),
  firstOrderOnly: z.boolean().default(false),
  isActive: z.boolean().default(true),
});
// Update: same fields, but never apply defaults to missing ones
export const couponUpdateSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,20}$/).optional(),
  description: z.string().trim().max(120).optional(),
  type: z.enum(["percent", "flat"]).optional(),
  value: z.coerce.number().positive().optional(),
  minOrder: z.coerce.number().min(0).optional(),
  maxDiscount: numOrNull.optional(),
  startsAt: dateOrNull.optional(),
  expiresAt: dateOrNull.optional(),
  usageLimit: numOrNull.optional(),
  perUserLimit: numOrNull.optional(),
  firstOrderOnly: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

export const settingsSchema = z.object({
  freeDeliveryMin: z.coerce.number().min(0).max(100000).optional(),
  deliveryFee: z.coerce.number().min(0).max(10000).optional(),
  shopOpen: z.boolean().optional(),
  tableCount: z.coerce.number().int().min(1).max(100).optional(),
  alertsEnabled: z.boolean().optional(),
  notifications: z
    .object({
      order_placed: z.boolean().optional(),
      status_preparing: z.boolean().optional(),
      status_out_for_delivery: z.boolean().optional(),
      status_delivered: z.boolean().optional(),
      status_ready_for_pickup: z.boolean().optional(),
      bill_receipt: z.boolean().optional(),
      order_cancelled: z.boolean().optional(),
    })
    .optional(),
  deliveryAreas: z
    .array(z.object({ pincode: z.string().regex(/^\d{6}$/, "Pincode must be 6 digits"), area: z.string().trim().max(60).default(""), isActive: z.boolean().default(true) }))
    .max(200)
    .optional(),
});

// ---------------- Kitchen stock (raw materials)
import { STOCK_CATEGORIES, STOCK_UNITS, MOVEMENT_TYPES } from "./stock.js";
const qtyNum = z.coerce.number().min(0, "Cannot be negative").max(1000000, "Too large");

export const ingredientSchema = z.object({
  name: z.string().trim().min(2, "Name is too short").max(60),
  category: z.enum(STOCK_CATEGORIES),
  unit: z.enum(STOCK_UNITS),
  quantity: qtyNum.optional().default(0), // opening stock, only on create
  lowStockLevel: qtyNum.optional().default(0),
  costPerUnit: qtyNum.optional().default(0),
  supplierName: z.string().trim().max(60).optional().default(""),
  supplierPhone: z.string().trim().regex(/^(\d{10})?$/, "Supplier phone must be 10 digits").optional().default(""),
  notes: z.string().trim().max(300).optional().default(""),
});

// Edit: quantity is NOT editable here (use purchase / use / adjust so history stays right)
export const ingredientUpdateSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  category: z.enum(STOCK_CATEGORIES).optional(),
  unit: z.enum(STOCK_UNITS).optional(),
  lowStockLevel: qtyNum.optional(),
  costPerUnit: qtyNum.optional(),
  supplierName: z.string().trim().max(60).optional(),
  supplierPhone: z.string().trim().regex(/^(\d{10})?$/, "Supplier phone must be 10 digits").optional(),
  notes: z.string().trim().max(300).optional(),
  isActive: z.boolean().optional(), // restore an archived item
});

export const stockMovementSchema = z
  .object({
    type: z.enum(MOVEMENT_TYPES),
    qty: qtyNum,
    unitCost: qtyNum.optional(),
    note: z.string().trim().max(200).optional().default(""),
  })
  .refine((v) => v.type === "adjustment" || v.qty > 0, "Enter a quantity above 0");

// ---------------- Dine-in billing (admin)
const optPhone = z.string().trim().regex(/^([6-9]\d{9})?$/, "Enter a valid 10-digit mobile number").optional();
export const dineBillCreateSchema = z.object({
  name: z.string().trim().min(1, "Give the bill a name, e.g. Table 3").max(40),
  customerName: z.string().trim().max(60).optional().default(""),
  phone: optPhone.default(""),
});
export const dineBillUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(40).optional(),
    customerName: z.string().trim().max(60).optional(),
    phone: optPhone,
    note: z.string().trim().max(200).optional(),
    discountType: z.enum(["none", "percent", "flat"]).optional(),
    discountValue: z.coerce.number().min(0).max(100000).optional(),
  })
  .refine((v) => !(v.discountType === "percent" && v.discountValue > 100), "Percent cannot be more than 100");
export const dineItemSchema = z.object({
  menuItemId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid dish"),
  variant: z.string().trim().min(1).max(30),
  qty: z.coerce.number().int().min(0).max(99),
});
export const dineSendBillSchema = z.object({ phone: z.string().trim().regex(/^([6-9]\d{9})?$/, "Enter a valid 10-digit mobile number").optional() });
export const dineCheckoutSchema = z.object({ paymentMethod: z.enum(["cash", "upi"]) });
export const dineCancelSchema = z.object({ reason: z.string().trim().min(3, "Give a reason for cancelling").max(200) });
