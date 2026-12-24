"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/features/landing/brand-mark";

export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  const t = useTranslations("errors.boundary");

  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-xl items-center px-4 py-12">
      <div className="flex w-full flex-col items-start gap-4 rounded-3xl border border-border bg-card p-8 shadow-card">
        <BrandMark className="size-8 text-foreground" />
        <h1 className="font-heading text-4xl leading-none font-normal tracking-[-0.02em]">
          {t("title")}
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">{t("body")}</p>
        <Button type="button" onClick={() => retry()} className="mt-1">
          {t("retry")}
        </Button>
      </div>
    </main>
  );
}
