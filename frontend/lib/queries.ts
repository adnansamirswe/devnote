import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "./api";
import {
  BillingType,
  ClientWithProjects,
  MailSenderMode,
  PaymentItemKind,
  PaymentItemStatus,
  Service,
  UserProfile,
} from "@/types";
import { toast } from "sonner";

export const TREE_QUERY_KEY = ["tree"];
export const AUTH_QUERY_KEY = ["auth"];
export const PAYMENTS_QUERY_KEY = ["payments"];
export const PAYMENT_EMAIL_LOGS_KEY = ["payments", "email-logs"];
export const MAIL_SETTINGS_KEY = ["payments", "mail-settings"];
export const ADMIN_STATS_KEY = ["admin", "stats"];
export const ADMIN_USERS_KEY = ["admin", "users"];

export function useAuth() {
  const queryClient = useQueryClient();

  const authQuery = useQuery<UserProfile | null>({
    queryKey: AUTH_QUERY_KEY,
    queryFn: async () => {
      try {
        const res = await api.me();
        return res.authenticated ? res.user : null;
      } catch {
        return null;
      }
    },
    retry: false,
    staleTime: 2 * 60 * 1000,
  });

  const loginMutation = useMutation({
    mutationFn: (data: { identifier: string; password: string }) =>
      api.login(data),
    onSuccess: (res) => {
      if (res.user) {
        queryClient.setQueryData(AUTH_QUERY_KEY, res.user);
        queryClient.invalidateQueries({ queryKey: TREE_QUERY_KEY });
      }
    },
  });

  const signupMutation = useMutation({
    mutationFn: (data: { email: string; username: string; password: string }) =>
      api.signup(data),
    onSuccess: (res) => {
      if (res.user) {
        queryClient.setQueryData(AUTH_QUERY_KEY, res.user);
        queryClient.invalidateQueries({ queryKey: TREE_QUERY_KEY });
      }
    },
  });

  const completeAuthUser = (user: UserProfile) => {
    queryClient.setQueryData(AUTH_QUERY_KEY, user);
    queryClient.invalidateQueries({ queryKey: TREE_QUERY_KEY });
  };

  const logoutMutation = useMutation({
    mutationFn: () => api.logout(),
    onSuccess: () => {
      queryClient.setQueryData(AUTH_QUERY_KEY, null);
      queryClient.removeQueries({ queryKey: TREE_QUERY_KEY });
      queryClient.removeQueries({ queryKey: PAYMENTS_QUERY_KEY });
      queryClient.removeQueries({ queryKey: ["admin"] });
    },
  });

  return {
    user: authQuery.data ?? null,
    isAuthenticated: !!authQuery.data,
    isLoading: authQuery.isLoading,
    login: loginMutation.mutateAsync,
    signup: signupMutation.mutateAsync,
    completeAuthUser,
    isLoggingIn: loginMutation.isPending,
    isSigningUp: signupMutation.isPending,
    logout: logoutMutation.mutateAsync,
  };
}

export function useTree(enabled = true) {
  return useQuery({
    queryKey: TREE_QUERY_KEY,
    queryFn: async () => {
      const res = await api.getTree();
      return res.clients;
    },
    enabled,
    staleTime: 60 * 1000,
  });
}

