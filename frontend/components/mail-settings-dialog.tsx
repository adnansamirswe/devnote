"use client";

import React, { useState } from "react";
import { MailSenderMode, UserMailSettingsPublic, UserProfile } from "@/types";
import { useMailSettings, usePaymentMutations } from "@/lib/queries";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Loader2, Mail, Send, Server } from "lucide-react";

interface MailSettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: UserProfile | null;
}

function MailSettingsForm({
  settings,
  user,
  onClose,
}: {
  settings: UserMailSettingsPublic;
  user: UserProfile | null;
  onClose: () => void;
}) {
  const { updateMailSettings, sendTestMail } = usePaymentMutations();

  const [mode, setMode] = useState<MailSenderMode>(settings.mode);
  const [senderName, setSenderName] = useState(settings.senderName);
  const [senderHandle, setSenderHandle] = useState(settings.senderHandle);
  const [replyToEmail, setReplyToEmail] = useState(settings.replyToEmail);
  const [smtpHost, setSmtpHost] = useState(settings.smtpHost);
  const [smtpPort, setSmtpPort] = useState<number>(settings.smtpPort || 465);
  const [smtpUser, setSmtpUser] = useState(settings.smtpUser);
  const [smtpPass, setSmtpPass] = useState("");
  const [clearSmtpPassword, setClearSmtpPassword] = useState(false);
  const [smtpFromEmail, setSmtpFromEmail] = useState(settings.smtpFromEmail);

  const byzoDomain = settings.byzoDomain || "byzo.cc";
  const defaultName = user?.username
    ? user.username.charAt(0).toUpperCase() + user.username.slice(1)
    : "Your Name";
  const previewName = senderName.trim() || defaultName;
  const previewEmail =
    mode === "custom_smtp"
      ? smtpFromEmail.trim() || "you@yourdomain.com"
      : `${(senderHandle.trim() || user?.username || "username").toLowerCase()}@${byzoDomain}`;
  const previewReplyTo = replyToEmail.trim();
  const freemailReplyToWarning =
    mode === "byzo" &&
    /@(gmail\.com|yahoo\.com|outlook\.com|hotmail\.com|icloud\.com)$/i.test(
      previewReplyTo
    );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateMailSettings.mutateAsync({
      mode,
      senderName: senderName.trim(),
      senderHandle: senderHandle.trim().toLowerCase(),
      replyToEmail: replyToEmail.trim().toLowerCase(),
      smtpHost: smtpHost.trim().toLowerCase(),
      smtpPort,
      smtpUser: smtpUser.trim(),
      ...(smtpPass ? { smtpPass } : {}),
      clearSmtpPassword,
      smtpFromEmail: smtpFromEmail.trim().toLowerCase(),
    });
    setSmtpPass("");
    setClearSmtpPassword(false);
  };

  return (
    <form onSubmit={handleSave}>
      <div className="space-y-4 py-4">
        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-secondary/50 p-1">
          <button
            type="button"
            onClick={() => setMode("byzo")}
            className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors cursor-pointer ${
              mode === "byzo"
                ? "bg-card text-foreground shadow-xs border border-border"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Mail className="h-3.5 w-3.5" />
            <span>@{byzoDomain} sender</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("custom_smtp")}
            className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors cursor-pointer ${
              mode === "custom_smtp"
                ? "bg-card text-foreground shadow-xs border border-border"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Server className="h-3.5 w-3.5" />
            <span>Custom SMTP</span>
          </button>
        </div>

        {/* Live Sender Preview */}
        <div className="rounded-xl border border-border bg-notes-surface px-3.5 py-2.5 space-y-1">
          <div className="text-[11px] font-medium text-muted-foreground">
            Clients will see
          </div>
          <div className="text-[13px] text-foreground break-all">
            <span className="font-semibold">{previewName}</span>{" "}
            <span className="font-mono text-[12px] text-muted-foreground">
              &lt;{previewEmail}&gt;
            </span>
          </div>
          {previewReplyTo && (
            <div className="text-[12px] text-muted-foreground break-all">
              Reply-To:{" "}
              <span className="font-mono text-[11px] text-foreground/90">
                {previewReplyTo}
              </span>
            </div>
          )}
        </div>

        {/* Shared Display Name & Reply-To */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-[13px] font-medium text-foreground">
              Display name
            </label>
            <Input
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              placeholder={defaultName}
              maxLength={80}
            />
            <p className="text-[11px] text-muted-foreground">
              Shown as the sender name and email sign-off.
            </p>
          </div>
          <div className="space-y-1.5">
            <label className="text-[13px] font-medium text-foreground">
              Reply-To email (optional)
            </label>
            <Input
              type="email"
              value={replyToEmail}
              onChange={(e) => setReplyToEmail(e.target.value)}
              placeholder="Leave blank for best deliverability"
              className="font-mono text-[12px]"
            />
            {freemailReplyToWarning ? (
              <p className="text-[11px] text-amber-600 dark:text-amber-400">
                Using a Gmail/freemail Reply-To on @{byzoDomain} can trigger
                spam filters. Leave blank or use a custom SMTP instead.
              </p>
            ) : (
              <p className="text-[11px] text-muted-foreground">
                Optional. Leaving this blank avoids cross-domain spam flags.
              </p>
            )}
          </div>
        </div>

        {mode === "byzo" ? (
          <div className="space-y-1.5">
            <label className="text-[13px] font-medium text-foreground">
              Sender handle
            </label>
            <div className="flex items-center">
              <Input
                value={senderHandle}
                onChange={(e) => setSenderHandle(e.target.value.toLowerCase())}
                placeholder={user?.username || "username"}
                maxLength={32}
                className="rounded-r-none font-mono text-[13px]"
              />
              <span className="inline-flex h-9 items-center rounded-r-lg border border-l-0 border-input bg-secondary px-3 font-mono text-[12px] text-muted-foreground shrink-0">
                @{byzoDomain}
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Leave blank to use your account username (
              <span className="font-mono">
                {user?.username || "user"}@{byzoDomain}
              </span>
              ).
            </p>
          </div>
        ) : (
          <div className="space-y-3 pt-1 border-t border-border">
            <div className="space-y-1.5">
              <label className="text-[13px] font-medium text-foreground">
                From email address
              </label>
              <Input
                type="email"
                value={smtpFromEmail}
                onChange={(e) => setSmtpFromEmail(e.target.value)}
                placeholder="billing@yourdomain.com"
                className="font-mono text-[13px]"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 space-y-1.5">
                <label className="text-[13px] font-medium text-foreground">
                  SMTP host
                </label>
                <Input
                  value={smtpHost}
                  onChange={(e) => setSmtpHost(e.target.value)}
                  placeholder="smtp.gmail.com"
                  className="font-mono text-[13px]"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[13px] font-medium text-foreground">
                  Port
                </label>
                <select
                  value={smtpPort}
                  onChange={(e) => setSmtpPort(Number(e.target.value))}
                  className="h-9 w-full rounded-lg border border-input bg-background px-2.5 font-mono text-[13px] text-foreground focus:outline-none focus:border-primary/50"
                >
                  <option value={465}>465 (SSL)</option>
                  <option value={587}>587 (TLS)</option>
                  <option value={2525}>2525</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-[13px] font-medium text-foreground">
                  SMTP username
                </label>
                <Input
                  value={smtpUser}
                  onChange={(e) => setSmtpUser(e.target.value)}
                  placeholder="you@yourdomain.com"
                  className="font-mono text-[12px]"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[13px] font-medium text-foreground">
                  SMTP password / app key
                </label>
                <Input
                  type="password"
                  value={smtpPass}
                  onChange={(e) => {
                    setSmtpPass(e.target.value);
                    if (e.target.value) setClearSmtpPassword(false);
                  }}
                  placeholder={
                    settings.hasSmtpPassword && !clearSmtpPassword
                      ? "•••••••• (saved encrypted)"
                      : "Enter SMTP password"
                  }
                  autoComplete="new-password"
                />
                {settings.hasSmtpPassword && (
                  <button
                    type="button"
                    onClick={() => {
                      setClearSmtpPassword((v) => !v);
                      setSmtpPass("");
                    }}
                    className="text-[11px] text-muted-foreground hover:text-destructive transition-colors cursor-pointer"
                  >
                    {clearSmtpPassword
                      ? "Will clear saved password on save (undo)"
                      : "Clear saved password"}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      <DialogFooter className="flex-col sm:flex-row sm:justify-between gap-2 pt-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={sendTestMail.isPending}
          onClick={() => void sendTestMail.mutateAsync()}
          className="gap-1.5"
        >
          {sendTestMail.isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Send className="h-3.5 w-3.5" />
          )}
          <span>Send test to my inbox</span>
        </Button>
        <div className="flex items-center gap-2 justify-end">
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button type="submit" disabled={updateMailSettings.isPending}>
            {updateMailSettings.isPending ? "Saving…" : "Save settings"}
          </Button>
        </div>
      </DialogFooter>
    </form>
  );
}

export function MailSettingsDialog({
  open,
  onOpenChange,
  user,
}: MailSettingsDialogProps) {
  const { data: settings, isLoading } = useMailSettings(open);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[540px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Client email sender</DialogTitle>
          <DialogDescription>
            Choose how automated Day-1 balance summaries and milestone updates
            are sent to your clients.
          </DialogDescription>
        </DialogHeader>

        {isLoading || !settings ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <MailSettingsForm
            key={`${open}-${settings.mode}-${settings.effectiveFromEmail}-${settings.hasSmtpPassword}`}
            settings={settings}
            user={user}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
