import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const rpcMock = vi.fn();
const fromMock = vi.fn();
const removeMock = vi.fn();
const getUserByIdMock = vi.fn();
const envMock = vi.fn();
const sendEmailMock = vi.fn();
const emailSenderMock = vi.fn();
const reportEmailFailureMock = vi.fn();

vi.mock("@/lib/env", () => ({
  serverEnv: () => envMock(),
}));

vi.mock("@/lib/email", () => ({
  getEmailSender: () => emailSenderMock(),
}));

vi.mock("@/lib/email/reporting", () => ({
  reportEmailSendFailure: (...args: unknown[]) => reportEmailFailureMock(...args),
}));

vi.mock("@/lib/supabase/service", () => ({
  createServiceClient: () => ({
    auth: {
      admin: {
        getUserById: getUserByIdMock,
      },
    },
    rpc: rpcMock,
    from: fromMock,
    storage: {
      from: () => ({
        remove: removeMock,
      }),
    },
  }),
}));

import { GET } from "./route";

/** Rantai query Supabase yang bisa dipanggil dengan urutan apa pun lalu di-await. */
function chain(data: unknown[]) {
  const result = Promise.resolve({ data, error: null });
  const node: Record<string, unknown> = {
    then: result.then.bind(result),
    catch: result.catch.bind(result),
  };
  for (const method of ["select", "eq", "in", "lte", "order", "limit"]) {
    node[method] = () => node;
  }
  return node;
}

type Tables = {
  payments?: unknown[];
  checklist_items?: unknown[];
  owners?: { wedding_id: string; user_id: string }[];
  assignees?: { id: string; user_id: string; wedding_id: string }[];
};

function mockTables(tables: Tables) {
  fromMock.mockImplementation((table: string) => {
    if (table === "payments") return chain(tables.payments ?? []);
    if (table === "checklist_items") return chain(tables.checklist_items ?? []);
    if (table === "wedding_members") {
      return {
        select: (cols: string) =>
          cols.startsWith("id,") ? chain(tables.assignees ?? []) : chain(tables.owners ?? []),
      };
    }
    return chain([]);
  });
}

const request = () =>
  new Request("http://localhost/api/cron/reminders", {
    headers: { authorization: "Bearer cron-secret-2026" },
  });

const wedding = (extra: Record<string, unknown> = {}) => ({
  display_name: "Rina & Dimas",
  status: "active",
  ...extra,
});

