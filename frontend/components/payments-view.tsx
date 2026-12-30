"use client";

import React, { useCallback, useMemo, useState } from "react";
import {
  ClientWithProjects,
  PaymentItemKind,
  PaymentItemStatus,
  PaymentItemWithRecords,
  PaymentsResponse,
} from "@/types";
import {
  formatBillingMonthLabel,
  formatMoney,
  formatShortDate,
  getItemDueCents,
  sumCurrencyTotals,
  summarizeItemsByCurrency,
} from "@/lib/payment-helpers";
import { usePaymentEmailLogs, usePaymentMutations } from "@/lib/queries";
import {
  EmailPreviewDialog,
  PaymentItemDialog,
  RecordPaymentDialog,
} from "./payment-dialogs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  FolderKanban,
  Mail,
  Pencil,
  Plus,
  ReceiptText,
  Search,
  Send,
  Settings2,
  Trash2,
  Users,
  Wallet,
  X,
} from "lucide-react";

export type PaymentsTab = "clients" | "monthly" | "milestones" | "emails";

interface PaymentsViewProps {
  clients: ClientWithProjects[];
  paymentsData?: PaymentsResponse;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onSelectClient: (clientId: string) => void;
  onSelectProject: (clientId: string, projectId: string) => void;
  onOpenMailSettings: () => void;
}

