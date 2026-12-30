import { WorkerMailer, LogLevel } from "worker-mailer";

export interface MailerEnv {
  BYZO_MAIL_API_URL?: string;
  BYZO_MAIL_API_KEY?: string;
  SMTP_HOST?: string;
  SMTP_PORT?: string;
  SMTP_USER?: string;
  SMTP_PASS?: string;
  DEFAULT_FROM_EMAIL?: string;
  DEFAULT_FROM_NAME?: string;
  ENVIRONMENT?: string;
}

export interface CustomSmtpConfig {
  host: string;
  port: number;
  username: string;
  password: string;
}

export interface SendMailOptions {
  to: string;
  subject: string;
  html: string;
  text: string;
  fromName?: string;
  fromEmail?: string;
  replyTo?: string;
  customSmtp?: CustomSmtpConfig;
}

export async function sendMail(
  env: MailerEnv,
  options: SendMailOptions
): Promise<{ success: boolean; error?: string }> {
  const recipients = options.to;
  const resolvedFromEmail =
    options.fromEmail || env.DEFAULT_FROM_EMAIL || "devnote@byzo.cc";
  const resolvedFromName =
    options.fromName || env.DEFAULT_FROM_NAME || "DevNote";

  // 0. If user configured a custom SMTP server, send strictly via their SMTP (no fallback to byzo.cc)
  if (options.customSmtp) {
    try {
      const { host, port, username, password } = options.customSmtp;
      const secure = port === 465;
      await WorkerMailer.send(
        {
          host,
          port,
          secure,
          credentials: { username, password },
          authType: ["login", "plain"],
          logLevel: LogLevel.WARN,
        },
        {
          from: { name: resolvedFromName, email: resolvedFromEmail },
          to: Array.isArray(recipients) ? recipients : [recipients],
          ...(options.replyTo ? { reply: options.replyTo } : {}),
          subject: options.subject,
          html: options.html,
          text: options.text,
        }
      );
      return { success: true };
    } catch (smtpErr: unknown) {
      const msg =
        smtpErr instanceof Error ? smtpErr.message : "Custom SMTP delivery failed";
      console.error("[devnote-mail] Custom SMTP failed:", msg);
      return { success: false, error: msg };
    }
  }

  const apiUrl = (
    env.BYZO_MAIL_API_URL || "https://byzo-mail.gudg.workers.dev"
  ).replace(/\/+$/, "");
  const apiKey = env.BYZO_MAIL_API_KEY || "byzo_mail_sec_9942a1bc7e10884";

  // 1. Primary: centralized byzo-mail service
  if (apiUrl && apiKey) {
    try {
      const res = await fetch(`${apiUrl}/v1/send`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          app: "devnote",
          to: recipients,
          subject: options.subject,
          html: options.html,
          text: options.text,
          fromName: resolvedFromName,
          fromEmail: resolvedFromEmail,
          ...(options.replyTo ? { replyTo: options.replyTo } : {}),
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        error?: string;
      };

      if (res.ok && data.success) {
        return { success: true };
      }
      console.warn(
        `[devnote-mail] byzo-mail rejected send (${res.status}): ${data.error || "unknown"}. Falling back to direct SMTP.`
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to reach byzo-mail";
      console.warn(
        `[devnote-mail] byzo-mail dispatch failed: ${message}. Falling back to direct SMTP.`
      );
    }
  }

  // 2. Fallback: direct SMTP via worker-mailer (immune to byzo-mail/mail-bridge outages)
  const smtpPass = env.SMTP_PASS;
  if (smtpPass) {
    try {
      const host = env.SMTP_HOST || "mail.xrorx.com";
      const port = Number(env.SMTP_PORT || 465);
      const secure = port === 465;
      const user = env.SMTP_USER || "support@byzo.cc";

      await WorkerMailer.send(
        {
          host,
          port,
          secure,
          credentials: { username: user, password: smtpPass },
          authType: ["login", "plain"],
          logLevel: LogLevel.WARN,
        },
        {
          from: { name: resolvedFromName, email: resolvedFromEmail },
          to: Array.isArray(recipients) ? recipients : [recipients],
          ...(options.replyTo ? { reply: options.replyTo } : {}),
          subject: options.subject,
          html: options.html,
          text: options.text,
        }
      );
      return { success: true };
    } catch (smtpErr: unknown) {
      console.error(
        "[devnote-mail] SMTP fallback failed:",
        smtpErr instanceof Error ? smtpErr.message : smtpErr
      );
    }
  }

  // 3. Local dev fallback (no credentials configured)
  if (!smtpPass && !env.BYZO_MAIL_API_KEY) {
    console.warn(
      "[devnote-mail] No mail credentials configured; logging email to console (dev only)."
    );
    console.log(
      `From: ${resolvedFromName} <${resolvedFromEmail}>\nTo: ${recipients}\nSubject: ${options.subject}`
    );
    return { success: true };
  }

  return { success: false, error: "Email delivery failed" };
}

export function generateSixDigitCode(): string {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return String(100000 + (arr[0] % 900000));
}

export function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return email;
  if (local.length <= 2) {
    return `${local[0]}*@${domain}`;
  }
  if (local.length <= 4) {
    return `${local[0]}**${local.slice(-1)}@${domain}`;
  }
  const start = local.slice(0, 2);
  const end = local.slice(-2);
  return `${start}${"*".repeat(Math.max(2, local.length - 4))}${end}@${domain}`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderEmailShell(params: {
  title: string;
  heading: string;
  intro: string;
  code: string;
  expiryText: string;
  metaLine?: string;
  footerNote: string;
}): string {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(params.title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f6f7f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111827;">
  <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color:#f6f7f9;padding:32px 16px;">
    <tr>
      <td align="center">
        <table width="100%" border="0" cellspacing="0" cellpadding="0" style="max-width:520px;background-color:#ffffff;border:1px solid #dfe3ea;border-radius:12px;overflow:hidden;">
          <tr>
            <td style="padding:18px 24px;border-bottom:1px solid #dfe3ea;background-color:#ffffff;">
              <span style="font-size:15px;font-weight:700;color:#111827;letter-spacing:-0.2px;">devnote</span>
              <span style="font-size:12px;color:#5f6672;margin-left:8px;">by Byzo</span>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 24px;">
              <h1 style="margin:0 0 8px 0;font-size:19px;font-weight:700;color:#111827;">${escapeHtml(params.heading)}</h1>
              <p style="margin:0 0 20px 0;font-size:14px;line-height:22px;color:#4b5563;">${escapeHtml(params.intro)}</p>
              <div style="margin:20px 0;padding:18px;background-color:#f6f7f9;border:1px solid #dfe3ea;border-radius:10px;text-align:center;">
                <div style="font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:32px;font-weight:700;letter-spacing:8px;color:#4c3d8f;">${escapeHtml(params.code)}</div>
                <div style="font-size:12px;color:#5f6672;margin-top:6px;">${escapeHtml(params.expiryText)}</div>
              </div>
              ${
                params.metaLine
                  ? `<p style="margin:0 0 14px 0;font-size:12px;line-height:18px;color:#5f6672;background-color:#f6f7f9;padding:10px 12px;border-radius:8px;border:1px solid #e5e7eb;">${escapeHtml(params.metaLine)}</p>`
                  : ""
              }
              <p style="margin:0;font-size:13px;line-height:20px;color:#6b7280;">${escapeHtml(params.footerNote)}</p>
            </td>
          </tr>
          <tr>
            <td style="padding:14px 24px;border-top:1px solid #e5e7eb;font-size:12px;color:#6b7280;background-color:#fafafa;">
              devnote &middot; Built by Byzo (byzo.cc)
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildSignupVerificationEmail(code: string): {
  subject: string;
  html: string;
  text: string;
} {
  const subject = `Your devnote verification code: ${code}`;
  return {
    subject,
    html: renderEmailShell({
      title: subject,
      heading: "Verify your email address",
      intro:
        "Enter the 6-digit verification code below to activate your devnote account.",
      code,
      expiryText: "Expires in 15 minutes",
      footerNote:
        "If you did not create a devnote account, you can safely ignore this email.",
    }),
    text: `Your devnote verification code is: ${code}\n\nThis code expires in 15 minutes.`,
  };
}

export function buildNewDeviceLoginEmail(
  code: string,
  meta: { ip: string; userAgent: string }
): { subject: string; html: string; text: string } {
  const subject = `Your devnote sign-in code: ${code}`;
  const deviceSummary = `IP: ${meta.ip} | Device: ${meta.userAgent.slice(0, 90) || "Unknown browser"}`;
  return {
    subject,
    html: renderEmailShell({
      title: subject,
      heading: "Sign-in from a new device",
      intro:
        "We noticed a sign-in attempt to your devnote account from an unrecognized device. Enter the 6-digit code below to continue.",
      code,
      expiryText: "Expires in 10 minutes",
      metaLine: deviceSummary,
      footerNote:
        "If this wasn't you, ignore this email and change your password immediately.",
    }),
    text: `Your devnote new-device sign-in code is: ${code}\n\n${deviceSummary}\nExpires in 10 minutes.`,
  };
}

export function buildPasswordResetEmail(code: string): {
  subject: string;
  html: string;
  text: string;
} {
  const subject = `Reset your devnote password: ${code}`;
  return {
    subject,
    html: renderEmailShell({
      title: subject,
      heading: "Reset your password",
      intro:
        "We received a request to reset the password for your devnote account. Enter the 6-digit code below to choose a new password.",
      code,
      expiryText: "Expires in 15 minutes",
      footerNote:
        "If you did not request a password reset, your account remains secure and you can ignore this email.",
    }),
    text: `Your devnote password reset code is: ${code}\n\nThis code expires in 15 minutes.`,
  };
}

export interface RenewalAlertItem {
  clientName: string;
  projectName: string;
  serviceName: string;
  ownerEmail: string;
  tier: string;
  renewalDate: string;
  daysUntil: number;
  dashboardUrl: string;
}

export function buildRenewalReminderEmail(items: RenewalAlertItem[]): {
  subject: string;
  html: string;
  text: string;
} {
  const count = items.length;
  const subject =
    count === 1
      ? `Renewal reminder: ${items[0].serviceName} (${items[0].projectName})`
      : `Renewal reminder: ${count} services renewing soon`;

  const rowsHtml = items
    .map((item) => {
      const timing =
        item.daysUntil < 0
          ? `${Math.abs(item.daysUntil)}d overdue`
          : item.daysUntil === 0
            ? "Today"
            : `In ${item.daysUntil}d`;
      const safeLink =
        item.dashboardUrl && /^https?:\/\//i.test(item.dashboardUrl)
          ? `<div style="margin-top:4px;"><a href="${escapeHtml(item.dashboardUrl)}" style="font-size:12px;color:#4c3d8f;text-decoration:underline;">Open dashboard</a></div>`
          : "";
      return `<tr>
        <td style="padding:12px;border-bottom:1px solid #e5e7eb;vertical-align:top;">
          <div style="font-size:14px;font-weight:600;color:#111827;">${escapeHtml(item.serviceName)}</div>
          <div style="font-size:12px;color:#5f6672;margin-top:2px;">${escapeHtml(item.clientName)} / ${escapeHtml(item.projectName)}</div>
          ${item.ownerEmail ? `<div style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;color:#374151;margin-top:4px;">${escapeHtml(item.ownerEmail)}</div>` : ""}
          ${safeLink}
        </td>
        <td style="padding:12px;border-bottom:1px solid #e5e7eb;text-align:right;vertical-align:top;white-space:nowrap;">
          <div style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:13px;font-weight:600;color:#111827;">${escapeHtml(item.renewalDate)}</div>
          <div style="font-size:12px;color:${item.daysUntil <= 2 ? "#b91c1c" : "#b45309"};margin-top:2px;">${escapeHtml(timing)}</div>
        </td>
      </tr>`;
    })
    .join("");

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f6f7f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111827;">
  <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color:#f6f7f9;padding:32px 16px;">
    <tr>
      <td align="center">
        <table width="100%" border="0" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#ffffff;border:1px solid #dfe3ea;border-radius:12px;overflow:hidden;">
          <tr>
            <td style="padding:18px 24px;border-bottom:1px solid #dfe3ea;">
              <span style="font-size:15px;font-weight:700;color:#111827;">devnote</span>
              <span style="font-size:12px;color:#5f6672;margin-left:8px;">Renewal Alert</span>
            </td>
          </tr>
          <tr>
            <td style="padding:24px;">
              <h1 style="margin:0 0 8px 0;font-size:18px;font-weight:700;color:#111827;">Upcoming service renewals</h1>
              <p style="margin:0 0 18px 0;font-size:14px;line-height:22px;color:#4b5563;">The following services in your devnote workspace have renewal or free-tier expiry dates within the next 7 days:</p>
              <table width="100%" border="0" cellspacing="0" cellpadding="0" style="border:1px solid #e5e7eb;border-radius:8px;border-collapse:collapse;overflow:hidden;">
                ${rowsHtml}
              </table>
              <div style="margin-top:20px;">
                <a href="https://devnote.byzo.cc/app/?v=renewals" style="display:inline-block;padding:10px 18px;background-color:#4c3d8f;color:#ffffff;text-decoration:none;font-weight:600;font-size:13px;border-radius:8px;">Review in devnote</a>
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:14px 24px;border-top:1px solid #e5e7eb;font-size:12px;color:#6b7280;background-color:#fafafa;">
              devnote &middot; Built by Byzo (byzo.cc)
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const textLines = items.map(
    (item) =>
      `- ${item.serviceName} (${item.clientName} / ${item.projectName}): ${item.renewalDate}${item.ownerEmail ? ` | ${item.ownerEmail}` : ""}`
  );

  return {
    subject,
    html,
    text: `Upcoming service renewals in devnote:\n\n${textLines.join("\n")}\n\nOpen https://devnote.byzo.cc/app/?v=renewals`,
  };
}

export interface PaymentDueEmailItem {
  kind: "monthly" | "milestone";
  projectName: string | null;
  title: string;
  billingMonth: string;
  currency: string;
  amountFormatted: string;
  paidFormatted: string;
  dueFormatted: string;
}

export interface CurrencyTotalLine {
  currency: string;
  dueFormatted: string;
}

export function buildMonthlyDueSummaryEmail(params: {
  clientName: string;
  senderName: string;
  replyTo?: string;
  monthLabel: string; // e.g. "January 2027"
  asOfLabel: string; // e.g. "January 1, 2027"
  items: PaymentDueEmailItem[];
  totalsByCurrency: CurrencyTotalLine[];
}): { subject: string; html: string; text: string } {
  const subject = `${params.monthLabel} project summary — ${params.clientName}`;

  const rowsHtml = params.items
    .map((item) => {
      const heading =
        item.kind === "milestone" && item.projectName
          ? item.projectName
          : item.title;
      const subline =
        item.kind === "milestone" && item.projectName
          ? item.title
          : [
              item.projectName ? item.projectName : null,
              item.billingMonth ? `Monthly (${item.billingMonth})` : "Monthly",
            ]
              .filter(Boolean)
              .join(" · ");

      return `<tr>
        <td style="padding:10px 12px 10px 0;border-bottom:1px solid #e5e7eb;vertical-align:top;">
          <div style="font-weight:600;color:#111827;">${escapeHtml(heading)}</div>
          <div style="font-size:12px;color:#6b7280;margin-top:2px;">${escapeHtml(subline)}</div>
        </td>
        <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;text-align:right;vertical-align:top;white-space:nowrap;color:#4b5563;">${escapeHtml(item.amountFormatted)}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;text-align:right;vertical-align:top;white-space:nowrap;color:#4b5563;">${escapeHtml(item.paidFormatted)}</td>
        <td style="padding:10px 0 10px 8px;border-bottom:1px solid #e5e7eb;text-align:right;vertical-align:top;white-space:nowrap;font-weight:600;color:#111827;">${escapeHtml(item.dueFormatted)}</td>
      </tr>`;
    })
    .join("");

  const totalsHtml = params.totalsByCurrency
    .map(
      (t) => `<tr>
        <td colspan="3" style="padding:10px 12px 4px 0;font-weight:600;color:#111827;">Total remaining${params.totalsByCurrency.length > 1 ? ` (${escapeHtml(t.currency)})` : ""}</td>
        <td style="padding:10px 0 4px 8px;text-align:right;white-space:nowrap;font-weight:700;color:#111827;">${escapeHtml(t.dueFormatted)}</td>
      </tr>`
    )
    .join("");

  // Lightweight, left-aligned personal email layout (high text-to-HTML ratio, no boxed marketing wrapper)
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
</head>
<body style="margin:0;padding:16px;background-color:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:14px;line-height:1.6;color:#1f2937;">
  <div style="max-width:560px;">
    <p style="margin:0 0 14px 0;">Hi ${escapeHtml(params.clientName)},</p>
    <p style="margin:0 0 18px 0;">Here is a quick summary of open project amounts as of ${escapeHtml(params.asOfLabel)}:</p>
    <table width="100%" border="0" cellspacing="0" cellpadding="0" style="border-collapse:collapse;font-size:13px;margin:0 0 18px 0;">
      <thead>
        <tr>
          <th align="left" style="padding:6px 12px 8px 0;border-bottom:1px solid #d1d5db;font-size:12px;font-weight:600;color:#6b7280;">Project / Item</th>
          <th align="right" style="padding:6px 8px 8px 8px;border-bottom:1px solid #d1d5db;font-size:12px;font-weight:600;color:#6b7280;">Total</th>
          <th align="right" style="padding:6px 8px 8px 8px;border-bottom:1px solid #d1d5db;font-size:12px;font-weight:600;color:#6b7280;">Paid</th>
          <th align="right" style="padding:6px 0 8px 8px;border-bottom:1px solid #d1d5db;font-size:12px;font-weight:600;color:#6b7280;">Remaining</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
        ${totalsHtml}
      </tbody>
    </table>
    <p style="margin:0 0 14px 0;color:#4b5563;">Just sharing this for your records. Let me know if anything looks off or needs updating.</p>
    <p style="margin:0;">Best,<br />${escapeHtml(params.senderName)}</p>
  </div>
</body>
</html>`;

  const textItems = params.items.map((item) => {
    const label =
      item.kind === "milestone" && item.projectName
        ? `${item.projectName} — ${item.title}`
        : item.projectName
          ? `${item.projectName} — ${item.title}`
          : item.title;
    return `- ${label}\n  Total: ${item.amountFormatted} | Paid: ${item.paidFormatted} | Remaining: ${item.dueFormatted}`;
  });
  const textTotals = params.totalsByCurrency.map(
    (t) =>
      `Total remaining${params.totalsByCurrency.length > 1 ? ` (${t.currency})` : ""}: ${t.dueFormatted}`
  );

  const text = [
    `Hi ${params.clientName},`,
    "",
    `Here is a quick summary of open project amounts as of ${params.asOfLabel}:`,
    "",
    ...textItems,
    "",
    ...textTotals,
    "",
    "Just sharing this for your records. Let me know if anything looks off or needs updating.",
    "",
    "Best,",
    params.senderName,
  ].join("\n");

  return { subject, html, text };
}

export function buildMilestoneUpdateEmail(params: {
  clientName: string;
  senderName: string;
  replyTo?: string;
  projectName: string | null;
  itemTitle: string;
  itemKind: "monthly" | "milestone";
  statusLabel: string;
  amountFormatted: string;
  paidFormatted: string;
  dueFormatted: string;
  isPaidInFull: boolean;
  allOpenItems: PaymentDueEmailItem[];
  totalsByCurrency: CurrencyTotalLine[];
}): { subject: string; html: string; text: string } {
  const scopeLabel = params.projectName
    ? `${params.projectName} (${params.itemTitle})`
    : params.itemTitle;
  const subject =
    params.itemKind === "milestone"
      ? `Project update: ${scopeLabel}`
      : `Monthly update: ${scopeLabel}`;

  const introText =
    params.itemKind === "milestone" && params.projectName
      ? `Sharing an updated summary for ${params.projectName} — ${params.itemTitle}:`
      : `Sharing an updated summary for ${params.itemTitle}:`;

  const openBalanceSectionHtml =
    params.allOpenItems.length > 1 ||
    (params.allOpenItems.length === 1 && params.isPaidInFull)
      ? `<p style="margin:18px 0 8px 0;font-size:13px;font-weight:600;color:#111827;">Other open items</p>
        <table width="100%" border="0" cellspacing="0" cellpadding="0" style="border-collapse:collapse;font-size:13px;margin:0 0 18px 0;">
          <tbody>
            ${params.allOpenItems
              .map((item) => {
                const rowTitle =
                  item.kind === "milestone" && item.projectName
                    ? `${item.projectName} — ${item.title}`
                    : item.title;
                return `<tr>
                  <td style="padding:7px 12px 7px 0;border-bottom:1px solid #e5e7eb;color:#374151;">${escapeHtml(rowTitle)}</td>
                  <td style="padding:7px 0 7px 8px;border-bottom:1px solid #e5e7eb;text-align:right;white-space:nowrap;font-weight:600;color:#111827;">${escapeHtml(item.dueFormatted)}</td>
                </tr>`;
              })
              .join("")}
            ${params.totalsByCurrency
              .map(
                (t) => `<tr>
                  <td style="padding:9px 12px 4px 0;font-weight:600;color:#111827;">Total remaining${params.totalsByCurrency.length > 1 ? ` (${escapeHtml(t.currency)})` : ""}</td>
                  <td style="padding:9px 0 4px 8px;text-align:right;white-space:nowrap;font-weight:700;color:#111827;">${escapeHtml(t.dueFormatted)}</td>
                </tr>`
              )
              .join("")}
          </tbody>
        </table>`
      : "";

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
</head>
<body style="margin:0;padding:16px;background-color:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:14px;line-height:1.6;color:#1f2937;">
  <div style="max-width:560px;">
    <p style="margin:0 0 14px 0;">Hi ${escapeHtml(params.clientName)},</p>
    <p style="margin:0 0 16px 0;">${escapeHtml(introText)}</p>
    <table width="100%" border="0" cellspacing="0" cellpadding="0" style="border-collapse:collapse;font-size:13px;margin:0 0 16px 0;">
      <tbody>
        ${
          params.projectName
            ? `<tr>
          <td style="padding:7px 12px 7px 0;border-bottom:1px solid #e5e7eb;color:#6b7280;">Project</td>
          <td style="padding:7px 0;border-bottom:1px solid #e5e7eb;text-align:right;font-weight:600;color:#111827;">${escapeHtml(params.projectName)}</td>
        </tr>`
            : ""
        }
        <tr>
          <td style="padding:7px 12px 7px 0;border-bottom:1px solid #e5e7eb;color:#6b7280;">${params.itemKind === "milestone" ? "Milestone" : "Item"}</td>
          <td style="padding:7px 0;border-bottom:1px solid #e5e7eb;text-align:right;font-weight:600;color:#111827;">${escapeHtml(params.itemTitle)}</td>
        </tr>
        <tr>
          <td style="padding:7px 12px 7px 0;border-bottom:1px solid #e5e7eb;color:#6b7280;">Status</td>
          <td style="padding:7px 0;border-bottom:1px solid #e5e7eb;text-align:right;color:#111827;">${escapeHtml(params.statusLabel)}</td>
        </tr>
        <tr>
          <td style="padding:7px 12px 7px 0;border-bottom:1px solid #e5e7eb;color:#6b7280;">Total</td>
          <td style="padding:7px 0;border-bottom:1px solid #e5e7eb;text-align:right;color:#111827;">${escapeHtml(params.amountFormatted)}</td>
        </tr>
        <tr>
          <td style="padding:7px 12px 7px 0;border-bottom:1px solid #e5e7eb;color:#6b7280;">Paid so far</td>
          <td style="padding:7px 0;border-bottom:1px solid #e5e7eb;text-align:right;color:#111827;">${escapeHtml(params.paidFormatted)}</td>
        </tr>
        <tr>
          <td style="padding:9px 12px 4px 0;font-weight:600;color:#111827;">Remaining</td>
          <td style="padding:9px 0 4px 0;text-align:right;font-weight:700;color:#111827;">${params.isPaidInFull ? "Paid in full" : escapeHtml(params.dueFormatted)}</td>
        </tr>
      </tbody>
    </table>
    ${openBalanceSectionHtml}
    <p style="margin:0 0 14px 0;color:#4b5563;">Just keeping this updated for your records. Let me know if you have any questions.</p>
    <p style="margin:0;">Best,<br />${escapeHtml(params.senderName)}</p>
  </div>
</body>
</html>`;

  const textLines: string[] = [
    `Hi ${params.clientName},`,
    "",
    introText,
    "",
    ...(params.projectName ? [`Project: ${params.projectName}`] : []),
    `${params.itemKind === "milestone" ? "Milestone" : "Item"}: ${params.itemTitle}`,
    `Status: ${params.statusLabel}`,
    `Total: ${params.amountFormatted}`,
    `Paid so far: ${params.paidFormatted}`,
    `Remaining: ${params.isPaidInFull ? "Paid in full" : params.dueFormatted}`,
  ];

  if (
    params.allOpenItems.length > 1 ||
    (params.allOpenItems.length === 1 && params.isPaidInFull)
  ) {
    textLines.push("", "Other open items:");
    for (const item of params.allOpenItems) {
      const label =
        item.kind === "milestone" && item.projectName
          ? `${item.projectName} — ${item.title}`
          : item.title;
      textLines.push(`- ${label}: ${item.dueFormatted}`);
    }
    for (const t of params.totalsByCurrency) {
      textLines.push(
        `Total remaining${params.totalsByCurrency.length > 1 ? ` (${t.currency})` : ""}: ${t.dueFormatted}`
      );
    }
  }

  textLines.push(
    "",
    "Just keeping this updated for your records. Let me know if you have any questions.",
    "",
    "Best,",
    params.senderName
  );

  return { subject, html, text: textLines.join("\n") };
}
