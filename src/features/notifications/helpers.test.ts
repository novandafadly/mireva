import { describe, expect, it } from "vitest";
import {
  computeReminderHorizon,
  formatNotificationTimestamp,
  isWithinReminderHorizon,
  notificationHref,
  resolveChecklistRecipients,
} from "./helpers";

describe("notificationHref", () => {
  it("mengarahkan setiap jenis notifikasi ke halaman ruang kerja yang sesuai", () => {
    expect(notificationHref("w-1", "payment_due")).toBe("/app/w/w-1/anggaran/pembayaran");
    expect(notificationHref("w-1", "checklist_due")).toBe("/app/w/w-1/checklist");
    expect(notificationHref("w-1", "assignment_digest")).toBe("/app/w/w-1/checklist");
    expect(notificationHref("w-1", "system")).toBe("/app/w/w-1/dasbor");
  });
});

describe("computeReminderHorizon & isWithinReminderHorizon", () => {
  it("menghitung batas H+3 sesuai zona waktu wedding saat melewati tengah malam UTC", () => {
    // 2026-12-01T16:30:00Z = 2026-12-01 23:30 WIB, 2026-12-02 00:30 WITA, 2026-12-02 01:30 WIT
    const now = new Date("2026-12-01T16:30:00.000Z");
    expect(computeReminderHorizon(now, "Asia/Jakarta", 3)).toBe("2026-12-04");
    expect(computeReminderHorizon(now, "Asia/Makassar", 3)).toBe("2026-12-05");
    expect(computeReminderHorizon(now, "Asia/Jayapura", 3)).toBe("2026-12-05");

    expect(isWithinReminderHorizon("2026-12-05", now, "Asia/Jakarta", 3)).toBe(false);
    expect(isWithinReminderHorizon("2026-12-05", now, "Asia/Makassar", 3)).toBe(true);
    expect(isWithinReminderHorizon("2026-12-04", now, "Asia/Jakarta", 3)).toBe(true);
  });
});

describe("resolveChecklistRecipients", () => {
  it("menggabungkan pemilik dan assignee tanpa duplikasi", () => {
    expect(resolveChecklistRecipients(["u-owner-1", "u-owner-2"], "u-collab")).toEqual([
      "u-owner-1",
      "u-owner-2",
      "u-collab",
    ]);
    expect(resolveChecklistRecipients(["u-owner-1", "u-owner-2"], "u-owner-1")).toEqual([
      "u-owner-1",
      "u-owner-2",
    ]);
    expect(resolveChecklistRecipients(["u-owner-1"], null)).toEqual(["u-owner-1"]);
  });
});

describe("formatNotificationTimestamp", () => {
  it("memformat waktu hari ini dengan jam di zona waktu wedding", () => {
    const now = new Date("2026-12-02T05:00:00.000Z"); // 12:00 WIB
    expect(formatNotificationTimestamp("2026-12-02T01:30:00.000Z", "Asia/Jakarta", now)).toBe(
      "Hari ini · 08.30 WIB",
    );
  });

  it("memformat waktu kemarin dan tanggal lampau", () => {
    const now = new Date("2026-12-02T05:00:00.000Z");
    expect(formatNotificationTimestamp("2026-12-01T10:00:00.000Z", "Asia/Jakarta", now)).toBe(
      "Kemarin · 17.00 WIB",
    );
    expect(formatNotificationTimestamp("2026-11-28T02:00:00.000Z", "Asia/Makassar", now)).toBe(
      "28 Nov 2026 · 10.00 WITA",
    );
  });
});
