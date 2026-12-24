"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { fieldClass } from "@/components/form-styles";
import { Button, buttonVariants } from "@/components/ui/button";
import { decideAction, type AssistantActionState } from "./actions";
import type { AssistantAction, AssistantThread } from "./queries";

const STARTER_PROMPTS = [
  "Apa prioritas tugas minggu ini?",
  "Ringkas sisa anggaran dan pembayaran terdekat",
  "Tambah checklist fitting baju pengantin bulan depan",
] as const;

function ActionCard({
  weddingId,
  action,
  canApply,
  onChanged,
}: {
  weddingId: string;
  action: AssistantAction;
  canApply: boolean;
  onChanged?: () => void;
}) {
  const t = useTranslations("assistant");
  const router = useRouter();
  const [error, setError] = useState<NonNullable<AssistantActionState["error"]> | null>(null);
  const [pending, startTransition] = useTransition();

  function decide(approve: boolean) {
    setError(null);
    startTransition(async () => {
      const result: AssistantActionState = await decideAction(weddingId, action.id, approve);
      if (result.error) setError(result.error);
      else {
        router.refresh();
        onChanged?.();
      }
    });
  }

  return (
    <li className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-5 shadow-card">
      <p className="text-sm font-semibold">{t("proposalTitle")}</p>
      <div className="grid gap-2.5 text-sm sm:grid-cols-2">
        <div className="rounded-2xl bg-muted p-3.5">
          <p className="text-xs font-semibold text-muted-foreground">{t("before")}</p>
          <p className="mt-1">{t("nothing")}</p>
        </div>
        <div className="rounded-2xl border border-primary/40 bg-lime/15 p-3.5">
          <p className="text-xs font-semibold text-brand-text">{t("after")}</p>
          <p className="mt-1 font-semibold">{action.title}</p>
          <p className="text-xs text-muted-foreground">
            {t("stage")}: {action.stage}
            {action.dueDate ? ` · ${t("due")} ${action.dueDate}` : ""}
          </p>
        </div>
      </div>
      {action.status === "pending" ? (
        canApply ? (
          <div className="flex gap-2">
            <Button type="button" size="sm" disabled={pending} onClick={() => decide(true)}>
              {t("approve")}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={pending}
              onClick={() => decide(false)}
            >
              {t("reject")}
            </Button>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">{t("needsEdit")}</p>
        )
      ) : (
        <p className="text-xs font-semibold text-muted-foreground">
          {t(`status.${action.status}`)}
        </p>
      )}
      {error ? (
        <p role="alert" className="text-sm font-semibold text-late">
          {t(`errors.${error}`)}
        </p>
      ) : null}
    </li>
  );
}

