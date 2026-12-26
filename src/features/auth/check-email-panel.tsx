"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { resendConfirmationEmail, type AuthFormState } from "./actions";
import { cooldownRemaining } from "./cooldown";
import { TurnstileWidget } from "./turnstile-widget";

/**
 * Hitung mundur tidak berada di area live: pembaca layar hanya mengumumkan hasil kirim ulang
 * (alert di bawah), bukan angka yang berubah tiap detik.
 *
 * Layar sesudah daftar: menunjukkan alamat yang dituju, kirim ulang dengan jeda, ganti email,
 * dan saran cek spam. Teksnya sama untuk email baru maupun yang sudah terdaftar, supaya tidak
 * membocorkan siapa yang sudah punya akun.
 */
export function CheckEmailPanel({
  email,
  nextPath,
  turnstileSiteKey,
  onChangeEmail,
}: {
  email: string;
  nextPath?: string;
  turnstileSiteKey?: string;
  onChangeEmail: () => void;
}) {
  const t = useTranslations("auth.checkEmail");
  const [state, action, pending] = useActionState<AuthFormState, FormData>(
    resendConfirmationEmail,
    {},
  );
  const [sentAt, setSentAt] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  const remaining = cooldownRemaining(sentAt, now);

  useEffect(() => {
    if (remaining === 0) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [remaining]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold">{t("title")}</h2>
        <p className="text-sm text-muted-foreground">
          {t("sentTo")} <strong className="break-all text-foreground">{email}</strong>
        </p>
        <p className="text-sm text-muted-foreground">{t("openLink")}</p>
        <p className="text-sm text-muted-foreground">{t("spamHint")}</p>
      </div>

      <form
        action={action}
        onSubmit={() => {
          const current = Date.now();
          setSentAt(current);
          setNow(current);
        }}
        className="flex flex-col gap-3"
      >
        <input type="hidden" name="email" value={email} />
        {nextPath ? <input type="hidden" name="lanjut" value={nextPath} /> : null}
        {turnstileSiteKey ? <TurnstileWidget siteKey={turnstileSiteKey} resetKey={state} /> : null}
        <Button
          type="submit"
          variant="outline"
          className="w-full"
          disabled={pending || remaining > 0}
        >
          {remaining > 0 ? t("resendIn", { seconds: remaining }) : t("resend")}
        </Button>
      </form>

      {state.notice === "confirmResent" ? (
        <Alert role="status">
          <AlertDescription>{t("resent")}</AlertDescription>
        </Alert>
      ) : null}
      {state.error ? (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{t(`errors.${state.error}`)}</AlertDescription>
        </Alert>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <button
          type="button"
          onClick={onChangeEmail}
          className="min-h-11 font-medium text-brand-text underline underline-offset-4"
        >
          {t("changeEmail")}
        </button>
        <Link
          href={`/masuk${nextPath ? `?lanjut=${encodeURIComponent(nextPath)}` : ""}`}
          className="inline-flex min-h-11 items-center font-medium text-brand-text underline underline-offset-4"
        >
          {t("toSignIn")}
        </Link>
      </div>
    </div>
  );
}
