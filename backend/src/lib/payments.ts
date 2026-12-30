import { and, asc, eq, inArray } from "drizzle-orm";
import { drizzle, type DrizzleD1Database } from "drizzle-orm/d1";
import * as schema from "../db/schema";
import {
  buildMilestoneUpdateEmail,
  buildMonthlyDueSummaryEmail,
  type CurrencyTotalLine,
  type CustomSmtpConfig,
  type MailerEnv,
  type PaymentDueEmailItem,
  sendMail,
} from "./mailer";

export type PaymentEnv = MailerEnv & {
  DB: D1Database;
  JWT_SECRET?: string;
  MAIL_ENCRYPTION_KEY?: string;
};

export type PaymentItemStatus =
  | "draft"
  | "upcoming"
  | "due"
  | "partial"
  | "paid";

export type BillingType = "none" | "monthly" | "project" | "both";
export type MailSenderMode = "byzo" | "custom_smtp";

export const ALLOWED_SMTP_PORTS = [465, 587, 2525] as const;

export const RESERVED_SENDER_HANDLES = new Set([
  "admin",
  "administrator",
  "support",
  "devnote",
  "noreply",
  "no-reply",
  "security",
  "postmaster",
  "abuse",
  "billing",
  "help",
  "root",
  "mailer-daemon",
  "hostmaster",
  "webmaster",
  "info",
  "system",
  "mail",
  "smtp",
  "byzo",
]);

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

export function formatMinorAmount(cents: number, currency: string): string {
  const code = (currency || "USD").toUpperCase();
  const value = cents / 100;
  const formattedNumber = value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const symbol = CURRENCY_SYMBOLS[code];
  if (symbol) {
    return `${symbol}${formattedNumber}`;
  }
  return `${code} ${formattedNumber}`;
}

export function isValidSenderHandle(handle: string): boolean {
  return /^[a-z0-9][a-z0-9._-]{1,30}[a-z0-9]$/.test(handle);
}

/**
 * SSRF guard for custom user SMTP hosts: allows only public domain hostnames
 * and rejects localhost, raw IPv4/IPv6 literals, and private/internal suffixes.
 */
export function isSafeSmtpHost(rawHost: string): boolean {
  const host = rawHost.trim().toLowerCase();
  if (!host || host.length > 253) return false;
  if (host.includes(":") || host.includes("/") || host.includes(" ")) {
    return false;
  }
  // Reject IPv4 literals
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return false;
  // Reject localhost and private suffixes
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".lan") ||
    host.endsWith(".home") ||
    host.endsWith(".arpa")
  ) {
    return false;
  }
  // Require a valid public-looking hostname with at least one dot and alphabetic TLD
  const labels = host.split(".");
  if (labels.length < 2) return false;
  const tld = labels[labels.length - 1];
  if (!/^[a-z]{2,24}$/.test(tld)) return false;
  for (const label of labels) {
    if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)) {
      return false;
    }
  }
  return true;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + "=".repeat(padLen));
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function getAesKey(env: {
  MAIL_ENCRYPTION_KEY?: string;
  JWT_SECRET?: string;
}): Promise<CryptoKey> {
  const rawMaterial =
    env.MAIL_ENCRYPTION_KEY ||
    env.JWT_SECRET ||
    "devnote-local-dev-mail-encryption-key";
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`devnote:smtp:v1:${rawMaterial}`)
  );
  return crypto.subtle.importKey("raw", digest, { name: "AES-GCM" }, false, [
    "encrypt",
    "decrypt",
  ]);
}

export async function encryptSmtpSecret(
  env: { MAIL_ENCRYPTION_KEY?: string; JWT_SECRET?: string },
  plaintext: string
): Promise<string> {
  if (!plaintext) return "";
  const key = await getAesKey(env);
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);
  const encoded = new TextEncoder().encode(plaintext);
  const cipherBuffer = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    encoded
  );
  return `v1:${bytesToBase64Url(iv)}:${bytesToBase64Url(new Uint8Array(cipherBuffer))}`;
}