export function useClientMutations() {
  const queryClient = useQueryClient();

  const createClient = useMutation({
    mutationFn: (data: {
      name: string;
      notes?: string;
      billingEmail?: string;
      billingType?: BillingType;
      defaultCurrency?: string;
      autoEmailEnabled?: boolean | 0 | 1;
    }) => api.createClient(data),
    onMutate: async (newClient) => {
      await queryClient.cancelQueries({ queryKey: TREE_QUERY_KEY });
      const previousTree = queryClient.getQueryData<ClientWithProjects[]>(TREE_QUERY_KEY);

      const optimisticClient: ClientWithProjects = {
        id: "temp-" + Date.now(),
        name: newClient.name,
        notes: newClient.notes || "",
        billingEmail: newClient.billingEmail || "",
        billingType: newClient.billingType || "none",
        defaultCurrency: newClient.defaultCurrency || "USD",
        autoEmailEnabled:
          newClient.autoEmailEnabled === false || newClient.autoEmailEnabled === 0
            ? 0
            : 1,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        projects: [],
      };

      if (previousTree) {
        queryClient.setQueryData<ClientWithProjects[]>(TREE_QUERY_KEY, [
          ...previousTree,
          optimisticClient,
        ]);
      }

      return { previousTree };
    },
    onError: (err, _, context) => {
      if (context?.previousTree) {
        queryClient.setQueryData(TREE_QUERY_KEY, context.previousTree);
      }
      toast.error(err instanceof ApiError ? err.message : "Failed to create client");
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: TREE_QUERY_KEY });
    },
  });

  const updateClient = useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: {
        name?: string;
        notes?: string;
        billingEmail?: string;
        billingType?: BillingType;
        defaultCurrency?: string;
        autoEmailEnabled?: boolean | 0 | 1;
      };
    }) => api.updateClient(id, data),
    onMutate: async ({ id, data }) => {
      await queryClient.cancelQueries({ queryKey: TREE_QUERY_KEY });
      const previousTree = queryClient.getQueryData<ClientWithProjects[]>(TREE_QUERY_KEY);

      const { autoEmailEnabled, ...restData } = data;
      const normalizedPatch: Partial<ClientWithProjects> = {
        ...restData,
        ...(autoEmailEnabled !== undefined
          ? {
              autoEmailEnabled:
                autoEmailEnabled === true || autoEmailEnabled === 1 ? 1 : 0,
            }
          : {}),
      };

      if (previousTree) {
        queryClient.setQueryData<ClientWithProjects[]>(
          TREE_QUERY_KEY,
          previousTree.map((c) =>
            c.id === id ? { ...c, ...normalizedPatch, updatedAt: Date.now() } : c
          )
        );
      }

      return { previousTree };
    },
    onError: (err, _, context) => {
      if (context?.previousTree) {
        queryClient.setQueryData(TREE_QUERY_KEY, context.previousTree);
      }
      toast.error(err instanceof ApiError ? err.message : "Failed to update client");
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: TREE_QUERY_KEY });
    },
  });

  const deleteClient = useMutation({
    mutationFn: (id: string) => api.deleteClient(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: TREE_QUERY_KEY });
      const previousTree = queryClient.getQueryData<ClientWithProjects[]>(TREE_QUERY_KEY);

      if (previousTree) {
        queryClient.setQueryData<ClientWithProjects[]>(
          TREE_QUERY_KEY,
          previousTree.filter((c) => c.id !== id)
        );
      }

      return { previousTree };
    },
    onError: (err, _, context) => {
      if (context?.previousTree) {
        queryClient.setQueryData(TREE_QUERY_KEY, context.previousTree);
      }
      toast.error(err instanceof ApiError ? err.message : "Failed to delete client");
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: TREE_QUERY_KEY });
    },
  });

  return { createClient, updateClient, deleteClient };
}

export function useProjectMutations() {
  const queryClient = useQueryClient();

  const createProject = useMutation({
    mutationFn: (data: {
      clientId: string;
      name: string;
      details?: string;
      liveUrl?: string;
      repoUrl?: string;
      status?: "active" | "paused" | "archived";
    }) => api.createProject(data),
    onMutate: async (newProject) => {
      await queryClient.cancelQueries({ queryKey: TREE_QUERY_KEY });
      const previousTree = queryClient.getQueryData<ClientWithProjects[]>(TREE_QUERY_KEY);

      const optimisticProject = {
        id: "temp-proj-" + Date.now(),
        clientId: newProject.clientId,
        name: newProject.name,
        details: newProject.details || "",
        liveUrl: newProject.liveUrl || "",
        repoUrl: newProject.repoUrl || "",
        status: newProject.status || ("active" as const),
        createdAt: Date.now(),
        updatedAt: Date.now(),
        services: [],
      };

      if (previousTree) {
        queryClient.setQueryData<ClientWithProjects[]>(
          TREE_QUERY_KEY,
          previousTree.map((c) =>
            c.id === newProject.clientId
              ? { ...c, projects: [...c.projects, optimisticProject] }
              : c
          )
        );
      }

      return { previousTree };
    },
    onError: (err, _, context) => {
      if (context?.previousTree) {
        queryClient.setQueryData(TREE_QUERY_KEY, context.previousTree);
      }
      toast.error(err instanceof ApiError ? err.message : "Failed to create project");
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: TREE_QUERY_KEY });
    },
  });

  const updateProject = useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: {
        name?: string;
        details?: string;
        liveUrl?: string;
        repoUrl?: string;
        status?: "active" | "paused" | "archived";
      };
    }) => api.updateProject(id, data),
    onMutate: async ({ id, data }) => {
      await queryClient.cancelQueries({ queryKey: TREE_QUERY_KEY });
      const previousTree = queryClient.getQueryData<ClientWithProjects[]>(TREE_QUERY_KEY);

      if (previousTree) {
        queryClient.setQueryData<ClientWithProjects[]>(
          TREE_QUERY_KEY,
          previousTree.map((c) => ({
            ...c,
            projects: c.projects.map((p) =>
              p.id === id ? { ...p, ...data, updatedAt: Date.now() } : p
            ),
          }))
        );
      }

      return { previousTree };
    },
    onError: (err, _, context) => {
      if (context?.previousTree) {
        queryClient.setQueryData(TREE_QUERY_KEY, context.previousTree);
      }
      toast.error(err instanceof ApiError ? err.message : "Failed to update project");
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: TREE_QUERY_KEY });
    },
  });

  const deleteProject = useMutation({
    mutationFn: (id: string) => api.deleteProject(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: TREE_QUERY_KEY });
      const previousTree = queryClient.getQueryData<ClientWithProjects[]>(TREE_QUERY_KEY);

      if (previousTree) {
        queryClient.setQueryData<ClientWithProjects[]>(
          TREE_QUERY_KEY,
          previousTree.map((c) => ({
            ...c,
            projects: c.projects.filter((p) => p.id !== id),
          }))
        );
      }

      return { previousTree };
    },
    onError: (err, _, context) => {
      if (context?.previousTree) {
        queryClient.setQueryData(TREE_QUERY_KEY, context.previousTree);
      }
      toast.error(err instanceof ApiError ? err.message : "Failed to delete project");
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: TREE_QUERY_KEY });
    },
  });

  return { createProject, updateProject, deleteProject };
}