describe("GET /api/cron/reminders", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    envMock.mockReturnValue({
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "pub",
      SUPABASE_SECRET_KEY: "sec",
      CRON_SECRET: "cron-secret-2026",
    });
    emailSenderMock.mockReturnValue({ send: sendEmailMock });
    sendEmailMock.mockResolvedValue({ ok: true });
    getUserByIdMock.mockImplementation((id: string) =>
      Promise.resolve({
        data: { user: { id, email: id === "u-2" ? "dimas@example.com" : "rina@example.com" } },
        error: null,
      }),
    );
  });

  it("mengembalikan 503 bila CRON_SECRET belum diset", async () => {
    envMock.mockReturnValue({
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "pub",
      SUPABASE_SECRET_KEY: "sec",
      CRON_SECRET: undefined,
    });
    const res = await GET(new Request("http://localhost/api/cron/reminders"));
    expect(res.status).toBe(503);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("mengembalikan 401 bila Authorization Bearer salah", async () => {
    const res = await GET(
      new Request("http://localhost/api/cron/reminders", {
        headers: { authorization: "Bearer salah" },
      }),
    );
    expect(res.status).toBe(401);
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("idempoten: satu ringkasan per orang, email sekali lalu melewati duplikat", async () => {
    mockTables({
      payments: [
        {
          id: "pay-1",
          wedding_id: "w-1",
          label: "DP Katering",
          amount: 15_000_000,
          due_date: "2026-12-03",
          weddings: wedding(),
        },
      ],
      checklist_items: [
        {
          id: "chk-1",
          wedding_id: "w-1",
          title: "Konfirmasi dekorasi",
          due_date: "2026-12-03",
          weddings: wedding(),
        },
      ],
      owners: [{ wedding_id: "w-1", user_id: "u-1" }],
    });

    // Run 1: satu ringkasan baru (enqueue, mark), lalu prune, orphan, audit.
    rpcMock
      .mockResolvedValueOnce({ data: [{ id: "n-1", inserted: true }], error: null })
      .mockResolvedValueOnce({ data: null, error: null })
      .mockResolvedValueOnce({ data: 5, error: null })
      .mockResolvedValueOnce({ data: [], error: null })
      .mockResolvedValueOnce({ data: "audit-1", error: null });

    const res1 = await GET(request());
    expect(res1.status).toBe(200);
    const body1 = (await res1.json()) as Record<string, unknown>;
    expect(body1.enqueued).toBe(1);
    expect(body1.sent).toBe(1);
    expect(body1.skippedDuplicates).toBe(0);
    expect(sendEmailMock).toHaveBeenCalledTimes(1);
    const sent = sendEmailMock.mock.calls[0]![0] as { text: string };
    expect(sent.text).toContain("DP Katering");
    expect(sent.text).toContain("Konfirmasi dekorasi");
    expect(getUserByIdMock).toHaveBeenCalledWith("u-1");
    expect(rpcMock).toHaveBeenCalledWith(
      "rpc_enqueue_notification",
      expect.objectContaining({ p_dedupe_key: expect.stringMatching(/^reminder_digest:w-1:u-1:/) }),
    );

    // Run 2 di hari yang sama: dedupe_key sudah ada, nol email tambahan.
    sendEmailMock.mockClear();
    rpcMock
      .mockResolvedValueOnce({ data: [{ id: "n-1", inserted: false }], error: null })
      .mockResolvedValueOnce({ data: 0, error: null })
      .mockResolvedValueOnce({ data: [], error: null })
      .mockResolvedValueOnce({ data: "audit-2", error: null });

    const res2 = await GET(request());
    const body2 = (await res2.json()) as Record<string, unknown>;
    expect(body2.enqueued).toBe(0);
    expect(body2.skippedDuplicates).toBe(1);
    expect(sendEmailMock).not.toHaveBeenCalled();
  });

  it("dua pemilik dengan banyak tugas menerima dua email, bukan satu per tugas", async () => {
    mockTables({
      payments: [
        {
          id: "pay-2",
          wedding_id: "w-2",
          label: "Pelunasan Venue",
          amount: 30_000_000,
          due_date: "2026-12-05",
          weddings: wedding(),
        },
      ],
      checklist_items: ["a", "b", "c"].map((id) => ({
        id: `chk-${id}`,
        wedding_id: "w-2",
        title: `Tugas ${id}`,
        due_date: "2026-12-04",
        assignee_member_id: null,
        weddings: wedding(),
      })),
      owners: [
        { wedding_id: "w-2", user_id: "u-1" },
        { wedding_id: "w-2", user_id: "u-2" },
      ],
    });
    rpcMock
      .mockResolvedValueOnce({ data: [{ id: "n-a", inserted: true }], error: null })
      .mockResolvedValueOnce({ data: null, error: null })
      .mockResolvedValueOnce({ data: [{ id: "n-b", inserted: true }], error: null })
      .mockResolvedValueOnce({ data: null, error: null })
      .mockResolvedValueOnce({ data: 0, error: null })
      .mockResolvedValueOnce({ data: [], error: null })
      .mockResolvedValueOnce({ data: "audit-3", error: null });

    const res = await GET(request());
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.enqueued).toBe(2);
    expect(body.sent).toBe(2);
    expect(sendEmailMock).toHaveBeenCalledTimes(2);
    expect(sendEmailMock).toHaveBeenCalledWith(expect.objectContaining({ to: "rina@example.com" }));
    expect(sendEmailMock).toHaveBeenCalledWith(
      expect.objectContaining({ to: "dimas@example.com" }),
    );
    const text = (sendEmailMock.mock.calls[0]![0] as { text: string }).text;
    for (const label of ["Tugas a", "Tugas b", "Tugas c", "Pelunasan Venue"]) {
      expect(text).toContain(label);
    }
  });

  it("melewati tugas yang tenggatnya terjepit ke hari wedding dibuat", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-01T03:00:00.000Z")); // 1 Des 2026 10.00 WIB
    try {
      mockTables({
        checklist_items: [
          {
            id: "chk-clamped",
            wedding_id: "w-1",
            title: "Tenggat terjepit",
            due_date: "2026-12-01",
            assignee_member_id: null,
            weddings: wedding({ timezone: "Asia/Jakarta", created_at: "2026-12-01T01:00:00Z" }),
          },
        ],
        owners: [{ wedding_id: "w-1", user_id: "u-1" }],
      });
      rpcMock
        .mockResolvedValueOnce({ data: 0, error: null })
        .mockResolvedValueOnce({ data: [], error: null })
        .mockResolvedValueOnce({ data: "audit-5", error: null });

      const res = await GET(request());
      const body = (await res.json()) as Record<string, unknown>;
      expect(body.enqueued).toBe(0);
      expect(sendEmailMock).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("menyaring tenggat per zona waktu wedding dan mengirim tugas ke kolaborator assignee", async () => {
    vi.useFakeTimers();
    // 2026-12-01T16:30:00Z = 1 Des 23.30 WIB (H+3=04 Des) / 2 Des 01.30 WIT (H+3=05 Des)
    vi.setSystemTime(new Date("2026-12-01T16:30:00.000Z"));
    getUserByIdMock.mockImplementation((id: string) =>
      Promise.resolve({
        data: {
          user: { id, email: id === "u-collab" ? "wo@example.com" : "rina@example.com" },
        },
        error: null,
      }),
    );

    try {
      mockTables({
        checklist_items: [
          {
            id: "chk-wib-skip",
            wedding_id: "w-1",
            title: "Terlalu jauh di WIB",
            due_date: "2026-12-05",
            assignee_member_id: null,
            weddings: wedding({ timezone: "Asia/Jakarta" }),
          },
          {
            id: "chk-wit-send",
            wedding_id: "w-1",
            title: "Cek gladi resik",
            due_date: "2026-12-05",
            assignee_member_id: "m-collab",
            weddings: wedding({ timezone: "Asia/Jayapura" }),
          },
        ],
        owners: [{ wedding_id: "w-1", user_id: "u-1" }],
        assignees: [{ id: "m-collab", user_id: "u-collab", wedding_id: "w-1" }],
      });
      rpcMock
        .mockResolvedValueOnce({ data: [{ id: "n-1", inserted: true }], error: null })
        .mockResolvedValueOnce({ data: null, error: null })
        .mockResolvedValueOnce({ data: [{ id: "n-2", inserted: true }], error: null })
        .mockResolvedValueOnce({ data: null, error: null })
        .mockResolvedValueOnce({ data: 0, error: null })
        .mockResolvedValueOnce({ data: [], error: null })
        .mockResolvedValueOnce({ data: "audit-4", error: null });

      const res = await GET(request());
      const body = (await res.json()) as Record<string, unknown>;
      expect(body.enqueued).toBe(2);
      expect(sendEmailMock).toHaveBeenCalledTimes(2);
      expect(sendEmailMock).toHaveBeenCalledWith(
        expect.objectContaining({ to: "rina@example.com" }),
      );
      expect(sendEmailMock).toHaveBeenCalledWith(expect.objectContaining({ to: "wo@example.com" }));
      for (const call of sendEmailMock.mock.calls) {
        expect((call[0] as { text: string }).text).not.toContain("Terlalu jauh di WIB");
        expect((call[0] as { text: string }).text).toContain("Cek gladi resik");
      }
    } finally {
      vi.useRealTimers();
    }
  });
});
