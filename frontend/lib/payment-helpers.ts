import { PaymentItemStatus, PaymentItemWithRecords } from "@/types";

export const COMMON_CURRENCIES = [
  { code: "USD", label: "USD ($)" },
  { code: "BDT", label: "BDT (৳)" },
  { code: "SAR", label: "SAR" },
  { code: "AED", label: "AED" },
  { code: "EUR", label: "EUR (€)" },
  { code: "GBP", label: "GBP (£)" },
  { code: "CAD", label: "CAD (CA$)" },
  { code: "AUD", label: "AUD (A$)" },
  { code: "INR", label: "INR (₹)" },
] as const;

const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: "$",
  EUR: "€",
  GBP: "£",
  BDT: "৳",
  SAR: "SAR ",
  AED: "AED ",
  CAD: "CA$",
  AUD: "A$",
  INR: "₹",
  JPY: "¥",
};

export function formatMoney(cents: number, currency = "USD"): string {
  const code = (currency || "USD").toUpperCase();
  const value = cents / 100;
  const formattedNumber = value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const symbol = CURRENCY_SYMBOLS[code];
  if (symbol) return `${symbol}${formattedNumber}`;
  return `${code} ${formattedNumber}`;
}

export function parseAmountToCents(raw: string): number | null {
  const cleaned = raw.replace(/,/g, "").trim();
  if (!cleaned) return null;
  if (!/^\d+(?:\.\d{1,2})?$/.test(cleaned)) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.round(num * 100);
}

export function centsToInputString(cents: number): string {
  if (!cents) return "0";
  const str = (cents / 100).toFixed(2);
  return str.endsWith(".00") ? str.slice(0, -3) : str;
}

export function currentBillingMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export function formatBillingMonthLabel(ym: string): string {
  if (!/^\d{4}-\d{2}$/.test(ym)) return ym || "—";
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1, 1));
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(d);
}

export function getItemDueCents(item: {
  amountCents: number;
  paidCents: number;
  status: PaymentItemStatus;
}): number {
  if (item.status !== "due" && item.status !== "partial") return 0;
  return Math.max(0, item.amountCents - item.paidCents);
}

export function sumCurrencyTotals(
  map: Record<string, number>
): Array<{ currency: string; cents: number; formatted: string }> {
  return Object.entries(map)
    .filter(([, cents]) => cents > 0)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([currency, cents]) => ({
      currency,
      cents,
      formatted: formatMoney(cents, currency),
    }));
}

export function summarizeItemsByCurrency(items: PaymentItemWithRecords[]): {
  billed: Record<string, number>;
  received: Record<string, number>;
  due: Record<string, number>;
  openCount: number;
} {
  const billed: Record<string, number> = {};
  const received: Record<string, number> = {};
  const due: Record<string, number> = {};
  let openCount = 0;

  for (const item of items) {
    const cur = (item.currency || "USD").toUpperCase();
    billed[cur] = (billed[cur] || 0) + item.amountCents;
    received[cur] = (received[cur] || 0) + item.paidCents;
    const itemDue = getItemDueCents(item);
    if (itemDue > 0) {
      due[cur] = (due[cur] || 0) + itemDue;
      openCount += 1;
    }
  }

  return { billed, received, due, openCount };
}

export function formatShortDate(ts: number): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(ts));
}
