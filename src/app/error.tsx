"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  const t = useTranslations("errors.boundary");

  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-[60vh] w-full max-w-xl flex-col items-start justify-center gap-4 px-4 py-12">
      <h1 className="font-heading text-3xl leading-tight font-extrabold">{t("title")}</h1>
      <p className="text-muted-foreground">{t("body")}</p>
      <Button type="button" onClick={() => retry()}>
        {t("retry")}
      </Button>
    </main>
  );
}
