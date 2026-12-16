"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatRupiah, parseRupiah } from "@/lib/money";
import type { PublicRegistryItem } from "./queries";

export function PublicRegistryClient({
  slug,
  inviteToken,
  initialItems,
}: {
  slug: string;
  inviteToken?: string;
  initialItems: PublicRegistryItem[];
}) {
  const [items, setItems] = useState(initialItems);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [claimerName, setClaimerName] = useState("");
  const [claimerContact, setClaimerContact] = useState("");
  const [amountRaw, setAmountRaw] = useState("");
  const [note, setNote] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const selected = items.find((i) => i.id === selectedId) ?? null;

  async function handleClaim(event: React.FormEvent) {
    event.preventDefault();
    if (!selected) return;
    setSubmitting(true);
    setFeedback(null);

    const parsedAmount = selected.mode === "whole" ? null : parseRupiah(amountRaw);
    if (selected.mode !== "whole" && (!parsedAmount || parsedAmount < 1)) {
      setFeedback({ kind: "err", text: "Masukkan nominal kontribusi yang valid." });
      setSubmitting(false);
      return;
    }

    try {
      const res = await fetch("/api/public/registry/claim", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          slug,
          itemId: selected.id,
          claimerName: claimerName.trim(),
          claimerContact: claimerContact.trim(),
          amount: parsedAmount,
          note: note.trim(),
          isAnonymous,
          inviteToken,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        const msg =
          json.error === "item_already_claimed"
            ? "Item ini baru saja diklaim tamu lain."
            : json.error === "amount_exceeds_target"
              ? "Nominal melebihi sisa target yang dibutuhkan."
              : json.error === "rate_limited"
                ? "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi."
                : "Gagal mencatat klaim. Periksa isian Anda.";
        setFeedback({ kind: "err", text: msg });
        return;
      }

      setItems((prev) =>
        prev.map((item) => {
          if (item.id !== selected.id) return item;
          if (item.mode === "whole") {
            return { ...item, isFullyClaimed: true };
          }
          const nextClaimed = item.claimedAmount + (parsedAmount ?? 0);
          const nextRem =
            item.targetAmount !== null ? Math.max(0, item.targetAmount - nextClaimed) : null;
          return {
            ...item,
            claimedAmount: nextClaimed,
            remainingAmount: nextRem,
            isFullyClaimed: nextRem !== null && nextRem <= 0,
          };
        }),
      );
      setFeedback({
        kind: "ok",
        text: "Klaim kado tercatat! Silakan serahkan kado atau transfer langsung ke rekening mempelai (platform tidak memproses pembayaran).",
      });
      setSelectedId(null);
      setAmountRaw("");
      setNote("");
    } catch {
      setFeedback({ kind: "err", text: "Koneksi terganggu. Coba lagi." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <p className="rounded-2xl border bg-muted/40 p-4 text-sm text-muted-foreground">
        Wishlist ini hanya mencatat klaim agar kado tidak dobel. Pengiriman kado atau transfer dana
        dilakukan langsung antara tamu dan mempelai — platform tidak pernah memegang dana tamu.
      </p>

      {feedback ? (
        <p
          role={feedback.kind === "err" ? "alert" : "status"}
          className={
            feedback.kind === "err"
              ? "rounded-xl border border-late/40 bg-late/10 p-3 text-sm font-semibold text-late"
              : "rounded-xl border border-primary/40 bg-primary/10 p-3 text-sm font-medium text-brand-text"
          }
        >
          {feedback.text}
        </p>
      ) : null}

      {items.length === 0 ? (
        <p className="text-center text-sm text-muted-foreground">Belum ada daftar wishlist kado.</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex flex-col justify-between gap-3 rounded-2xl border bg-card p-5 shadow-card"
            >
              <div className="flex flex-col gap-1.5">
                <h2 className="font-heading text-lg font-extrabold">{item.title}</h2>
                {item.description ? (
                  <p className="text-sm text-muted-foreground">{item.description}</p>
                ) : null}
                {item.targetAmount !== null ? (
                  <p className="text-xs text-muted-foreground">
                    Target: {formatRupiah(item.targetAmount)}
                    {item.mode !== "whole" && item.remainingAmount !== null
                      ? ` · Sisa: ${formatRupiah(item.remainingAmount)}`
                      : ""}
                  </p>
                ) : null}
                {item.externalUrl ? (
                  <a
                    href={item.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-semibold text-brand-text underline"
                  >
                    Lihat referensi produk
                  </a>
                ) : null}
              </div>

              {item.isFullyClaimed ? (
                <span className="inline-flex h-10 items-center justify-center rounded-xl bg-muted px-3 text-xs font-semibold text-muted-foreground">
                  Sudah terpenuhi
                </span>
              ) : (
                <Button
                  type="button"
                  variant={selectedId === item.id ? "outline" : "default"}
                  onClick={() => {
                    setSelectedId(item.id);
                    setFeedback(null);
                  }}
                >
                  {item.mode === "whole" ? "Klaim kado ini" : "Ikut berkontribusi"}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      {selected ? (
        <form
          onSubmit={handleClaim}
          className="flex flex-col gap-4 rounded-2xl border border-primary/40 bg-card p-5 shadow-card"
        >
          <h3 className="font-heading text-lg font-extrabold">Klaim: {selected.title}</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="claim-name">Nama Anda</Label>
              <Input
                id="claim-name"
                required
                maxLength={120}
                value={claimerName}
                onChange={(e) => setClaimerName(e.target.value)}
                disabled={submitting}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="claim-contact">Nomor WA / kontak (opsional)</Label>
              <Input
                id="claim-contact"
                maxLength={120}
                value={claimerContact}
                onChange={(e) => setClaimerContact(e.target.value)}
                disabled={submitting}
              />
            </div>
            {selected.mode !== "whole" ? (
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <Label htmlFor="claim-amount">
                  Nominal kontribusi (maks.{" "}
                  {selected.remainingAmount !== null ? formatRupiah(selected.remainingAmount) : "-"}
                  )
                </Label>
                <Input
                  id="claim-amount"
                  required
                  inputMode="numeric"
                  placeholder="500000"
                  value={amountRaw}
                  onChange={(e) => setAmountRaw(e.target.value)}
                  disabled={submitting}
                />
              </div>
            ) : null}
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label htmlFor="claim-note">Ucapan / catatan (opsional)</Label>
              <Input
                id="claim-note"
                maxLength={500}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                disabled={submitting}
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={isAnonymous}
              onChange={(e) => setIsAnonymous(e.target.checked)}
              disabled={submitting}
            />
            Sembunyikan nama saya dari daftar publik (tampil anonim)
          </label>
          <div className="flex gap-2">
            <Button type="submit" disabled={submitting}>
              {submitting ? "Menyimpan..." : "Konfirmasi klaim"}
            </Button>
            <Button type="button" variant="outline" onClick={() => setSelectedId(null)}>
              Batal
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
