import {
  AdminStats,
  AdminUserRow,
  AiAction,
  AiChatResponse,
  AiExecuteResponse,
  ApiKeyItem,
  BillingType,
  ClientWithProjects,
  ExportData,
  Client,
  MailSenderMode,
  PaymentEmailDispatchResult,
  PaymentEmailLog,
  PaymentEmailPreview,
  PaymentItemKind,
  PaymentItemStatus,
  PaymentItemWithRecords,
  PaymentRecord,
  PaymentsResponse,
  Project,
  Service,
  UserMailSettingsPublic,
  UserProfile,
} from "@/types";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ||
  (typeof window !== "undefined" && window.location.port === "3000"
    ? "http://localhost:8787"
    : "");

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
    this.name = "ApiError";
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const url = `${API_BASE}${path}`;
  const res = await fetch(url, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });

  if (!res.ok) {
    let errMsg = `Request failed (${res.status})`;
    try {
      const errJson = await res.json();
      if (errJson && typeof errJson.error === "string") {
        errMsg = errJson.error;
      } else if (errJson?.error?.issues?.[0]?.message) {
        errMsg = errJson.error.issues[0].message;
      }
    } catch {
      // fallback
    }
    throw new ApiError(errMsg, res.status);
  }

  return res.json();
}

export interface AuthStepResponse {
  ok: boolean;
  user?: UserProfile;
  requiresVerification?: boolean;
  email?: string;
  requiresDeviceVerification?: boolean;
  challengeId?: string;
  maskedEmail?: string;
}

