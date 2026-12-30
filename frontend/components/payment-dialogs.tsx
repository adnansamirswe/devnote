"use client";

import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ClientWithProjects,
  PaymentItemKind,
  PaymentItemStatus,
  PaymentItemWithRecords,
} from "@/types";
import { api, ApiError } from "@/lib/api";
import {
  centsToInputString,
  COMMON_CURRENCIES,
  currentBillingMonth,
  formatBillingMonthLabel,
  formatMoney,
  getItemDueCents,
  parseAmountToCents,
} from "@/lib/payment-helpers";
import { usePaymentMutations } from "@/lib/queries";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Loader2, Mail, Send } from "lucide-react";

interface PaymentItemDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clients: ClientWithProjects[];
  editingItem?: PaymentItemWithRecords | null;
  defaultClientId?: string;
  defaultProjectId?: string;
  defaultKind?: PaymentItemKind;
}

function PaymentItemForm({
  clients,
  editingItem,
  defaultClientId,
  defaultProjectId,
  defaultKind = "monthly",
  onClose,
}: Omit<PaymentItemDialogProps, "open" | "onOpenChange"> & {
  onClose: () => void;
}) {
  const { createPaymentItem, updatePaymentItem } = usePaymentMutations();

  const initialClient = useMemo(() => {
    if (editingItem) {
      return clients.find((c) => c.id === editingItem.clientId) || clients[0] || null;
    }
    return clients.find((c) => c.id === defaultClientId) || clients[0] || null;
  }, [clients, editingItem, defaultClientId]);

  const initialKind: PaymentItemKind = editingItem
    ? editingItem.kind
    : defaultKind ||
      (initialClient?.billingType === "project" ? "milestone" : "monthly");

  const initialMonth = editingItem?.billingMonth || currentBillingMonth();
  const initialProjectId = editingItem
    ? editingItem.projectId || ""
    : initialClient?.projects.find((p) => p.id === defaultProjectId)?.id ||
      (initialKind === "milestone" ? initialClient?.projects[0]?.id || "" : "");

  const initialCanAuto = Boolean(
    initialClient?.billingEmail && initialClient.autoEmailEnabled !== 0
  );

  const [kind, setKind] = useState<PaymentItemKind>(initialKind);
  const [clientId, setClientId] = useState(initialClient?.id || "");
  const [projectId, setProjectId] = useState(initialProjectId);
  const [billingMonth, setBillingMonth] = useState(initialMonth);
  const [title, setTitle] = useState(
    editingItem
      ? editingItem.title
      : initialKind === "monthly"
        ? `${formatBillingMonthLabel(initialMonth)} Invoice`
        : ""
  );
  const [amountInput, setAmountInput] = useState(
    editingItem ? centsToInputString(editingItem.amountCents) : ""
  );
  const [initialPaidInput, setInitialPaidInput] = useState("");
  const [currency, setCurrency] = useState(
    editingItem?.currency || initialClient?.defaultCurrency || "USD"
  );
  const [status, setStatus] = useState<PaymentItemStatus>(
    editingItem?.status || "due"
  );
  const [dueDate, setDueDate] = useState(editingItem?.dueDate || "");
  const [notes, setNotes] = useState(editingItem?.notes || "");
  const [notifyClient, setNotifyClient] = useState(
    initialKind === "milestone" && initialCanAuto
  );
  const [validationError, setValidationError] = useState("");

  const selectedClient = useMemo(
    () => clients.find((c) => c.id === clientId) || null,
    [clients, clientId]
  );

  const clientHasAutoEmail = Boolean(
    selectedClient?.billingEmail && selectedClient.autoEmailEnabled !== 0
  );

  const handleClientChange = (nextClientId: string) => {
    setClientId(nextClientId);
    const cl = clients.find((c) => c.id === nextClientId) || null;
    if (cl?.defaultCurrency) setCurrency(cl.defaultCurrency);
    if (kind === "milestone") {
      setProjectId(cl?.projects[0]?.id || "");
    } else {
      setProjectId("");
    }
    const canAuto = Boolean(cl?.billingEmail && cl.autoEmailEnabled !== 0);
    setNotifyClient(kind === "milestone" && canAuto);
  };

  const handleKindChange = (nextKind: PaymentItemKind) => {
    setKind(nextKind);
    if (nextKind === "milestone") {
      if (!projectId && selectedClient?.projects[0]) {
        setProjectId(selectedClient.projects[0].id);
      }
      if (title.endsWith("Invoice")) setTitle("");
      setNotifyClient(clientHasAutoEmail);
    } else {
      if (!title.trim()) {
        setTitle(`${formatBillingMonthLabel(billingMonth)} Invoice`);
      }
      setNotifyClient(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError("");

    const amountCents = parseAmountToCents(amountInput);
    if (amountCents === null) {
      setValidationError("Enter a valid amount (e.g. 250 or 250.50).");
      return;
    }
    if (!title.trim()) {
      setValidationError("Title is required.");
      return;
    }
    if (!clientId) {
      setValidationError("Select a client.");
      return;
    }
    if (kind === "milestone" && !projectId) {
      setValidationError("Select a project for this milestone.");
      return;
    }
    if (kind === "monthly" && !/^\d{4}-(0[1-9]|1[0-2])$/.test(billingMonth)) {
      setValidationError("Enter a valid billing month (YYYY-MM).");
      return;
    }

    const initialPaidCents = initialPaidInput.trim()
      ? parseAmountToCents(initialPaidInput)
      : 0;
    if (initialPaidCents === null) {
      setValidationError("Enter a valid initial paid amount.");
      return;
    }

    const shouldNotify = clientHasAutoEmail && notifyClient;

    if (editingItem) {
      await updatePaymentItem.mutateAsync({
        id: editingItem.id,
        data: {
          projectId: kind === "milestone" ? projectId : projectId || null,
          title: title.trim(),
          notes: notes.trim(),
          billingMonth: kind === "monthly" ? billingMonth : "",
          currency: currency.trim().toUpperCase(),
          amountCents,
          status,
          dueDate: dueDate.trim(),
          notifyClient: shouldNotify,
        },
      });
    } else {
      await createPaymentItem.mutateAsync({
        clientId,
        projectId: projectId || null,
        kind,
        title: title.trim(),
        notes: notes.trim(),
        billingMonth: kind === "monthly" ? billingMonth : "",
        currency: currency.trim().toUpperCase(),
        amountCents,
        initialPaidCents,
        status,
        dueDate: dueDate.trim(),
        notifyClient: shouldNotify,
      });
    }

    onClose();
  };

  const isPending = createPaymentItem.isPending || updatePaymentItem.isPending;

  return (
    <form onSubmit={handleSubmit}>
      <DialogHeader>
        <DialogTitle>
          {editingItem
            ? editingItem.kind === "milestone"
              ? "Edit milestone"
              : "Edit monthly invoice"
            : kind === "milestone"
              ? "Add project milestone"
              : "Add monthly invoice"}
        </DialogTitle>
        <DialogDescription>
          {kind === "milestone"
            ? "Track a project milestone and its received vs. remaining balance."
            : "Log a monthly cost/invoice for a client."}
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-3.5 py-4">
        {!editingItem && (
          <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-border bg-secondary/50 p-1">
            <button
              type="button"
              onClick={() => handleKindChange("monthly")}
              className={`rounded-md py-1.5 text-[13px] font-medium transition-colors cursor-pointer ${
                kind === "monthly"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Monthly invoice
            </button>
            <button
              type="button"
              onClick={() => handleKindChange("milestone")}
              className={`rounded-md py-1.5 text-[13px] font-medium transition-colors cursor-pointer ${
                kind === "milestone"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Project milestone
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-[13px] font-medium text-foreground">
              Client
            </label>
            <select
              value={clientId}
              disabled={Boolean(editingItem)}
              onChange={(e) => handleClientChange(e.target.value)}
              className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-[13px] text-foreground disabled:opacity-60 focus:outline-none focus:border-primary/50"
            >
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-[13px] font-medium text-foreground">
              Project {kind === "monthly" ? "(optional)" : ""}
            </label>
            <select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-[13px] text-foreground focus:outline-none focus:border-primary/50"
            >
              {kind === "monthly" && <option value="">Client-wide</option>}
              {kind === "milestone" &&
                (!selectedClient || selectedClient.projects.length === 0) && (
                  <option value="">No projects yet</option>
                )}
              {(selectedClient?.projects || []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div
            className={
              kind === "monthly"
                ? "sm:col-span-2 space-y-1.5"
                : "sm:col-span-3 space-y-1.5"
            }
          >
            <label className="text-[13px] font-medium text-foreground">
              {kind === "milestone" ? "Milestone title" : "Invoice title"}
            </label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                kind === "milestone"
                  ? "Milestone 1 — Core Backend & Auth"
                  : "December 2026 Invoice"
              }
              autoFocus
            />
          </div>

          {kind === "monthly" && (
            <div className="space-y-1.5">
              <label className="text-[13px] font-medium text-foreground">
                Month
              </label>
              <Input
                type="month"
                value={billingMonth}
                onChange={(e) => {
                  setBillingMonth(e.target.value);
                  if (!editingItem && title.endsWith("Invoice")) {
                    setTitle(`${formatBillingMonthLabel(e.target.value)} Invoice`);
                  }
                }}
                className="font-mono text-[12px]"
              />
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <label className="text-[13px] font-medium text-foreground">
              Amount
            </label>
            <Input
              inputMode="decimal"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder="500.00"
              className="font-mono text-[13px]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[13px] font-medium text-foreground">
              Currency
            </label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="h-9 w-full rounded-lg border border-input bg-background px-2.5 font-mono text-[13px] text-foreground focus:outline-none focus:border-primary/50"
            >
              {COMMON_CURRENCIES.map((cur) => (
                <option key={cur.code} value={cur.code}>
                  {cur.label}
                </option>
              ))}
              {!COMMON_CURRENCIES.some((c) => c.code === currency) && (
                <option value={currency}>{currency}</option>
              )}
            </select>
          </div>

          {!editingItem && (
            <div className="col-span-2 sm:col-span-1 space-y-1.5">
              <label className="text-[13px] font-medium text-foreground">
                Already paid
              </label>
              <Input
                inputMode="decimal"
                value={initialPaidInput}
                onChange={(e) => setInitialPaidInput(e.target.value)}
                placeholder="0.00"
                className="font-mono text-[13px]"
              />
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-[13px] font-medium text-foreground">
              Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as PaymentItemStatus)}
              className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-[13px] text-foreground focus:outline-none focus:border-primary/50"
            >
              <option value="due">Due (included in balance emails)</option>
              {kind === "milestone" ? (
                <option value="upcoming">Upcoming (planned, not due yet)</option>
              ) : (
                <option value="draft">Draft (not emailed yet)</option>
              )}
              {editingItem && editingItem.paidCents > 0 && (
                <option value="partial">Partially paid</option>
              )}
              {editingItem &&
                editingItem.paidCents >= editingItem.amountCents &&
                editingItem.amountCents > 0 && (
                  <option value="paid">Paid</option>
                )}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-[13px] font-medium text-foreground">
              Due date (optional)
            </label>
            <Input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="font-mono text-[12px]"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-[13px] font-medium text-foreground">
            Breakdown / notes (optional)
          </label>
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Server costs + 14h feature work, or scope covered by this milestone…"
            className="h-20 text-[13px]"
          />
        </div>

        {selectedClient && (
          <div className="rounded-xl border border-border bg-notes-surface px-3.5 py-2.5">
            {clientHasAutoEmail ? (
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifyClient}
                  onChange={(e) => setNotifyClient(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-border accent-primary cursor-pointer"
                />
                <div className="text-[12px] leading-relaxed">
                  <div className="font-medium text-foreground">
                    Email updated amount to{" "}
                    <span className="font-mono">
                      {selectedClient.billingEmail}
                    </span>
                  </div>
                  <div className="text-muted-foreground">
                    Sends a clean balance update right after saving. Uncheck for
                    silent edits.
                  </div>
                </div>
              </label>
            ) : (
              <div className="text-[12px] text-muted-foreground">
                {selectedClient.billingEmail
                  ? `Auto-emails are paused for ${selectedClient.name}.`
                  : `Add a billing email on ${selectedClient.name} to send automatic updates.`}
              </div>
            )}
          </div>
        )}

        {validationError && (
          <p className="text-[12px] text-destructive">{validationError}</p>
        )}
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={isPending}>
          {isPending
            ? "Saving…"
            : editingItem
              ? "Save changes"
              : kind === "milestone"
                ? "Add milestone"
                : "Add invoice"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function PaymentItemDialog({
  open,
  onOpenChange,
  clients,
  editingItem,
  defaultClientId,
  defaultProjectId,
  defaultKind = "monthly",
}: PaymentItemDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
        {open && (
          <PaymentItemForm
            key={`${editingItem?.id || "new"}-${defaultClientId || ""}-${defaultProjectId || ""}-${defaultKind}`}
            clients={clients}
            editingItem={editingItem}
            defaultClientId={defaultClientId}
            defaultProjectId={defaultProjectId}
            defaultKind={defaultKind}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

interface RecordPaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: PaymentItemWithRecords | null;
  client: ClientWithProjects | null;
}

function RecordPaymentForm({
  item,
  client,
  onClose,
}: {
  item: PaymentItemWithRecords;
  client: ClientWithProjects | null;
  onClose: () => void;
}) {
  const { addPaymentRecord } = usePaymentMutations();

  const remainingCents = Math.max(0, item.amountCents - item.paidCents);
  const canAutoEmail = Boolean(
    client?.billingEmail && client.autoEmailEnabled !== 0
  );

  const [amountInput, setAmountInput] = useState(
    remainingCents > 0 ? centsToInputString(remainingCents) : ""
  );
  const [dateInput, setDateInput] = useState(
    () => new Date().toISOString().slice(0, 10)
  );
  const [method, setMethod] = useState("");
  const [note, setNote] = useState("");
  const [notifyClient, setNotifyClient] = useState(
    item.kind === "milestone" && canAutoEmail
  );
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const cents = parseAmountToCents(amountInput);
    if (cents === null || cents <= 0) {
      setError("Enter a payment amount greater than zero.");
      return;
    }
    const paidAt = dateInput
      ? Date.parse(`${dateInput}T12:00:00Z`) || Date.now()
      : Date.now();

    await addPaymentRecord.mutateAsync({
      itemId: item.id,
      data: {
        amountCents: cents,
        paidAt,
        method: method.trim(),
        note: note.trim(),
        notifyClient: canAutoEmail && notifyClient,
      },
    });
    onClose();
  };

  return (
    <form onSubmit={handleSubmit}>
      <DialogHeader>
        <DialogTitle>Record payment</DialogTitle>
        <DialogDescription>
          Log a full or partial payment received for{" "}
          <span className="font-medium text-foreground">{item.title}</span>.
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-3.5 py-4">
        <div className="flex items-center justify-between rounded-xl border border-border bg-notes-surface px-3.5 py-2.5 text-[12px]">
          <span className="text-muted-foreground">Remaining balance</span>
          <span className="font-mono font-semibold text-foreground">
            {formatMoney(remainingCents, item.currency)}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-[13px] font-medium text-foreground">
              Amount received ({item.currency})
            </label>
            <Input
              inputMode="decimal"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder="200.00"
              className="font-mono text-[13px]"
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[13px] font-medium text-foreground">
              Date received
            </label>
            <Input
              type="date"
              value={dateInput}
              onChange={(e) => setDateInput(e.target.value)}
              className="font-mono text-[12px]"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-[13px] font-medium text-foreground">
            Method (optional)
          </label>
          <Input
            value={method}
            onChange={(e) => setMethod(e.target.value)}
            placeholder="Bank transfer, Wise, bKash, Cash…"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-[13px] font-medium text-foreground">
            Note (optional)
          </label>
          <Input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Reference ID or note…"
          />
        </div>

        {canAutoEmail && client?.billingEmail && (
          <label className="flex items-start gap-2.5 rounded-xl border border-border bg-notes-surface px-3.5 py-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={notifyClient}
              onChange={(e) => setNotifyClient(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-border accent-primary cursor-pointer"
            />
            <div className="text-[12px] leading-relaxed">
              <div className="font-medium text-foreground">
                Email updated balance to{" "}
                <span className="font-mono">{client.billingEmail}</span>
              </div>
              <div className="text-muted-foreground">
                Confirms the updated paid and remaining figures.
              </div>
            </div>
          </label>
        )}

        {error && <p className="text-[12px] text-destructive">{error}</p>}
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={addPaymentRecord.isPending}>
          {addPaymentRecord.isPending ? "Recording…" : "Record payment"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function RecordPaymentDialog({
  open,
  onOpenChange,
  item,
  client,
}: RecordPaymentDialogProps) {
  if (!item) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[440px]">
        {open && (
          <RecordPaymentForm
            key={`${item.id}-${item.paidCents}`}
            item={item}
            client={client}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

interface EmailPreviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  client: ClientWithProjects | null;
}

export function EmailPreviewDialog({
  open,
  onOpenChange,
  client,
}: EmailPreviewDialogProps) {
  const { sendClientSummary } = usePaymentMutations();

  const {
    data: preview,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["payments", "email-preview", client?.id],
    queryFn: () => api.getClientEmailPreview(client ? client.id : ""),
    enabled: Boolean(open && client),
    staleTime: 0,
  });

  const errorMessage = error
    ? error instanceof ApiError
      ? error.message
      : "Failed to load email preview"
    : "";

  const handleSend = async () => {
    if (!client) return;
    await sendClientSummary.mutateAsync(client.id);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[560px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-primary" />
            <span>Balance email preview — {client?.name}</span>
          </DialogTitle>
          <DialogDescription>
            This is the exact balance summary format sent automatically on the
            1st of each month when due items exist.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : errorMessage ? (
          <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-[13px] text-destructive">
            {errorMessage}
          </div>
        ) : preview ? (
          <div className="space-y-3 py-2">
            <div className="rounded-xl border border-border bg-notes-surface p-3.5 space-y-1.5 text-[12px]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">From</span>
                <span className="font-mono text-foreground truncate">
                  {preview.fromName} &lt;{preview.fromEmail}&gt;
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">To</span>
                <span className="font-mono text-foreground truncate">
                  {preview.to || "Not set"}
                </span>
              </div>
              {preview.replyTo && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Reply-To</span>
                  <span className="font-mono text-foreground truncate">
                    {preview.replyTo}
                  </span>
                </div>
              )}
              {preview.subject && (
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/70">
                  <span className="text-muted-foreground">Subject</span>
                  <span className="font-medium text-foreground truncate">
                    {preview.subject}
                  </span>
                </div>
              )}
            </div>

            {preview.itemCount === 0 ? (
              <div className="rounded-xl border border-dashed border-border-strong p-6 text-center text-[13px] text-muted-foreground">
                {preview.reason || "No open due balances for this client."}
              </div>
            ) : (
              <pre className="whitespace-pre-wrap rounded-xl border border-border bg-card p-4 font-mono text-[12px] leading-relaxed text-foreground overflow-x-auto">
                {preview.text}
              </pre>
            )}

            {preview.reason && preview.itemCount > 0 && (
              <p className="text-[12px] text-amber-600 dark:text-amber-400">
                {preview.reason}
              </p>
            )}
          </div>
        ) : null}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Close
          </Button>
          <Button
            type="button"
            disabled={
              isLoading ||
              !preview?.canSend ||
              preview.itemCount === 0 ||
              sendClientSummary.isPending
            }
            onClick={() => void handleSend()}
            className="gap-1.5"
          >
            {sendClientSummary.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            <span>Send now</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export { getItemDueCents };