export function AssistantChat({
  weddingId,
  thread,
  canApply,
  monthlyQuota,
  usedThisMonth = 0,
  isDemoMode = false,
  onChanged,
}: {
  weddingId: string;
  thread: AssistantThread | null;
  canApply: boolean;
  monthlyQuota?: number;
  usedThisMonth?: number;
  isDemoMode?: boolean;
  /** Panel geser memuat ulang datanya sendiri karena tidak berada di pohon server halaman. */
  onChanged?: () => void;
}) {
  const t = useTranslations("assistant");
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [freshThread, setFreshThread] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remainingOverride, setRemainingOverride] = useState<number | null>(null);

  const visibleThread = freshThread ? null : thread;
  const remainingTokens =
    remainingOverride ??
    (typeof monthlyQuota === "number" ? Math.max(0, monthlyQuota - usedThisMonth) : null);

  async function submitMessage(rawMessage: string) {
    const message = rawMessage.trim();
    if (!message) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/ai/assistant", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ weddingId, threadId: visibleThread?.id, message }),
      });
      const body = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        remainingTokens?: number;
      };
      if (!response.ok || !body.ok) {
        setError(body.error ?? "generic");
        return;
      }
      if (typeof body.remainingTokens === "number") {
        setRemainingOverride(body.remainingTokens);
      }
      setFreshThread(false);
      form.current?.reset();
      router.refresh();
      onChanged?.();
    } catch {
      setError("generic");
    } finally {
      setBusy(false);
    }
  }

  function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = String(new FormData(event.currentTarget).get("message") ?? "");
    void submitMessage(message);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {remainingTokens !== null ? (
            <span className="rounded-full bg-muted px-3 py-1 font-mono text-xs text-muted-foreground tabular-nums">
              Sisa {remainingTokens.toLocaleString("id-ID")} token bulan ini
            </span>
          ) : null}
          {isDemoMode ? (
            <span className="rounded-full bg-soon-wash px-3 py-1 text-xs font-semibold text-soon">
              Mode demo — tidak memotong kuota
            </span>
          ) : null}
        </div>
        {visibleThread && visibleThread.messages.length > 0 ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => {
              setFreshThread(true);
              setError(null);
            }}
          >
            Percakapan baru
          </Button>
        ) : null}
      </div>

      {remainingTokens !== null && remainingTokens <= 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-soon/30 bg-soon-wash px-4 py-3 text-xs text-soon">
          <span className="font-medium">Kuota token AI bulan ini sudah habis.</span>
          <Link
            href={`/app/w/${weddingId}/pengaturan/paket`}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Lihat Paket &amp; Kuota
          </Link>
        </div>
      ) : null}

      {visibleThread && visibleThread.messages.length > 0 ? (
        <ul aria-live="polite" className="flex flex-col gap-3">
          {visibleThread.messages.map((message) => (
            <li
              key={message.id}
              className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm whitespace-pre-line shadow-card ${
                message.role === "user"
                  ? "self-end bg-nav text-nav-text"
                  : "border border-border bg-card text-foreground"
              }`}
            >
              {message.content}
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">{t("empty")}</p>
          <div className="flex flex-wrap gap-2">
            {STARTER_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={busy}
                onClick={() => {
                  if (textareaRef.current) {
                    textareaRef.current.value = prompt;
                    textareaRef.current.focus();
                  }
                }}
                className="rounded-full border border-border bg-card px-3.5 py-1.5 text-left text-xs font-medium text-brand-text hover:bg-muted disabled:opacity-50"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      )}

      {visibleThread && visibleThread.actions.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {visibleThread.actions.map((action) => (
            <ActionCard
              key={action.id}
              weddingId={weddingId}
              action={action}
              canApply={canApply}
              onChanged={onChanged}
            />
          ))}
        </ul>
      ) : null}

      <form ref={form} onSubmit={send} className="flex flex-col gap-2">
        <label htmlFor="assistant-message" className="text-sm font-medium">
          {t("ask")}
        </label>
        <textarea
          ref={textareaRef}
          id="assistant-message"
          name="message"
          required
          rows={3}
          maxLength={1000}
          disabled={busy}
          placeholder={t("placeholder")}
          className={`${fieldClass} py-3 text-sm`}
        />
        <Button type="submit" disabled={busy} className="sm:self-start">
          {busy ? t("thinking") : t("send")}
        </Button>
        {error ? (
          <p role="alert" className="text-sm font-semibold text-late">
            {t(`errors.${errorKey(error)}`)}
          </p>
        ) : null}
      </form>
      <p className="text-xs text-muted-foreground">{t("disclaimer")}</p>
    </div>
  );
}

const CHAT_ERRORS = [
  "ai_not_included",
  "ai_quota_exceeded",
  "rate_limited",
  "forbidden",
  "invalid_payload",
  "generic",
] as const;

function errorKey(error: string): (typeof CHAT_ERRORS)[number] {
  return (CHAT_ERRORS as readonly string[]).includes(error)
    ? (error as (typeof CHAT_ERRORS)[number])
    : "generic";
}
