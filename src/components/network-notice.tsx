"use client";

import { useTranslations } from "next-intl";

/** Pesan saat jaringan putus waktu menyimpan: isian formulir tetap ada. */
export function NetworkNotice({ show }: { show?: boolean }) {
  const t = useTranslations("common");
  if (!show) return null;
  return (
    <p role="alert" className="text-sm font-semibold text-soon">
      {t("networkLost")}
    </p>
  );
}
