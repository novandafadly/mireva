"use client";

import { useActionState, useState, type ReactNode } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AuthFormState } from "./actions";
import { CheckEmailPanel } from "./check-email-panel";
import { TurnstileWidget } from "./turnstile-widget";

type Field = "fullName" | "email" | "password" | "newPassword" | "confirmPassword";

const FIELD_PROPS: Record<Field, { name: string; type: string; autoComplete: string }> = {
  fullName: { name: "fullName", type: "text", autoComplete: "name" },
  email: { name: "email", type: "email", autoComplete: "email" },
  password: { name: "password", type: "password", autoComplete: "current-password" },
  newPassword: { name: "password", type: "password", autoComplete: "new-password" },
  confirmPassword: { name: "confirmPassword", type: "password", autoComplete: "new-password" },
};

export function AuthForm({
  action,
  fields,
  submitLabel,
  nextPath,
  hint,
  aside,
  turnstileSiteKey,
}: {
  action: (state: AuthFormState, formData: FormData) => Promise<AuthFormState>;
  fields: Field[];
  submitLabel: string;
  nextPath?: string;
  hint?: string;
  /** Tautan kecil di bawah kolom terakhir, mis. "Lupa sandi?". */
  aside?: ReactNode;
  /** Kosong berarti Turnstile tidak dipakai dan formulir bekerja seperti biasa. */
  turnstileSiteKey?: string;
}) {
  const t = useTranslations("auth");
  const [state, formAction, pending] = useActionState(action, {});
  const [shown, setShown] = useState(false);
  const [values, setValues] = useState<Partial<Record<Field, string>>>({});
  const [dismissed, setDismissed] = useState<AuthFormState | null>(null);

  if (state.notice === "checkEmail" && state !== dismissed && values.email) {
    return (
      <CheckEmailPanel
        email={values.email}
        nextPath={nextPath}
        turnstileSiteKey={turnstileSiteKey}
        onChangeEmail={() => setDismissed(state)}
      />
    );
  }

  if (state.notice && state !== dismissed) {
    return (
      <Alert role="status">
        <AlertDescription>{t(`notices.${state.notice}`)}</AlertDescription>
      </Alert>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {nextPath ? <input type="hidden" name="lanjut" value={nextPath} /> : null}
      {fields.map((field) => {
        const props = FIELD_PROPS[field];
        const id = `auth-${field}`;
        const isNewPassword = field === "newPassword";
        const isPassword = field === "password" || isNewPassword || field === "confirmPassword";
        const controlledProps = isPassword
          ? {}
          : {
              value: values[field] ?? "",
              onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
                setValues((prev) => ({ ...prev, [field]: event.target.value })),
            };
        return (
          <div key={field} className="flex flex-col gap-1">
            <Label htmlFor={id}>{t(`fields.${field}`)}</Label>
            <div className="relative">
              <Input
                id={id}
                required
                minLength={isNewPassword ? 8 : undefined}
                aria-describedby={isNewPassword && hint ? `${id}-hint` : undefined}
                {...props}
                {...controlledProps}
                type={isPassword && shown ? "text" : props.type}
                className={isPassword ? "pr-12" : undefined}
              />
              {isPassword ? (
                <button
                  type="button"
                  onClick={() => setShown((value) => !value)}
                  aria-label={t(shown ? "hidePassword" : "showPassword")}
                  aria-pressed={shown}
                  className="absolute top-0.5 right-0.5 flex size-11 items-center justify-center rounded-full text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {shown ? (
                    <EyeOff aria-hidden="true" className="size-5" strokeWidth={1.5} />
                  ) : (
                    <Eye aria-hidden="true" className="size-5" strokeWidth={1.5} />
                  )}
                </button>
              ) : null}
            </div>
            {isNewPassword && hint ? (
              <p id={`${id}-hint`} className="text-muted-foreground">
                {hint}
              </p>
            ) : null}
          </div>
        );
      })}
      {aside}
      {turnstileSiteKey ? <TurnstileWidget siteKey={turnstileSiteKey} resetKey={state} /> : null}
      {state.error ? (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{t(`errors.${state.error}`)}</AlertDescription>
        </Alert>
      ) : null}
      <Button type="submit" className="w-full" disabled={pending}>
        {submitLabel}
      </Button>
    </form>
  );
}