function StatusBadge({ status }: { status: PaymentItemStatus }) {
  const styles: Record<PaymentItemStatus, string> = {
    paid: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    partial:
      "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
    due: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
    upcoming: "border-border bg-secondary text-muted-foreground",
    draft: "border-border bg-secondary text-muted-foreground",
  };
  const labels: Record<PaymentItemStatus, string> = {
    paid: "Paid",
    partial: "Partial",
    due: "Due",
    upcoming: "Upcoming",
    draft: "Draft",
  };

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${styles[status]}`}
    >
      {labels[status]}
    </span>
  );
}

function CurrencyStack({
  totals,
  emptyLabel = "$0.00",
  tone = "default",
}: {
  totals: Array<{ currency: string; cents: number; formatted: string }>;
  emptyLabel?: string;
  tone?: "default" | "due" | "received";
}) {
  const colorClass =
    tone === "due" && totals.length > 0
      ? "text-amber-600 dark:text-amber-400"
      : tone === "received" && totals.length > 0
        ? "text-emerald-600 dark:text-emerald-400"
        : "text-foreground";

  if (totals.length === 0) {
    return (
      <span className="font-mono text-[19px] font-semibold tracking-tight text-muted-foreground tabular-nums">
        {emptyLabel}
      </span>
    );
  }

  return (
    <div className="space-y-0.5">
      {totals.map((t, idx) => (
        <div
          key={t.currency}
          className={`font-mono font-semibold tracking-tight tabular-nums ${
            idx === 0 ? `text-[19px] ${colorClass}` : "text-[13px] text-muted-foreground"
          }`}
        >
          {t.formatted}
        </div>
      ))}
    </div>
  );
}

export function PaymentsView({
  clients,
  paymentsData,
  isLoading,
  isError,
  onRetry,
  onSelectClient,
  onSelectProject,
  onOpenMailSettings,
}: PaymentsViewProps) {
  const [tab, setTab] = useState<PaymentsTab>("clients");
  const [query, setQuery] = useState("");
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);

  // Dialog states
  const [itemDialogOpen, setItemDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PaymentItemWithRecords | null>(
    null
  );
  const [dialogDefaults, setDialogDefaults] = useState<{
    clientId?: string;
    projectId?: string;
    kind: PaymentItemKind;
  }>({ kind: "monthly" });
  const [recordTarget, setRecordTarget] =
    useState<PaymentItemWithRecords | null>(null);
  const [previewClient, setPreviewClient] =
    useState<ClientWithProjects | null>(null);

  const { deletePaymentItem, deletePaymentRecord } = usePaymentMutations();
  const { data: emailLogs = [], isLoading: logsLoading } = usePaymentEmailLogs(
    tab === "emails"
  );

  const items = useMemo(() => paymentsData?.items || [], [paymentsData?.items]);
  const summary = paymentsData?.summary;

  const clientMap = useMemo(() => {
    const map = new Map<string, ClientWithProjects>();
    for (const c of clients) map.set(c.id, c);
    return map;
  }, [clients]);

  const projectNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of clients) {
      for (const p of c.projects) {
        map.set(p.id, p.name);
      }
    }
    return map;
  }, [clients]);

  const normalizedQuery = query.trim().toLowerCase();

  const matchesSearch = useCallback(
    (item: PaymentItemWithRecords) => {
      if (!normalizedQuery) return true;
      const cl = clientMap.get(item.clientId);
      const pName = item.projectId ? projectNameMap.get(item.projectId) || "" : "";
      return (
        item.title.toLowerCase().includes(normalizedQuery) ||
        item.notes.toLowerCase().includes(normalizedQuery) ||
        item.billingMonth.toLowerCase().includes(normalizedQuery) ||
        (cl?.name.toLowerCase().includes(normalizedQuery) ?? false) ||
        (cl?.billingEmail?.toLowerCase().includes(normalizedQuery) ?? false) ||
        pName.toLowerCase().includes(normalizedQuery)
      );
    },
    [normalizedQuery, clientMap, projectNameMap]
  );

  const monthlyItems = useMemo(
    () =>
      items
        .filter((i) => i.kind === "monthly" && matchesSearch(i))
        .sort((a, b) => {
          const mCmp = b.billingMonth.localeCompare(a.billingMonth);
          return mCmp !== 0 ? mCmp : b.createdAt - a.createdAt;
        }),
    [items, matchesSearch]
  );

  const milestoneGroups = useMemo(() => {
    const milestones = items.filter(
      (i) => i.kind === "milestone" && matchesSearch(i)
    );
    const map = new Map<
      string,
      {
        client: ClientWithProjects;
        projectId: string;
        projectName: string;
        items: PaymentItemWithRecords[];
      }
    >();

    for (const m of milestones) {
      const cl = clientMap.get(m.clientId);
      if (!cl || !m.projectId) continue;
      const key = `${cl.id}:${m.projectId}`;
      const existing = map.get(key);
      if (existing) {
        existing.items.push(m);
      } else {
        map.set(key, {
          client: cl,
          projectId: m.projectId,
          projectName: projectNameMap.get(m.projectId) || "Project",
          items: [m],
        });
      }
    }

    return Array.from(map.values());
  }, [items, matchesSearch, clientMap, projectNameMap]);

  const clientSummaries = useMemo(() => {
    return clients
      .map((client) => {
        const clientItems = items.filter((i) => i.clientId === client.id);
        const stats = summarizeItemsByCurrency(clientItems);
        return {
          client,
          items: clientItems,
          receivedTotals: sumCurrencyTotals(stats.received),
          dueTotals: sumCurrencyTotals(stats.due),
          openCount: stats.openCount,
        };
      })
      .filter((entry) => {
        if (!normalizedQuery) return true;
        if (entry.client.name.toLowerCase().includes(normalizedQuery)) {
          return true;
        }
        if (
          entry.client.billingEmail?.toLowerCase().includes(normalizedQuery)
        ) {
          return true;
        }
        return entry.items.some((i) => matchesSearch(i));
      })
      .sort((a, b) => {
        // Clients with open due balances first, then those with items
        if (b.openCount !== a.openCount) return b.openCount - a.openCount;
        return b.items.length - a.items.length;
      });
  }, [clients, items, normalizedQuery, matchesSearch]);

  const openCreateDialog = (opts: {
    clientId?: string;
    projectId?: string;
    kind: PaymentItemKind;
  }) => {
    setEditingItem(null);
    setDialogDefaults(opts);
    setItemDialogOpen(true);
  };

  const openEditDialog = (item: PaymentItemWithRecords) => {
    setEditingItem(item);
    setDialogDefaults({
      clientId: item.clientId,
      projectId: item.projectId || undefined,
      kind: item.kind,
    });
    setItemDialogOpen(true);
  };

  const receivedAllTimeTotals = useMemo(
    () => sumCurrencyTotals(summary?.receivedAllTimeByCurrency || {}),
    [summary]
  );
  const receivedMonthTotals = useMemo(
    () => sumCurrencyTotals(summary?.receivedThisMonthByCurrency || {}),
    [summary]
  );
  const dueNowTotals = useMemo(
    () => sumCurrencyTotals(summary?.dueNowByCurrency || {}),
    [summary]
  );

  const renderPaymentItemRow = (item: PaymentItemWithRecords) => {
    const client = clientMap.get(item.clientId) || null;
    const projectId = item.projectId;
    const projectName = projectId ? projectNameMap.get(projectId) || null : null;
    const dueCents = getItemDueCents(item);
    const isExpanded = expandedItemId === item.id;

    return (
      <div key={item.id} className="px-4 py-3.5 hover:bg-secondary/35 transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[14px] font-medium text-foreground">
                {item.title}
              </span>
              <StatusBadge status={item.status} />
              {item.kind === "monthly" && item.billingMonth && (
                <span className="font-mono text-[11px] text-muted-foreground">
                  {formatBillingMonthLabel(item.billingMonth)}
                </span>
              )}
              {item.dueDate && (
                <span className="font-mono text-[11px] text-muted-foreground">
                  Due {item.dueDate}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 text-[12px] text-muted-foreground flex-wrap">
              {client && (
                <button
                  type="button"
                  onClick={() => onSelectClient(client.id)}
                  className="hover:text-foreground transition-colors cursor-pointer"
                >
                  {client.name}
                </button>
              )}
              {projectName && client && projectId && (
                <>
                  <span>/</span>
                  <button
                    type="button"
                    onClick={() => onSelectProject(client.id, projectId)}
                    className="hover:text-foreground transition-colors cursor-pointer"
                  >
                    {projectName}
                  </button>
                </>
              )}
              {item.notes && (
                <>
                  <span>·</span>
                  <span className="truncate max-w-md">{item.notes}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {/* Numeric summary */}
            <div className="flex items-center gap-3 font-mono text-[12px] tabular-nums">
              <div className="text-right">
                <div className="text-[10px] font-sans text-muted-foreground">
                  Total
                </div>
                <div className="text-foreground">
                  {formatMoney(item.amountCents, item.currency)}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] font-sans text-muted-foreground">
                  Got
                </div>
                <div className="text-emerald-600 dark:text-emerald-400">
                  {formatMoney(item.paidCents, item.currency)}
                </div>
              </div>
              <div className="text-right min-w-[74px]">
                <div className="text-[10px] font-sans text-muted-foreground">
                  Due
                </div>
                <div
                  className={
                    dueCents > 0
                      ? "font-semibold text-amber-600 dark:text-amber-400"
                      : "text-muted-foreground"
                  }
                >
                  {formatMoney(dueCents, item.currency)}
                </div>
              </div>
            </div>

            {/* Row Actions */}
            <div className="flex items-center gap-1">
              {item.status !== "paid" && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setRecordTarget(item)}
                  className="h-8 px-2.5 text-[12px]"
                >
                  Log payment
                </Button>
              )}
              <button
                type="button"
                onClick={() => openEditDialog(item)}
                aria-label={`Edit ${item.title}`}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              {item.records.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setExpandedItemId(isExpanded ? null : item.id)
                  }
                  aria-label="Toggle payment history"
                  className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-[11px] font-mono text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors cursor-pointer"
                >
                  <span>{item.records.length}</span>
                  <ChevronDown
                    className={`h-3 w-3 transition-transform ${
                      isExpanded ? "rotate-180" : ""
                    }`}
                  />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`Delete "${item.title}"?`)) {
                    void deletePaymentItem.mutateAsync(item.id);
                  }
                }}
                aria-label={`Delete ${item.title}`}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-destructive transition-colors cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Expandable Payment History */}
        {isExpanded && item.records.length > 0 && (
          <div className="mt-3 pt-2.5 border-t border-border/70 space-y-1.5">
            <div className="text-[11px] font-medium text-muted-foreground">
              Payments received
            </div>
            {item.records.map((rec) => (
              <div
                key={rec.id}
                className="flex items-center justify-between gap-2 text-[12px] py-1"
              >
                <div className="flex items-center gap-2 min-w-0 flex-wrap">
                  <span className="font-mono font-medium text-emerald-600 dark:text-emerald-400">
                    +{formatMoney(rec.amountCents, item.currency)}
                  </span>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {formatShortDate(rec.paidAt)}
                  </span>
                  {rec.method && (
                    <span className="rounded bg-secondary px-1.5 py-0.5 text-[11px] text-muted-foreground">
                      {rec.method}
                    </span>
                  )}
                  {rec.note && (
                    <span className="text-muted-foreground truncate">
                      {rec.note}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm("Remove this payment record?")) {
                      void deletePaymentRecord.mutateAsync(rec.id);
                    }
                  }}
                  aria-label="Remove payment record"
                  className="inline-flex h-6 w-6 items-center justify-center rounded text-muted-foreground hover:text-destructive transition-colors cursor-pointer shrink-0"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  if (isLoading) {
    return (
      <div className="mx-auto w-full max-w-[960px] px-6 py-8 sm:px-10 sm:py-10 space-y-6">
        <Skeleton className="h-8 w-44 rounded-lg" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </div>
        <Skeleton className="h-44 w-full rounded-xl" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="mx-auto w-full max-w-[960px] px-6 py-10 sm:px-10">
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-center space-y-3">
          <p className="text-[14px] font-medium text-foreground">
            Could not load payments data
          </p>
          <Button size="sm" variant="outline" onClick={onRetry}>
            Try again
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[960px] px-6 py-8 sm:px-10 sm:py-10 font-sans space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-border">
        <div className="space-y-1">
          <p className="text-[13px] text-muted-foreground">Workspace</p>
          <h1 className="text-[28px] font-semibold tracking-tight leading-tight text-foreground">
            Payments
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onOpenMailSettings}
            className="h-9 px-3 text-[13px] gap-1.5 border-border bg-card"
          >
            <Settings2 className="h-3.5 w-3.5 text-muted-foreground" />
            <span>Sender settings</span>
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={clients.length === 0}
            onClick={() =>
              openCreateDialog({
                kind: tab === "milestones" ? "milestone" : "monthly",
              })
            }
            className="h-9 px-3.5 text-[13px] gap-1.5"
          >
            <Plus className="h-4 w-4" />
            <span>
              {tab === "milestones" ? "Add milestone" : "Add invoice / milestone"}
            </span>
          </Button>
        </div>
      </div>

      {/* 4-Card Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl border border-border bg-card px-4 py-3.5 space-y-1.5">
          <div className="text-[12px] text-muted-foreground">
            Received (all time)
          </div>
          <CurrencyStack totals={receivedAllTimeTotals} tone="received" />
        </div>

        <div className="rounded-xl border border-border bg-card px-4 py-3.5 space-y-1.5">
          <div className="text-[12px] text-muted-foreground">
            Received (this month)
          </div>
          <CurrencyStack totals={receivedMonthTotals} />
        </div>

        <div className="rounded-xl border border-border bg-card px-4 py-3.5 space-y-1.5">
          <div className="flex items-center justify-between text-[12px] text-muted-foreground">
            <span>Due now</span>
            {summary && summary.openItemCount > 0 && (
              <span className="font-mono text-[11px]">
                {summary.openItemCount} open
              </span>
            )}
          </div>
          <CurrencyStack totals={dueNowTotals} tone="due" />
        </div>

        <div className="rounded-xl border border-border bg-card px-4 py-3.5 space-y-1.5">
          <div className="flex items-center justify-between text-[12px] text-muted-foreground">
            <span>Day-1 auto-email</span>
            <Clock className="h-3.5 w-3.5 text-muted-foreground" />
          </div>
          <div className="font-mono text-[15px] font-semibold tracking-tight text-foreground tabular-nums">
            {summary?.nextMonthlyEmailDate || "1st of month"}
          </div>
          <div className="text-[11px] text-muted-foreground">
            {summary?.clientsWithDueCount || 0}{" "}
            {summary?.clientsWithDueCount === 1 ? "client" : "clients"} with due
          </div>
        </div>
      </div>

      {/* Tabs + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-border bg-secondary/60 p-1 self-start overflow-x-auto max-w-full">
          {(
            [
              { id: "clients", label: "Clients", icon: Users, count: clients.length },
              {
                id: "monthly",
                label: "Monthly",
                icon: Calendar,
                count: items.filter((i) => i.kind === "monthly").length,
              },
              {
                id: "milestones",
                label: "Milestones",
                icon: FolderKanban,
                count: items.filter((i) => i.kind === "milestone").length,
              },
              { id: "emails", label: "Email log", icon: Mail, count: null },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors cursor-pointer shrink-0 ${
                  tab === item.id
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
                {item.count !== null && (
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {tab !== "emails" && (
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter client, project, month…"
              className="h-9 pl-8 pr-8 text-[13px] bg-card"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear filter"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* TAB 1: Clients Overview */}
      {tab === "clients" && (
        <div className="space-y-4">
          {clientSummaries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border-strong p-8 text-center space-y-2">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground">
                <Wallet className="h-5 w-5" />
              </div>
              <p className="text-[14px] font-medium text-foreground">
                No clients match
              </p>
              <p className="text-[13px] text-muted-foreground">
                Create a client first to start tracking monthly invoices and
                project milestones.
              </p>
            </div>
          ) : (
            clientSummaries.map(
              ({ client, items: clientItems, receivedTotals, dueTotals, openCount }) => (
                <section
                  key={client.id}
                  className="rounded-xl border border-border bg-card overflow-hidden"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 border-b border-border bg-notes-surface">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => onSelectClient(client.id)}
                          className="text-[15px] font-semibold text-foreground hover:text-primary transition-colors cursor-pointer"
                        >
                          {client.name}
                        </button>
                        {client.billingType && client.billingType !== "none" && (
                          <span className="rounded bg-secondary px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground capitalize">
                            {client.billingType === "both"
                              ? "Monthly + Milestones"
                              : client.billingType === "project"
                                ? "Project milestones"
                                : "Monthly"}
                          </span>
                        )}
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {client.defaultCurrency || "USD"}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-[12px] text-muted-foreground flex-wrap">
                        {client.billingEmail ? (
                          <>
                            <span className="font-mono text-foreground/90">
                              {client.billingEmail}
                            </span>
                            <span>·</span>
                            <span>
                              {client.autoEmailEnabled !== 0
                                ? "Day-1 auto-email on"
                                : "Auto-email paused"}
                            </span>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onSelectClient(client.id)}
                            className="text-primary hover:underline cursor-pointer"
                          >
                            + Set client email for Day-1 reminders
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 shrink-0">
                      <div className="flex items-center gap-4 font-mono text-[12px] tabular-nums">
                        <div className="text-right">
                          <div className="text-[10px] font-sans text-muted-foreground">
                            Received
                          </div>
                          <div className="text-emerald-600 dark:text-emerald-400">
                            {receivedTotals.length > 0
                              ? receivedTotals.map((t) => t.formatted).join(" · ")
                              : formatMoney(0, client.defaultCurrency || "USD")}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-[10px] font-sans text-muted-foreground">
                            Due
                          </div>
                          <div
                            className={
                              dueTotals.length > 0
                                ? "font-semibold text-amber-600 dark:text-amber-400"
                                : "text-muted-foreground"
                            }
                          >
                            {dueTotals.length > 0
                              ? dueTotals.map((t) => t.formatted).join(" · ")
                              : formatMoney(0, client.defaultCurrency || "USD")}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {openCount > 0 && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setPreviewClient(client)}
                            className="h-8 px-2.5 text-[12px] gap-1.5"
                          >
                            <Send className="h-3 w-3" />
                            <span>Balance email</span>
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            openCreateDialog({
                              clientId: client.id,
                              kind:
                                client.billingType === "project"
                                  ? "milestone"
                                  : "monthly",
                            })
                          }
                          className="h-8 px-2.5 text-[12px] gap-1"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Add</span>
                        </Button>
                      </div>
                    </div>
                  </div>

                  {clientItems.length === 0 ? (
                    <div className="px-4 py-4 text-[13px] text-muted-foreground">
                      No invoices or milestones recorded yet.
                    </div>
                  ) : (
                    <div className="divide-y divide-border/70">
                      {clientItems.map(renderPaymentItemRow)}
                    </div>
                  )}
                </section>
              )
            )
          )}
        </div>
      )}

      {/* TAB 2: Monthly Invoices */}
      {tab === "monthly" && (
        <div className="space-y-4">
          {monthlyItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border-strong p-8 text-center space-y-2">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground">
                <ReceiptText className="h-5 w-5" />
              </div>
              <p className="text-[14px] font-medium text-foreground">
                No monthly invoices yet
              </p>
              <p className="text-[13px] text-muted-foreground max-w-md mx-auto">
                Add a monthly invoice whenever you bill a client for that
                month&apos;s costs (e.g. Bin Mishal). Any unpaid balance is
                included in the Day-1 email summary.
              </p>
              {clients.length > 0 && (
                <div className="pt-2">
                  <Button
                    size="sm"
                    onClick={() => openCreateDialog({ kind: "monthly" })}
                    className="gap-1.5"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add monthly invoice</span>
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-border bg-card overflow-hidden divide-y divide-border/70">
              {monthlyItems.map(renderPaymentItemRow)}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Project Milestones */}
      {tab === "milestones" && (
        <div className="space-y-4">
          {milestoneGroups.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border-strong p-8 text-center space-y-2">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground">
                <FolderKanban className="h-5 w-5" />
              </div>
              <p className="text-[14px] font-medium text-foreground">
                No project milestones yet
              </p>
              <p className="text-[13px] text-muted-foreground max-w-md mx-auto">
                Track milestone-based projects (e.g. Fahim). Updating a
                milestone can immediately email the client with the updated
                balance.
              </p>
              {clients.length > 0 && (
                <div className="pt-2">
                  <Button
                    size="sm"
                    onClick={() => openCreateDialog({ kind: "milestone" })}
                    className="gap-1.5"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add project milestone</span>
                  </Button>
                </div>
              )}
            </div>
          ) : (
            milestoneGroups.map((group) => {
              const stats = summarizeItemsByCurrency(group.items);
              const received = sumCurrencyTotals(stats.received);
              const due = sumCurrencyTotals(stats.due);
              return (
                <section
                  key={`${group.client.id}:${group.projectId}`}
                  className="rounded-xl border border-border bg-card overflow-hidden"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-border bg-notes-surface">
                    <div className="flex items-center gap-2 min-w-0">
                      <button
                        type="button"
                        onClick={() => onSelectClient(group.client.id)}
                        className="text-[13px] text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                      >
                        {group.client.name}
                      </button>
                      <span className="text-muted-foreground">/</span>
                      <button
                        type="button"
                        onClick={() =>
                          onSelectProject(group.client.id, group.projectId)
                        }
                        className="text-[14px] font-semibold text-foreground hover:text-primary transition-colors cursor-pointer truncate"
                      >
                        {group.projectName}
                      </button>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="font-mono text-[12px] text-muted-foreground tabular-nums">
                        Got:{" "}
                        <span className="text-emerald-600 dark:text-emerald-400">
                          {received.map((r) => r.formatted).join(" · ") || "—"}
                        </span>{" "}
                        · Due:{" "}
                        <span
                          className={
                            due.length > 0
                              ? "font-semibold text-amber-600 dark:text-amber-400"
                              : "text-muted-foreground"
                          }
                        >
                          {due.map((d) => d.formatted).join(" · ") || "Settled"}
                        </span>
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          openCreateDialog({
                            clientId: group.client.id,
                            projectId: group.projectId,
                            kind: "milestone",
                          })
                        }
                        className="h-7 px-2 text-[12px] gap-1"
                      >
                        <Plus className="h-3 w-3" />
                        <span>Milestone</span>
                      </Button>
                    </div>
                  </div>
                  <div className="divide-y divide-border/70">
                    {group.items.map(renderPaymentItemRow)}
                  </div>
                </section>
              );
            })
          )}
        </div>
      )}

      {/* TAB 4: Email Log */}
      {tab === "emails" && (
        <div className="space-y-4">
          {logsLoading ? (
            <Skeleton className="h-36 w-full rounded-xl" />
          ) : emailLogs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border-strong p-8 text-center space-y-2">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground">
                <Mail className="h-5 w-5" />
              </div>
              <p className="text-[14px] font-medium text-foreground">
                No payment emails sent yet
              </p>
              <p className="text-[13px] text-muted-foreground max-w-md mx-auto">
                Automated Day-1 monthly balance summaries and milestone update
                emails will appear here with delivery status.
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-border bg-card overflow-hidden divide-y divide-border/70">
              {emailLogs.map((log) => {
                const cl = clientMap.get(log.clientId);
                return (
                  <div
                    key={log.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 text-[13px]"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-foreground">
                          {log.subject}
                        </span>
                        <span className="rounded bg-secondary px-1.5 py-0.5 text-[11px] text-muted-foreground">
                          {log.kind === "monthly_due_summary"
                            ? "Monthly summary"
                            : "Milestone update"}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-[12px] text-muted-foreground flex-wrap">
                        <span>{cl?.name || "Client"}</span>
                        <span>·</span>
                        <span className="font-mono">{log.recipientEmail}</span>
                        {log.errorMessage && (
                          <>
                            <span>·</span>
                            <span className="text-destructive">
                              {log.errorMessage}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                          log.status === "sent"
                            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                            : "border-destructive/30 bg-destructive/10 text-destructive"
                        }`}
                      >
                        {log.status === "sent" && (
                          <CheckCircle2 className="h-3 w-3" />
                        )}
                        {log.status === "sent" ? "Sent" : "Failed"}
                      </span>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {formatShortDate(log.sentAt)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Dialogs */}
      <PaymentItemDialog
        open={itemDialogOpen}
        onOpenChange={setItemDialogOpen}
        clients={clients}
        editingItem={editingItem}
        defaultClientId={dialogDefaults.clientId}
        defaultProjectId={dialogDefaults.projectId}
        defaultKind={dialogDefaults.kind}
      />

      <RecordPaymentDialog
        open={Boolean(recordTarget)}
        onOpenChange={(open) => !open && setRecordTarget(null)}
        item={recordTarget}
        client={recordTarget ? clientMap.get(recordTarget.clientId) || null : null}
      />

      <EmailPreviewDialog
        open={Boolean(previewClient)}
        onOpenChange={(open) => !open && setPreviewClient(null)}
        client={previewClient}
      />
    </div>
  );
}