export function useServiceMutations() {
  const queryClient = useQueryClient();

  const createService = useMutation({
    mutationFn: (data: {
      projectId: string;
      name: string;
      description?: string;
      ownerEmail?: string;
      dashboardUrl?: string;
      tier?: "" | "free" | "paid" | "trial";
      renewalDate?: string;
    }) => api.createService(data),
    onMutate: async (newService) => {
      await queryClient.cancelQueries({ queryKey: TREE_QUERY_KEY });
      const previousTree = queryClient.getQueryData<ClientWithProjects[]>(TREE_QUERY_KEY);

      const optimisticService: Service = {
        id: "temp-srv-" + Date.now(),
        projectId: newService.projectId,
        name: newService.name,
        description: newService.description || "",
        ownerEmail: newService.ownerEmail || "",
        dashboardUrl: newService.dashboardUrl || "",
        tier: newService.tier || "",
        renewalDate: newService.renewalDate || "",
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      if (previousTree) {
        queryClient.setQueryData<ClientWithProjects[]>(
          TREE_QUERY_KEY,
          previousTree.map((c) => ({
            ...c,
            projects: c.projects.map((p) =>
              p.id === newService.projectId
                ? { ...p, services: [...p.services, optimisticService] }
                : p
            ),
          }))
        );
      }

      return { previousTree };
    },
    onError: (err, _, context) => {
      if (context?.previousTree) {
        queryClient.setQueryData(TREE_QUERY_KEY, context.previousTree);
      }
      toast.error(err instanceof ApiError ? err.message : "Failed to create service");
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: TREE_QUERY_KEY });
    },
  });

  const updateService = useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: {
        name?: string;
        description?: string;
        ownerEmail?: string;
        dashboardUrl?: string;
        tier?: "" | "free" | "paid" | "trial";
        renewalDate?: string;
      };
    }) => api.updateService(id, data),
    onMutate: async ({ id, data }) => {
      await queryClient.cancelQueries({ queryKey: TREE_QUERY_KEY });
      const previousTree = queryClient.getQueryData<ClientWithProjects[]>(TREE_QUERY_KEY);

      if (previousTree) {
        queryClient.setQueryData<ClientWithProjects[]>(
          TREE_QUERY_KEY,
          previousTree.map((c) => ({
            ...c,
            projects: c.projects.map((p) => ({
              ...p,
              services: p.services.map((s) =>
                s.id === id ? { ...s, ...data, updatedAt: Date.now() } : s
              ),
            })),
          }))
        );
      }

      return { previousTree };
    },
    onError: (err, _, context) => {
      if (context?.previousTree) {
        queryClient.setQueryData(TREE_QUERY_KEY, context.previousTree);
      }
      toast.error(err instanceof ApiError ? err.message : "Failed to update service");
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: TREE_QUERY_KEY });
    },
  });

  const deleteService = useMutation({
    mutationFn: (id: string) => api.deleteService(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: TREE_QUERY_KEY });
      const previousTree = queryClient.getQueryData<ClientWithProjects[]>(TREE_QUERY_KEY);

      if (previousTree) {
        queryClient.setQueryData<ClientWithProjects[]>(
          TREE_QUERY_KEY,
          previousTree.map((c) => ({
            ...c,
            projects: c.projects.map((p) => ({
              ...p,
              services: p.services.filter((s) => s.id !== id),
            })),
          }))
        );
      }

      return { previousTree };
    },
    onError: (err, _, context) => {
      if (context?.previousTree) {
        queryClient.setQueryData(TREE_QUERY_KEY, context.previousTree);
      }
      toast.error(err instanceof ApiError ? err.message : "Failed to delete service");
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: TREE_QUERY_KEY });
    },
  });

  return { createService, updateService, deleteService };
}