export const api = {
  // Auth
  async signup(data: {
    email: string;
    username: string;
    password: string;
  }): Promise<AuthStepResponse> {
    return request<AuthStepResponse>("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async verifyEmail(data: {
    email: string;
    code: string;
  }): Promise<{ ok: boolean; user: UserProfile }> {
    return request<{ ok: boolean; user: UserProfile }>("/api/auth/verify-email", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async resendVerification(email: string): Promise<{ ok: boolean }> {
    return request<{ ok: boolean }>("/api/auth/resend-verification", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
  },

  async login(data: {
    identifier: string;
    password: string;
  }): Promise<AuthStepResponse> {
    return request<AuthStepResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async verifyDevice(data: {
    challengeId: string;
    code: string;
  }): Promise<{ ok: boolean; user: UserProfile }> {
    return request<{ ok: boolean; user: UserProfile }>("/api/auth/verify-device", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async forgotPassword(email: string): Promise<{ ok: boolean }> {
    return request<{ ok: boolean }>("/api/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
  },

  async resendForgotPassword(email: string): Promise<{ ok: boolean }> {
    return request<{ ok: boolean }>("/api/auth/resend-forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
  },

  async resetPassword(data: {
    email: string;
    code: string;
    newPassword: string;
  }): Promise<{ ok: boolean }> {
    return request<{ ok: boolean }>("/api/auth/reset-password", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async logout(): Promise<{ ok: boolean }> {
    return request<{ ok: boolean }>("/api/auth/logout", {
      method: "POST",
    });
  },

  async me(): Promise<{ authenticated: boolean; user: UserProfile }> {
    return request<{ authenticated: boolean; user: UserProfile }>("/api/me", {
      method: "GET",
    });
  },

  // Tree
  async getTree(): Promise<{ clients: ClientWithProjects[] }> {
    return request<{ clients: ClientWithProjects[] }>("/api/tree", {
      method: "GET",
    });
  },

  // Clients
  async createClient(data: {
    name: string;
    notes?: string;
    billingEmail?: string;
    billingType?: BillingType;
    defaultCurrency?: string;
    autoEmailEnabled?: boolean | 0 | 1;
  }): Promise<ClientWithProjects> {
    return request<ClientWithProjects>("/api/clients", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async updateClient(
    id: string,
    data: {
      name?: string;
      notes?: string;
      billingEmail?: string;
      billingType?: BillingType;
      defaultCurrency?: string;
      autoEmailEnabled?: boolean | 0 | 1;
    }
  ): Promise<Client> {
    return request<Client>(`/api/clients/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  async deleteClient(id: string): Promise<{ ok: boolean }> {
    return request<{ ok: boolean }>(`/api/clients/${id}`, {
      method: "DELETE",
    });
  },

  // Projects
  async createProject(data: {
    clientId: string;
    name: string;
    details?: string;
    liveUrl?: string;
    repoUrl?: string;
    status?: "active" | "paused" | "archived";
  }): Promise<Project & { services: Service[] }> {
    return request<Project & { services: Service[] }>("/api/projects", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async updateProject(
    id: string,
    data: {
      name?: string;
      details?: string;
      liveUrl?: string;
      repoUrl?: string;
      status?: "active" | "paused" | "archived";
    }
  ): Promise<Project> {
    return request<Project>(`/api/projects/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  async deleteProject(id: string): Promise<{ ok: boolean }> {
    return request<{ ok: boolean }>(`/api/projects/${id}`, {
      method: "DELETE",
    });
  },

  // Services
  async createService(data: {
    projectId: string;
    name: string;
    description?: string;
    ownerEmail?: string;
    dashboardUrl?: string;
    tier?: "" | "free" | "paid" | "trial";
    renewalDate?: string;
  }): Promise<Service> {
    return request<Service>("/api/services", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async updateService(
    id: string,
    data: {
      name?: string;
      description?: string;
      ownerEmail?: string;
      dashboardUrl?: string;
      tier?: "" | "free" | "paid" | "trial";
      renewalDate?: string;
    }
  ): Promise<Service> {
    return request<Service>(`/api/services/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  async deleteService(id: string): Promise<{ ok: boolean }> {
    return request<{ ok: boolean }>(`/api/services/${id}`, {
      method: "DELETE",
    });
  },

  // Export / Import
  async exportData(): Promise<ExportData> {
    return request<ExportData>("/api/export", {
      method: "GET",
    });
  },

  async importData(data: {
    clients: ClientWithProjects[];
    paymentItems?: PaymentItemWithRecords[];
  }): Promise<{ ok: boolean; count: number }> {
    return request<{ ok: boolean; count: number }>("/api/import", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // Payments & Client Reminders
  async getPayments(filters?: {
    clientId?: string;
    projectId?: string;
  }): Promise<PaymentsResponse> {
    const params = new URLSearchParams();
    if (filters?.clientId) params.set("clientId", filters.clientId);
    if (filters?.projectId) params.set("projectId", filters.projectId);
    const qs = params.toString();
    return request<PaymentsResponse>(`/api/payments${qs ? `?${qs}` : ""}`, {
      method: "GET",
    });
  },

  async createPaymentItem(data: {
    clientId: string;
    projectId?: string | null;
    kind: PaymentItemKind;
    title: string;
    notes?: string;
    billingMonth?: string;
    currency?: string;
    amountCents: number;
    initialPaidCents?: number;
    status?: PaymentItemStatus;
    dueDate?: string;
    sortOrder?: number;
    notifyClient?: boolean;
  }): Promise<{
    item: PaymentItemWithRecords;
    emailResult: PaymentEmailDispatchResult | null;
  }> {
    return request("/api/payments/items", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async updatePaymentItem(
    id: string,
    data: {
      projectId?: string | null;
      title?: string;
      notes?: string;
      billingMonth?: string;
      currency?: string;
      amountCents?: number;
      status?: PaymentItemStatus;
      dueDate?: string;
      sortOrder?: number;
      notifyClient?: boolean;
    }
  ): Promise<{
    item: PaymentItemWithRecords | null;
    emailResult: PaymentEmailDispatchResult | null;
  }> {
    return request(`/api/payments/items/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  async deletePaymentItem(id: string): Promise<{ ok: boolean }> {
    return request<{ ok: boolean }>(`/api/payments/items/${id}`, {
      method: "DELETE",
    });
  },

  async addPaymentRecord(
    itemId: string,
    data: {
      amountCents: number;
      paidAt?: number;
      method?: string;
      note?: string;
      notifyClient?: boolean;
    }
  ): Promise<{
    record: PaymentRecord;
    item: PaymentItemWithRecords | null;
    emailResult: PaymentEmailDispatchResult | null;
  }> {
    return request(`/api/payments/items/${itemId}/records`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async deletePaymentRecord(
    recordId: string
  ): Promise<{ ok: boolean; item: PaymentItemWithRecords | null }> {
    return request(`/api/payments/records/${recordId}`, {
      method: "DELETE",
    });
  },

  async getClientEmailPreview(clientId: string): Promise<PaymentEmailPreview> {
    return request<PaymentEmailPreview>(
      `/api/payments/clients/${clientId}/email-preview`,
      { method: "GET" }
    );
  },

  async sendClientDueSummary(
    clientId: string
  ): Promise<{ ok: boolean; subject?: string }> {
    return request<{ ok: boolean; subject?: string }>(
      `/api/payments/clients/${clientId}/send-summary`,
      { method: "POST" }
    );
  },

  async getPaymentEmailLogs(
    clientId?: string
  ): Promise<{ logs: PaymentEmailLog[] }> {
    const qs = clientId ? `?clientId=${encodeURIComponent(clientId)}` : "";
    return request<{ logs: PaymentEmailLog[] }>(
      `/api/payments/email-logs${qs}`,
      { method: "GET" }
    );
  },

  async getMailSettings(): Promise<{ settings: UserMailSettingsPublic }> {
    return request<{ settings: UserMailSettingsPublic }>(
      "/api/payments/mail-settings",
      { method: "GET" }
    );
  },

  async updateMailSettings(data: {
    mode: MailSenderMode;
    senderName?: string;
    senderHandle?: string;
    replyToEmail?: string;
    smtpHost?: string;
    smtpPort?: number;
    smtpUser?: string;
    smtpPass?: string;
    clearSmtpPassword?: boolean;
    smtpFromEmail?: string;
  }): Promise<{ settings: UserMailSettingsPublic }> {
    return request<{ settings: UserMailSettingsPublic }>(
      "/api/payments/mail-settings",
      {
        method: "PATCH",
        body: JSON.stringify(data),
      }
    );
  },

  async sendTestMail(): Promise<{ ok: boolean; sentTo: string; from: string }> {
    return request<{ ok: boolean; sentTo: string; from: string }>(
      "/api/payments/mail-settings/test",
      { method: "POST" }
    );
  },

  // Admin
  async getAdminStats(): Promise<AdminStats> {
    return request<AdminStats>("/api/admin/stats", { method: "GET" });
  },

  async getAdminUsers(q?: string): Promise<{ users: AdminUserRow[] }> {
    const query = q ? `?q=${encodeURIComponent(q)}` : "";
    return request<{ users: AdminUserRow[] }>(`/api/admin/users${query}`, {
      method: "GET",
    });
  },

  async updateAdminUser(
    id: string,
    data: { role?: "user" | "admin"; status?: "active" | "suspended" }
  ): Promise<{ user: UserProfile }> {
    return request<{ user: UserProfile }>(`/api/admin/users/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  async deleteAdminUser(id: string): Promise<{ ok: boolean }> {
    return request<{ ok: boolean }>(`/api/admin/users/${id}`, {
      method: "DELETE",
    });
  },

  // AI Assistant
  async aiChat(data: {
    messages: Array<{ role: "user" | "assistant"; content: string }>;
    activeClientId?: string;
    activeProjectId?: string;
  }): Promise<AiChatResponse> {
    return request<AiChatResponse>("/api/ai/chat", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async aiExecute(actions: AiAction[]): Promise<AiExecuteResponse> {
    return request<AiExecuteResponse>("/api/ai/execute", {
      method: "POST",
      body: JSON.stringify({ actions }),
    });
  },

  // Personal API Keys & MCP
  async getApiKeys(): Promise<{ keys: ApiKeyItem[] }> {
    return request<{ keys: ApiKeyItem[] }>("/api/keys", {
      method: "GET",
    });
  },

  async createApiKey(name: string): Promise<{ key: ApiKeyItem; rawKey: string }> {
    return request<{ key: ApiKeyItem; rawKey: string }>("/api/keys", {
      method: "POST",
      body: JSON.stringify({ name }),
    });
  },

  async deleteApiKey(id: string): Promise<{ ok: boolean }> {
    return request<{ ok: boolean }>(`/api/keys/${id}`, {
      method: "DELETE",
    });
  },
};
