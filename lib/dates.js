// Shop runs in India: day boundaries are in IST (UTC+5:30) regardless of server timezone.
const IST = "+05:30";

export function istDateString(d = new Date()) {
  return new Date(d.getTime() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
}

// dateStr = "YYYY-MM-DD" (defaults to today in IST) -> { start, end, date }
export function dayRange(dateStr) {
  let date = /^\d{4}-\d{2}-\d{2}$/.test(dateStr || "") ? dateStr : istDateString();
  let start = new Date(`${date}T00:00:00${IST}`);
  // Reject impossible dates (2026-13-45) and ones JS silently rolls over (2026-02-30)
  if (Number.isNaN(start.getTime()) || istDateString(start) !== date) {
    date = istDateString();
    start = new Date(`${date}T00:00:00${IST}`);
  }
  return { date, start, end: new Date(start.getTime() + 24 * 3600 * 1000) };
}

// Report period: from..to (both "YYYY-MM-DD", IST, inclusive). Max 366 days. Bad input -> error text.
export function periodRange(from, to) {
  const re = /^\d{4}-\d{2}-\d{2}$/;
  if (!re.test(from || "") || !re.test(to || "")) return { error: "Choose both From and To dates" };
  const a = dayRange(from), b = dayRange(to);
  if (a.date !== from || b.date !== to) return { error: "Enter valid dates" };
  if (a.start > b.start) return { error: "From date must be before To date" };
  const days = Math.round((b.end - a.start) / 86400000);
  if (days > 366) return { error: "Choose a period of one year or less" };
  return { from, to, start: a.start, end: b.end, days };
}