export function usePayments(enabled = true) {
  return useQuery({
    queryKey: PAYMENTS_QUERY_KEY,
    queryFn: () => api.getPayments(),
    enabled,
    staleTime: 30 * 1000,
  });
}

export function usePaymentEmailLogs(enabled = true, clientId?: string) {
  return useQuery({
    queryKey: [...PAYMENT_EMAIL_LOGS_KEY, clientId || "all"],
    queryFn: async () => {
      const res = await api.getPaymentEmailLogs(clientId);
      return res.logs;
    },
    enabled,
    staleTime: 30 * 1000,
  });
}

export function useMailSettings(enabled = true) {
  return useQuery({
    queryKey: MAIL_SETTINGS_KEY,
    queryFn: async () => {
      const res = await api.getMailSettings();
      return res.settings;
    },
    enabled,
    staleTime: 60 * 1000,
  });
}

export function usePaymentMutations() {
  const queryClient = useQueryClient();

  const invalidatePayments = () => {
    queryClient.invalidateQueries({ queryKey: PAYMENTS_QUERY_KEY });
    queryClient.invalidateQueries({ queryKey: PAYMENT_EMAIL_LOGS_KEY });
  };

  const createPaymentItem = useMutation({
    mutationFn: (data: {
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
    }) => api.createPaymentItem(data),
    onSuccess: (res) => {
      invalidatePayments();
      if (res.emailResult?.sent) {
        toast.success("Saved and emailed client update");
      } else if (res.emailResult?.error) {
        toast.warning(`Saved, but email failed: ${res.emailResult.error}`);
      } else {
        toast.success("Payment item added");
      }
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : "Failed to create payment item"
      );
    },
  });

  const updatePaymentItem = useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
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
      };
    }) => api.updatePaymentItem(id, data),
    onSuccess: (res) => {
      invalidatePayments();
      if (res.emailResult?.sent) {
        toast.success("Updated and emailed client");
      } else if (res.emailResult?.error) {
        toast.warning(`Updated, but email failed: ${res.emailResult.error}`);
      } else {
        toast.success("Payment item updated");
      }
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : "Failed to update payment item"
      );
    },
  });

  const deletePaymentItem = useMutation({
    mutationFn: (id: string) => api.deletePaymentItem(id),
    onSuccess: () => {
      invalidatePayments();
      toast.success("Payment item deleted");
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : "Failed to delete payment item"
      );
    },
  });

  const addPaymentRecord = useMutation({
    mutationFn: ({
      itemId,
      data,
    }: {
      itemId: string;
      data: {
        amountCents: number;
        paidAt?: number;
        method?: string;
        note?: string;
        notifyClient?: boolean;
      };
    }) => api.addPaymentRecord(itemId, data),
    onSuccess: (res) => {
      invalidatePayments();
      if (res.emailResult?.sent) {
        toast.success("Payment recorded and client emailed");
      } else if (res.emailResult?.error) {
        toast.warning(
          `Payment recorded, but email failed: ${res.emailResult.error}`
        );
      } else {
        toast.success("Payment recorded");
      }
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : "Failed to record payment"
      );
    },
  });

  const deletePaymentRecord = useMutation({
    mutationFn: (recordId: string) => api.deletePaymentRecord(recordId),
    onSuccess: () => {
      invalidatePayments();
      toast.success("Payment entry removed");
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : "Failed to remove payment entry"
      );
    },
  });

  const sendClientSummary = useMutation({
    mutationFn: (clientId: string) => api.sendClientDueSummary(clientId),
    onSuccess: () => {
      invalidatePayments();
      toast.success("Balance summary emailed to client");
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : "Failed to send balance summary"
      );
    },
  });

  const updateMailSettings = useMutation({
    mutationFn: (data: {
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
    }) => api.updateMailSettings(data),
    onSuccess: (res) => {
      queryClient.setQueryData(MAIL_SETTINGS_KEY, res.settings);
      toast.success("Mail sender settings saved");
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : "Failed to save mail settings"
      );
    },
  });

  const sendTestMail = useMutation({
    mutationFn: () => api.sendTestMail(),
    onSuccess: (res) => {
      toast.success(`Test email sent to ${res.sentTo} from ${res.from}`);
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : "Failed to send test email"
      );
    },
  });

  return {
    createPaymentItem,
    updatePaymentItem,
    deletePaymentItem,
    addPaymentRecord,
    deletePaymentRecord,
    sendClientSummary,
    updateMailSettings,
    sendTestMail,
  };
}
