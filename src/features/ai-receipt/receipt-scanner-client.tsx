"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BotanicalFlourish } from "@/components/botanical-flourish";
import { fieldClass } from "@/components/form-styles";
import { ProgressBar } from "@/components/progress-bar";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatRupiah } from "@/lib/money";
import { confirmReceiptScanToPayment, discardReceiptScan } from "./actions";
import type { ReceiptScanRecord } from "./queries";

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const comma = result.indexOf(",");
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error("read_failed"));
    reader.readAsDataURL(file);
  });
}

export function ReceiptScannerClient({
  weddingId,
  monthlyQuota,
  usedThisMonth,
  monthWib,
  budgetItems,
  scans,
  canEditBudget,
  isDemoMode = false,
}: {
  weddingId: string;
  monthlyQuota: number;
  usedThisMonth: number;
  monthWib: string;
  budgetItems: Array<{ id: string; name: string }>;
  scans: ReceiptScanRecord[];
  canEditBudget: boolean;
  isDemoMode?: boolean;
}) {
  const router = useRouter();
  const [textExcerpt, setTextExcerpt] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [consent, setConsent] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const remaining = Math.max(0, monthlyQuota - usedThisMonth);
  const usedPercent =
    monthlyQuota > 0 ? Math.min(100, Math.round((usedThisMonth * 100) / monthlyQuota)) : 0;

  async function handleScan(event: React.FormEvent) {
    event.preventDefault();
    if (!consent) {
      setFeedback({ kind: "err", text: "Centang persetujuan pemrosesan AI terlebih dahulu." });
      return;
    }
    setScanning(true);
    setFeedback(null);

    try {
      let imageBase64: string | undefined;
      let mimeType: string | undefined;
      if (file) {
        imageBase64 = await fileToBase64(file);
        mimeType = file.type;
      }

      const res = await fetch("/api/ai/receipt-scan", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          weddingId,
          mimeType,
          imageBase64,
          textExcerpt: textExcerpt.trim() || undefined,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        const msg =
          json.error === "ai_quota_exceeded"
            ? "Kuota token AI bulan ini sudah habis."
            : json.error === "ai_not_included"
              ? "Paket wedding ini tidak memiliki kuota AI."
              : "Gagal memindai struk. Periksa berkas atau teks struk kamu.";
        setFeedback({ kind: "err", text: msg });
        return;
      }

      setTextExcerpt("");
      setFile(null);
      setFeedback({
        kind: "ok",
        text: "Usulan pembayaran siap ditinjau di bawah. Belum ada pembayaran yang disimpan otomatis.",
      });
      router.refresh();
    } catch {
      setFeedback({ kind: "err", text: "Koneksi terganggu. Coba lagi." });
    } finally {
      setScanning(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="relative overflow-hidden rounded-3xl bg-nav p-6 text-nav-text shadow-card md:p-7">
        <BotanicalFlourish className="absolute -right-8 -bottom-6 h-44 w-60 text-nav-label/60" />
        <div className="relative flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-heading text-2xl leading-none font-normal text-white">
              Kuota AI Bulan {monthWib} (WIB)
            </h2>
            <p className="text-sm text-nav-label tabular-nums">
              Terpakai{" "}
              <strong className="text-white">{usedThisMonth.toLocaleString("id-ID")}</strong> /{" "}
              {monthlyQuota.toLocaleString("id-ID")} token (sisa{" "}
              <strong className="text-lime">{remaining.toLocaleString("id-ID")}</strong>)
            </p>
          </div>
          {monthlyQuota > 0 ? (
            <ProgressBar
              percent={usedPercent}
              label={`Pemakaian token AI ${usedPercent}%`}
              onBrand
            />
          ) : null}
          {isDemoMode ? (
            <p className="rounded-2xl border border-lime/40 bg-lime/15 px-3.5 py-2 text-xs font-medium text-lime">
              Mode demo aktif — pemakaian saat ini memakai pembaca simulasi dan tidak memotong kuota
              token AI.
            </p>
          ) : null}
          {monthlyQuota <= 0 || remaining <= 0 ? (
            <div>
              <Link
                href={`/app/w/${weddingId}/pengaturan/paket`}
                className={buttonVariants({ variant: "lime", size: "sm" })}
              >
                Lihat Paket &amp; Kuota
              </Link>
            </div>
          ) : null}
        </div>
      </section>

      {canEditBudget && monthlyQuota > 0 ? (
        <form
          onSubmit={handleScan}
          className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-6 shadow-card"
        >
          <h2 className="font-heading text-3xl leading-none font-normal tracking-[-0.015em]">
            Pindai Struk Baru
          </h2>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="receipt-file">Foto struk (JPG/PNG/WebP, maks. 5 MB)</Label>
            <Input
              id="receipt-file"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              disabled={scanning || remaining <= 0}
              className="file:mr-3 file:rounded-full file:border file:border-border file:bg-muted file:px-3 file:text-xs file:font-semibold"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="receipt-text">Atau tempel teks bukti transfer / catatan struk</Label>
            <textarea
              id="receipt-text"
              rows={3}
              maxLength={2000}
              className={`${fieldClass} py-2.5`}
              placeholder="Contoh: Transfer DP Katering 2026-12-02 Rp 5.000.000"
              value={textExcerpt}
              onChange={(e) => setTextExcerpt(e.target.value)}
              disabled={scanning || remaining <= 0}
            />
          </div>
          <label className="flex items-start gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              disabled={scanning}
              className="mt-0.5 size-4 accent-primary"
            />
            <span>
              Saya memahami struk dapat memuat data pribadi dan akan diproses oleh penyedia AI
              (nomor rekening/HP/email pada teks disensor otomatis). AI hanya membuat usulan dan
              tidak mencatat pembayaran sebelum saya konfirmasi.
            </span>
          </label>
          {feedback ? (
            <p
              role={feedback.kind === "err" ? "alert" : "status"}
              className={
                feedback.kind === "err"
                  ? "text-sm font-semibold text-soon"
                  : "text-sm font-medium text-brand-text"
              }
            >
              {feedback.text}
            </p>
          ) : null}
          <Button
            type="submit"
            disabled={scanning || remaining <= 0 || (!file && !textExcerpt.trim())}
            className="sm:self-start"
          >
            {scanning ? "Memindai..." : "Pindai & Buat Usulan"}
          </Button>
        </form>
      ) : null}

      <section className="flex flex-col gap-4">
        <h2 className="font-heading text-3xl leading-none font-normal tracking-[-0.015em]">
          Usulan &amp; Riwayat Pindai Struk
        </h2>
        {scans.length === 0 ? (
          <p className="rounded-3xl border border-dashed border-border bg-card/60 p-8 text-center text-sm text-muted-foreground">
            Belum ada riwayat pemindaian struk.
          </p>
        ) : (
          <ul className="flex flex-col gap-4">
            {scans.map((scan) => (
              <li
                key={scan.id}
                className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-6 shadow-card"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold tabular-nums">
                    {scan.proposal.label || "Usulan Struk"} ·{" "}
                    {typeof scan.proposal.amount === "number"
                      ? formatRupiah(scan.proposal.amount)
                      : "-"}
                  </p>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      scan.status === "confirmed"
                        ? "bg-ok-wash text-ok"
                        : scan.status === "extracted"
                          ? "bg-soon-wash text-soon"
                          : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {scan.status === "confirmed"
                      ? "Tersimpan"
                      : scan.status === "extracted"
                        ? "Perlu konfirmasi"
                        : "Diabaikan"}{" "}
                    ({scan.inputTokens + scan.outputTokens} token)
                  </span>
                </div>

                {scan.status === "extracted" && canEditBudget && budgetItems.length > 0 ? (
                  <form
                    action={confirmReceiptScanToPayment.bind(null, weddingId, scan.id)}
                    className="grid gap-3 border-t border-line-2 pt-3 sm:grid-cols-2"
                  >
                    <div className="flex flex-col gap-1 sm:col-span-2">
                      <Label htmlFor={`item-${scan.id}`}>Pos anggaran tujuan</Label>
                      <select
                        id={`item-${scan.id}`}
                        name="budgetItemId"
                        className={`${fieldClass} h-12`}
                        required
                      >
                        {budgetItems.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex flex-col gap-1">
                      <Label htmlFor={`lbl-${scan.id}`}>Label pembayaran</Label>
                      <Input
                        id={`lbl-${scan.id}`}
                        name="label"
                        required
                        defaultValue={scan.proposal.label ?? ""}
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <Label htmlFor={`amt-${scan.id}`}>Nominal (Rp)</Label>
                      <Input
                        id={`amt-${scan.id}`}
                        name="amount"
                        required
                        inputMode="numeric"
                        defaultValue={
                          typeof scan.proposal.amount === "number"
                            ? String(scan.proposal.amount)
                            : ""
                        }
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <Label htmlFor={`dt-${scan.id}`}>Tanggal bayar</Label>
                      <Input
                        id={`dt-${scan.id}`}
                        name="paidAt"
                        type="date"
                        defaultValue={scan.proposal.paidAt ?? ""}
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <Label htmlFor={`mth-${scan.id}`}>Metode</Label>
                      <Input
                        id={`mth-${scan.id}`}
                        name="method"
                        defaultValue={scan.proposal.method ?? ""}
                      />
                    </div>
                    <div className="flex flex-wrap gap-2 sm:col-span-2">
                      <Button type="submit" size="sm">
                        Konfirmasi &amp; Simpan ke Pembayaran
                      </Button>
                      <Button
                        type="submit"
                        formAction={discardReceiptScan.bind(null, weddingId, scan.id)}
                        formNoValidate
                        variant="outline"
                        size="sm"
                      >
                        Abaikan Usulan
                      </Button>
                    </div>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
