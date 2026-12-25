import { describe, expect, it } from "vitest";
import {
  buildReminderDigests,
  isCreationDayTask,
  sendWithRetry,
  type ReminderItem,
} from "./digest";

const WEDDING = "w1";
const base = {
  weddingId: WEDDING,
  weddingName: "Rina & Dimas",
  timezone: "Asia/Jakarta" as const,
  createdAt: "2026-01-01T00:00:00Z",
};

const task = (
  id: string,
  dueDate: string,
  assigneeMemberId: string | null = null,
): ReminderItem => ({
  ...base,
  kind: "checklist_due",
  label: `Tugas ${id}`,
  dueDate,
  assigneeMemberId,
});
const payment = (id: string, dueDate: string): ReminderItem => ({
  ...base,
  kind: "payment_due",
  label: `Pembayaran ${id}`,
  amountLabel: "Rp 1.000.000",
  dueDate,
  assigneeMemberId: null,
});

const now = new Date("2027-03-10T03:00:00Z"); // 10 Maret 2027 10.00 WIB

describe("buildReminderDigests", () => {
  it("dua pemilik menghasilkan dua ringkasan, bukan satu email per tugas", () => {
    const digests = buildReminderDigests({
      items: [task("a", "2027-03-11"), task("b", "2027-03-12"), payment("c", "2027-03-13")],
      ownersByWedding: new Map([[WEDDING, ["u1", "u2"]]]),
      userByMemberId: new Map(),
      now,
    });
    expect(digests).toHaveLength(2);
    expect(digests.map((d) => d.userId).sort()).toEqual(["u1", "u2"]);
    for (const digest of digests) {
      expect(digest.itemCount).toBe(3);
      expect(digest.body).toContain("Tugas a");
      expect(digest.body).toContain("Pembayaran c");
    }
  });

  it("dedupe key per orang per pernikahan per hari", () => {
    const [digest] = buildReminderDigests({
      items: [task("a", "2027-03-11")],
      ownersByWedding: new Map([[WEDDING, ["u1"]]]),
      userByMemberId: new Map(),
      now,
    });
    expect(digest!.dedupeKey).toBe(`reminder_digest:${WEDDING}:u1:2027-03-10`);
  });

  it("assignee non-owner hanya menerima tugas miliknya", () => {
    const digests = buildReminderDigests({
      items: [task("a", "2027-03-11", "m9"), task("b", "2027-03-11"), payment("c", "2027-03-12")],
      ownersByWedding: new Map([[WEDDING, ["u1"]]]),
      userByMemberId: new Map([[`${WEDDING}:m9`, "u9"]]),
      now,
    });
    const assignee = digests.find((d) => d.userId === "u9")!;
    expect(assignee.itemCount).toBe(1);
    expect(assignee.body).toContain("Tugas a");
    expect(assignee.body).not.toContain("Tugas b");
    expect(assignee.body).not.toContain("Pembayaran c");
    const owner = digests.find((d) => d.userId === "u1")!;
    expect(owner.itemCount).toBe(3);
  });

  it("memotong daftar panjang dan tetap di bawah batas 2000 karakter", () => {
    const items = Array.from({ length: 80 }, (_, i) =>
      task(String(i).padStart(2, "0"), "2027-03-11"),
    );
    const [digest] = buildReminderDigests({
      items,
      ownersByWedding: new Map([[WEDDING, ["u1"]]]),
      userByMemberId: new Map(),
      now,
    });
    expect(digest!.itemCount).toBe(80);
    expect(digest!.body.length).toBeLessThanOrEqual(2000);
    expect(digest!.body).toMatch(/dan \d+ lainnya/);
  });

  it("tanpa tugas tidak menghasilkan ringkasan", () => {
    expect(
      buildReminderDigests({
        items: [],
        ownersByWedding: new Map([[WEDDING, ["u1"]]]),
        userByMemberId: new Map(),
        now,
      }),
    ).toEqual([]);
  });

  it("tidak memakai tanda pisah em dash", () => {
    const [digest] = buildReminderDigests({
      items: [task("a", "2027-03-01")],
      ownersByWedding: new Map([[WEDDING, ["u1"]]]),
      userByMemberId: new Map(),
      now,
    });
    expect(digest!.title + digest!.body).not.toContain("\u2014");
    expect(digest!.body).toContain("terlambat");
  });
});

describe("isCreationDayTask", () => {
  it("tugas yang tenggatnya jatuh di hari pernikahan dibuat dilewati (tenggat terjepit)", () => {
    expect(
      isCreationDayTask(
        { dueDate: "2027-03-10", createdAt: "2027-03-10T01:00:00Z" },
        "Asia/Jakarta",
      ),
    ).toBe(true);
  });
  it("memakai tanggal di zona wedding, bukan UTC", () => {
    // 2027-03-09T20:00Z = 10 Maret 03.00 WIB
    expect(
      isCreationDayTask(
        { dueDate: "2027-03-10", createdAt: "2027-03-09T20:00:00Z" },
        "Asia/Jakarta",
      ),
    ).toBe(true);
    expect(
      isCreationDayTask(
        { dueDate: "2027-03-09", createdAt: "2027-03-09T20:00:00Z" },
        "Asia/Jakarta",
      ),
    ).toBe(false);
  });
  it("tugas di hari lain tidak dilewati", () => {
    expect(
      isCreationDayTask(
        { dueDate: "2027-03-12", createdAt: "2027-03-10T01:00:00Z" },
        "Asia/Jakarta",
      ),
    ).toBe(false);
  });
});

describe("sendWithRetry", () => {
  it("berhenti begitu berhasil", async () => {
    let calls = 0;
    const result = await sendWithRetry(
      async () => {
        calls += 1;
      },
      { sleep: async () => {} },
    );
    expect(result).toEqual({ ok: true, attempts: 1 });
    expect(calls).toBe(1);
  });

  it("mengulang maksimal tiga kali lalu melaporkan galat terakhir", async () => {
    let calls = 0;
    const result = await sendWithRetry(
      async () => {
        calls += 1;
        throw new Error(`gagal ${calls}`);
      },
      { sleep: async () => {} },
    );
    expect(calls).toBe(3);
    expect(result.ok).toBe(false);
    expect(result.ok === false && (result.error as Error).message).toBe("gagal 3");
  });

  it("berhasil pada percobaan kedua", async () => {
    let calls = 0;
    const result = await sendWithRetry(
      async () => {
        calls += 1;
        if (calls === 1) throw new Error("sesaat");
      },
      { sleep: async () => {} },
    );
    expect(result).toEqual({ ok: true, attempts: 2 });
  });
});
