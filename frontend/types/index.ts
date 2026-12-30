export interface UserProfile {
  id: string;
  email: string;
  username: string;
  role: "user" | "admin";
  status: "active" | "suspended";
  emailVerified: boolean;
  createdAt: number;
}

export interface AdminUserRow extends UserProfile {
  counts: {
    clients: number;
    projects: number;
    services: number;
  };
}

export interface AdminStats {
  users: {
    total: number;
    active: number;
    suspended: number;
    admins: number;
  };
  resources: {
    clients: number;
    projects: number;
    services: number;
  };
}

export type BillingType = "none" | "monthly" | "project" | "both";
export type PaymentItemKind = "monthly" | "milestone";
export type PaymentItemStatus = "draft" | "upcoming" | "due" | "partial" | "paid";
export type MailSenderMode = "byzo" | "custom_smtp";

export interface Client {
  id: string;
  userId?: string | null;
  name: string;
  notes: string;
  billingEmail?: string;
  billingType?: BillingType;
  defaultCurrency?: string;
  autoEmailEnabled?: number;
  createdAt: number;
  updatedAt: number;
}

export type ProjectStatus = "active" | "paused" | "archived";
export type ServiceTier = "" | "free" | "paid" | "trial";

export interface Project {
  id: string;
  clientId: string;
  name: string;
  details: string;
  liveUrl: string;
  repoUrl: string;
  status: ProjectStatus;
  createdAt: number;
  updatedAt: number;
}

export interface Service {
  id: string;
  projectId: string;
  name: string;
  description: string;
  ownerEmail: string;
  dashboardUrl: string;
  tier: ServiceTier;
  renewalDate: string;
  lastReminderSentAt?: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface ProjectWithServices extends Project {
  services: Service[];
}

export interface ClientWithProjects extends Client {
  projects: ProjectWithServices[];
}

export interface TreeData {
  clients: ClientWithProjects[];
}

export interface ExportData {
  version: number;
  exportedAt: string;
  clients: ClientWithProjects[];
  paymentItems?: PaymentItemWithRecords[];
}

export interface PaymentRecord {
  id: string;
  userId: string;
  paymentItemId: string;
  amountCents: number;
  paidAt: number;
  method: string;
  note: string;
  createdAt: number;
}

export interface PaymentItem {
  id: string;
  userId: string;
  clientId: string;
  projectId: string | null;
  kind: PaymentItemKind;
  title: string;
  notes: string;
  billingMonth: string;
  currency: string;
  amountCents: number;
  paidCents: number;
  status: PaymentItemStatus;
  dueDate: string;
  sortOrder: number;
  createdAt: number;
  updatedAt: number;
}

export interface PaymentItemWithRecords extends PaymentItem {
  records: PaymentRecord[];
}

export interface PaymentsSummary {
  receivedAllTimeByCurrency: Record<string, number>;
  receivedThisMonthByCurrency: Record<string, number>;
  dueNowByCurrency: Record<string, number>;
  openItemCount: number;
  clientsWithDueCount: number;
  nextMonthlyEmailDate: string;
}

export interface PaymentsResponse {
  items: PaymentItemWithRecords[];
  summary: PaymentsSummary;
}

export interface PaymentEmailDispatchResult {
  sent: boolean;
  skipped?: string;
  error?: string;
}

export interface PaymentEmailPreview {
  canSend: boolean;
  reason?: string;
  to: string;
  fromName: string;
  fromEmail: string;
  replyTo: string;
  subject: string;
  text: string;
  itemCount: number;
  totalsByCurrency: Array<{ currency: string; dueFormatted: string }>;
}

export interface PaymentEmailLog {
  id: string;
  userId: string;
  clientId: string;
  recipientEmail: string;
  kind: "monthly_due_summary" | "milestone_update";
  periodKey: string;
  subject: string;
  summaryJson: string;
  status: "sent" | "failed";
  errorMessage: string;
  sentAt: number;
}

export interface UserMailSettingsPublic {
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

export type AiAction =
  | { type: "create_client"; tempId?: string; name: string; notes?: string }
  | {
      type: "update_client";
      clientId: string;
      clientName?: string;
      name?: string;
      notes?: string;
    }
  | { type: "delete_client"; clientId: string; clientName?: string }
  | {
      type: "create_project";
      tempId?: string;
      clientId: string;
      clientName?: string;
      name: string;
      details?: string;
      liveUrl?: string;
      repoUrl?: string;
      status?: ProjectStatus;
    }
  | {
      type: "update_project";
      projectId: string;
      projectName?: string;
      name?: string;
      details?: string;
      liveUrl?: string;
      repoUrl?: string;
      status?: ProjectStatus;
    }
  | { type: "delete_project"; projectId: string; projectName?: string }
  | {
      type: "create_service";
      projectId: string;
      projectName?: string;
      name: string;
      description?: string;
      ownerEmail?: string;
      dashboardUrl?: string;
      tier?: ServiceTier;
      renewalDate?: string;
    }
  | {
      type: "update_service";
      serviceId: string;
      serviceName?: string;
      name?: string;
      description?: string;
      ownerEmail?: string;
      dashboardUrl?: string;
      tier?: ServiceTier;
      renewalDate?: string;
    }
  | { type: "delete_service"; serviceId: string; serviceName?: string };

export interface AiChatResponse {
  reply: string;
  proposedActions: AiAction[];
}

export interface AiExecuteResponse {
  ok: boolean;
  appliedCount: number;
  results: string[];
  focusClientId?: string;
  focusProjectId?: string;
}

export interface ApiKeyItem {
  id: string;
  name: string;
  keyPrefix: string;
  lastUsedAt: number | null;
  createdAt: number;
}