export async function decryptSmtpSecret(
  env: { MAIL_ENCRYPTION_KEY?: string; JWT_SECRET?: string },
  payload: string
): Promise<string> {
  if (!payload) return "";
  const parts = payload.split(":");
  if (parts.length !== 3 || parts[0] !== "v1") {
    throw new Error("Invalid encrypted secret format");
  }
  const key = await getAesKey(env);
  const iv = base64UrlToBytes(parts[1]);
  const cipherBytes = base64UrlToBytes(parts[2]);
  const plainBuffer = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    key,
    cipherBytes
  );
  return new TextDecoder().decode(plainBuffer);
}

export function getByzoDomain(env: MailerEnv): string {
  const fallback = env.DEFAULT_FROM_EMAIL || "devnote@byzo.cc";
  const parts = fallback.split("@");
  return (parts[1] || "byzo.cc").toLowerCase();
}

export function capitalizeDisplayName(username: string): string {
  if (!username) return "DevNote";
  return username
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export interface ResolvedSenderIdentity {
  mode: MailSenderMode;
  fromName: string;
  fromEmail: string;
  replyTo: string;
  customSmtp?: CustomSmtpConfig;
}

export interface PublicMailSettings {
  mode: MailSenderMode;
  senderName: string;
  senderHandle: string;
  byzoDomain: string;
  replyToEmail: string;
  smtpHost: string;
  smtpPort: number;
  smtpUser: string;
  smtpFromEmail: string;
  hasSmtpPassword: boolean;
  effectiveFromName: string;
  effectiveFromEmail: string;
  effectiveReplyTo: string;
}

export async function getPublicMailSettings(
  env: PaymentEnv,
  db: DrizzleD1Database<typeof schema>,
  user: { id: string; username: string; email: string }
): Promise<PublicMailSettings> {
  const row = await db
    .select()
    .from(schema.userMailSettings)
    .where(eq(schema.userMailSettings.userId, user.id))
    .get();

  const domain = getByzoDomain(env);
  const mode: MailSenderMode =
    row?.mode === "custom_smtp" ? "custom_smtp" : "byzo";
  const defaultName = capitalizeDisplayName(user.username);
  const senderName = row?.senderName || "";
  const senderHandle = row?.senderHandle || "";
  const replyToEmail = row?.replyToEmail || "";

  const effectiveFromName = senderName || defaultName;
  const effectiveHandle = senderHandle || user.username.toLowerCase();
  const effectiveFromEmail =
    mode === "custom_smtp" && row?.smtpFromEmail
      ? row.smtpFromEmail
      : `${effectiveHandle}@${domain}`;
  // Only set Reply-To when explicitly configured to avoid cross-domain freemail spam flags
  const effectiveReplyTo = replyToEmail;

  return {
    mode,
    senderName,
    senderHandle,
    byzoDomain: domain,
    replyToEmail,
    smtpHost: row?.smtpHost || "",
    smtpPort: row?.smtpPort || 465,
    smtpUser: row?.smtpUser || "",
    smtpFromEmail: row?.smtpFromEmail || "",
    hasSmtpPassword: Boolean(row?.smtpPassEncrypted),
    effectiveFromName,
    effectiveFromEmail,
    effectiveReplyTo,
  };
}

export async function resolveUserSender(
  env: PaymentEnv,
  db: DrizzleD1Database<typeof schema>,
  user: { id: string; username: string; email: string }
): Promise<ResolvedSenderIdentity> {
  const row = await db
    .select()
    .from(schema.userMailSettings)
    .where(eq(schema.userMailSettings.userId, user.id))
    .get();

  const domain = getByzoDomain(env);
  const fromName = row?.senderName || capitalizeDisplayName(user.username);
  // Only attach Reply-To when explicitly set by the user (cross-domain freemail Reply-To triggers Gmail BEC/spam filters)
  const replyTo = row?.replyToEmail || "";

  if (
    row &&
    row.mode === "custom_smtp" &&
    row.smtpHost &&
    row.smtpUser &&
    row.smtpPassEncrypted &&
    row.smtpFromEmail
  ) {
    const password = await decryptSmtpSecret(env, row.smtpPassEncrypted);
    return {
      mode: "custom_smtp",
      fromName,
      fromEmail: row.smtpFromEmail,
      replyTo,
      customSmtp: {
        host: row.smtpHost,
        port: row.smtpPort || 465,
        username: row.smtpUser,
        password,
      },
    };
  }

  const handle = (row?.senderHandle || user.username).toLowerCase();
  return {
    mode: "byzo",
    fromName,
    fromEmail: `${handle}@${domain}`,
    replyTo,
  };
}

export function computePaymentItemStatus(
  amountCents: number,
  paidCents: number,
  requestedStatus: PaymentItemStatus
): PaymentItemStatus {
  if (amountCents > 0 && paidCents >= amountCents) {
    return "paid";
  }
  if (paidCents > 0) {
    return "partial";
  }
  if (requestedStatus === "paid" || requestedStatus === "partial") {
    return "due";
  }
  return requestedStatus;
}

export function statusLabelForEmail(status: string): string {
  switch (status) {
    case "paid":
      return "Paid in full";
    case "partial":
      return "Partially paid";
    case "due":
      return "Due";
    case "upcoming":
      return "Upcoming";
    case "draft":
      return "Draft";
    default:
      return status;
  }
}

export interface ClientDueSnapshot {
  items: PaymentDueEmailItem[];
  totalsByCurrency: CurrencyTotalLine[];
  totalsCentsByCurrency: Record<string, number>;
}

export async function buildClientDueSnapshot(
  db: DrizzleD1Database<typeof schema>,
  userId: string,
  clientId: string
): Promise<ClientDueSnapshot> {
  const rawItems = await db
    .select()
    .from(schema.paymentItems)
    .where(
      and(
        eq(schema.paymentItems.userId, userId),
        eq(schema.paymentItems.clientId, clientId)
      )
    )
    .orderBy(asc(schema.paymentItems.sortOrder), asc(schema.paymentItems.createdAt));

  const projectIds = Array.from(
    new Set(rawItems.map((i) => i.projectId).filter((id): id is string => Boolean(id)))
  );
  const projectMap = new Map<string, string>();
  if (projectIds.length > 0) {
    const projectRows = await db
      .select({ id: schema.projects.id, name: schema.projects.name })
      .from(schema.projects)
      .where(inArray(schema.projects.id, projectIds));
    for (const p of projectRows) {
      projectMap.set(p.id, p.name);
    }
  }

  const emailItems: PaymentDueEmailItem[] = [];
  const totalsCentsByCurrency: Record<string, number> = {};

  for (const item of rawItems) {
    if (item.status !== "due" && item.status !== "partial") continue;
    const dueCents = Math.max(0, item.amountCents - item.paidCents);
    if (dueCents <= 0) continue;

    const currency = (item.currency || "USD").toUpperCase();
    totalsCentsByCurrency[currency] =
      (totalsCentsByCurrency[currency] || 0) + dueCents;

    emailItems.push({
      kind: item.kind === "monthly" ? "monthly" : "milestone",
      projectName: item.projectId ? projectMap.get(item.projectId) || null : null,
      title: item.title,
      billingMonth: item.billingMonth,
      currency,
      amountFormatted: formatMinorAmount(item.amountCents, currency),
      paidFormatted: formatMinorAmount(item.paidCents, currency),
      dueFormatted: formatMinorAmount(dueCents, currency),
    });
  }

  const totalsByCurrency: CurrencyTotalLine[] = Object.entries(
    totalsCentsByCurrency
  ).map(([currency, dueCents]) => ({
    currency,
    dueFormatted: formatMinorAmount(dueCents, currency),
  }));

  return {
    items: emailItems,
    totalsByCurrency,
    totalsCentsByCurrency,
  };
}

export function formatUtcMonthMeta(date: Date): {
  periodKey: string;
  monthLabel: string;
  asOfLabel: string;
} {
  const year = date.getUTCFullYear();
  const monthIdx = date.getUTCMonth();
  const day = date.getUTCDate();
  const periodKey = `${year}-${String(monthIdx + 1).padStart(2, "0")}`;
  const monthName = new Intl.DateTimeFormat("en-US", {
    month: "long",
    timeZone: "UTC",
  }).format(date);
  return {
    periodKey,
    monthLabel: `${monthName} ${year}`,
    asOfLabel: `${monthName} ${day}, ${year}`,
  };
}

export async function dispatchClientMonthlySummary(params: {
  env: PaymentEnv;
  db: DrizzleD1Database<typeof schema>;
  user: { id: string; username: string; email: string };
  client: schema.Client;
  nowDate?: Date;
  periodKey?: string;
}): Promise<{ sent: boolean; skipped?: string; error?: string; subject?: string }> {
  const { env, db, user, client } = params;
  if (!client.billingEmail) {
    return { sent: false, skipped: "No billing email configured for client" };
  }

  const snapshot = await buildClientDueSnapshot(db, user.id, client.id);
  if (snapshot.items.length === 0) {
    return { sent: false, skipped: "No open due balances for client" };
  }

  const nowDate = params.nowDate || new Date();
  const meta = formatUtcMonthMeta(nowDate);
  const periodKey = params.periodKey ?? meta.periodKey;

  let sender: ResolvedSenderIdentity;
  try {
    sender = await resolveUserSender(env, db, user);
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Failed to load mail sender settings";
    return { sent: false, error: msg };
  }

  const mail = buildMonthlyDueSummaryEmail({
    clientName: client.name,
    senderName: sender.fromName,
    replyTo: sender.replyTo,
    monthLabel: meta.monthLabel,
    asOfLabel: meta.asOfLabel,
    items: snapshot.items,
    totalsByCurrency: snapshot.totalsByCurrency,
  });

  const res = await sendMail(env, {
    to: client.billingEmail,
    subject: mail.subject,
    html: mail.html,
    text: mail.text,
    fromName: sender.fromName,
    fromEmail: sender.fromEmail,
    ...(sender.replyTo ? { replyTo: sender.replyTo } : {}),
    customSmtp: sender.customSmtp,
  });

  await db.insert(schema.paymentEmailLogs).values({
    id: crypto.randomUUID(),
    userId: user.id,
    clientId: client.id,
    recipientEmail: client.billingEmail,
    kind: "monthly_due_summary",
    periodKey,
    subject: mail.subject,
    summaryJson: JSON.stringify({
      itemCount: snapshot.items.length,
      totalsByCurrency: snapshot.totalsByCurrency,
      fromEmail: sender.fromEmail,
    }),
    status: res.success ? "sent" : "failed",
    errorMessage: res.success ? "" : res.error || "Delivery failed",
    sentAt: Date.now(),
  });

  return {
    sent: res.success,
    error: res.success ? undefined : res.error || "Email delivery failed",
    subject: mail.subject,
  };
}

export async function dispatchClientMilestoneUpdate(params: {
  env: PaymentEnv;
  db: DrizzleD1Database<typeof schema>;
  user: { id: string; username: string; email: string };
  client: schema.Client;
  item: schema.PaymentItem;
  projectName: string | null;
}): Promise<{ sent: boolean; skipped?: string; error?: string }> {
  const { env, db, user, client, item, projectName } = params;
  if (!client.billingEmail) {
    return { sent: false, skipped: "No billing email configured" };
  }
  if (client.autoEmailEnabled !== 1) {
    return { sent: false, skipped: "Automatic client emails are paused" };
  }

  let sender: ResolvedSenderIdentity;
  try {
    sender = await resolveUserSender(env, db, user);
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Failed to load mail sender settings";
    return { sent: false, error: msg };
  }

  const snapshot = await buildClientDueSnapshot(db, user.id, client.id);
  const currency = (item.currency || "USD").toUpperCase();
  const dueCents = Math.max(0, item.amountCents - item.paidCents);
  const isPaidInFull = item.status === "paid" || (item.amountCents > 0 && dueCents === 0);

  const mail = buildMilestoneUpdateEmail({
    clientName: client.name,
    senderName: sender.fromName,
    replyTo: sender.replyTo,
    projectName,
    itemTitle: item.title,
    itemKind: item.kind === "monthly" ? "monthly" : "milestone",
    statusLabel: statusLabelForEmail(item.status),
    amountFormatted: formatMinorAmount(item.amountCents, currency),
    paidFormatted: formatMinorAmount(item.paidCents, currency),
    dueFormatted: formatMinorAmount(dueCents, currency),
    isPaidInFull,
    allOpenItems: snapshot.items,
    totalsByCurrency: snapshot.totalsByCurrency,
  });

  const res = await sendMail(env, {
    to: client.billingEmail,
    subject: mail.subject,
    html: mail.html,
    text: mail.text,
    fromName: sender.fromName,
    fromEmail: sender.fromEmail,
    ...(sender.replyTo ? { replyTo: sender.replyTo } : {}),
    customSmtp: sender.customSmtp,
  });

  await db.insert(schema.paymentEmailLogs).values({
    id: crypto.randomUUID(),
    userId: user.id,
    clientId: client.id,
    recipientEmail: client.billingEmail,
    kind: "milestone_update",
    periodKey: item.id,
    subject: mail.subject,
    summaryJson: JSON.stringify({
      itemId: item.id,
      projectName,
      title: item.title,
      amountCents: item.amountCents,
      paidCents: item.paidCents,
      dueCents,
      currency,
      fromEmail: sender.fromEmail,
    }),
    status: res.success ? "sent" : "failed",
    errorMessage: res.success ? "" : res.error || "Delivery failed",
    sentAt: Date.now(),
  });

  return {
    sent: res.success,
    error: res.success ? undefined : res.error || "Email delivery failed",
  };
}

/**
 * Day-1 monthly cron runner: sends a calm balance summary to every client
 * that has a billingEmail, autoEmailEnabled === 1, and an open due balance > 0.
 * Deduplicated per (clientId, periodKey = YYYY-MM) via payment_email_logs.
 */
export async function runMonthlyClientDueEmails(env: PaymentEnv): Promise<void> {
  const nowDate = new Date();
  if (nowDate.getUTCDate() !== 1) {
    return;
  }

  const db = drizzle(env.DB, { schema });
  const { periodKey } = formatUtcMonthMeta(nowDate);

  const activeUsers = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.status, "active"));

  for (const user of activeUsers) {
    if (user.emailVerified !== 1) continue;

    const userClients = await db
      .select()
      .from(schema.clients)
      .where(eq(schema.clients.userId, user.id));

    for (const client of userClients) {
      if (!client.billingEmail || client.autoEmailEnabled !== 1) continue;

      const alreadySent = await db
        .select({ id: schema.paymentEmailLogs.id })
        .from(schema.paymentEmailLogs)
        .where(
          and(
            eq(schema.paymentEmailLogs.clientId, client.id),
            eq(schema.paymentEmailLogs.kind, "monthly_due_summary"),
            eq(schema.paymentEmailLogs.periodKey, periodKey),
            eq(schema.paymentEmailLogs.status, "sent")
          )
        )
        .get();

      if (alreadySent) continue;

      await dispatchClientMonthlySummary({
        env,
        db,
        user,
        client,
        nowDate,
        periodKey,
      });
    }
  }
}
