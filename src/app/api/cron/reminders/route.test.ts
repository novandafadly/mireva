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

  it("idempoten: mengirim email sekali untuk dedupe_key baru dan melewati duplikat", async () => {
    fromMock.mockImplementation((table: string) => {
      if (table === "payments") {
        return {
          select: () => ({
            eq: () => ({
              lte: () => ({
                limit: () =>
                  Promise.resolve({
                    data: [
                      {
                        id: "pay-1",
                        wedding_id: "w-1",
                        label: "DP Katering",
                        amount: 15_000_000,
                        due_date: "2026-12-03",
                        weddings: { display_name: "Rina & Dimas", status: "active" },
                      },
                    ],
                    error: null,
                  }),
              }),
            }),
          }),
        };
      }
      if (table === "checklist_items") {
        return {
          select: () => ({
            in: (col: string, vals: string[]) => {
              expect(col).toBe("status");
              expect(vals).toEqual(["todo", "in_progress"]);
              return {
                lte: () => ({
                  limit: () =>
                    Promise.resolve({
                      data: [
                        {
                          id: "chk-1",
                          wedding_id: "w-1",
                          title: "Konfirmasi dekorasi",
                          due_date: "2026-12-03",
                          weddings: { display_name: "Rina & Dimas", status: "active" },
                        },
                      ],
                      error: null,
                    }),
                }),
              };
            },
          }),
        };
      }
      if (table === "wedding_members") {
        return {
          select: () => ({
            in: () => ({
              eq: () =>
                Promise.resolve({
                  data: [{ wedding_id: "w-1", user_id: "u-1" }],
                  error: null,
                }),
            }),
          }),
        };
      }
      return { select: () => Promise.resolve({ data: [], error: null }) };
    });

    // Run 1: kedua dedupe_key baru (inserted: true)
    rpcMock
      .mockResolvedValueOnce({ data: [{ id: "n-1", inserted: true }], error: null })
      .mockResolvedValueOnce({ data: null, error: null })
      .mockResolvedValueOnce({ data: [{ id: "n-2", inserted: true }], error: null })
      .mockResolvedValueOnce({ data: null, error: null })
      .mockResolvedValueOnce({ data: 5, error: null })
      .mockResolvedValueOnce({ data: [], error: null })
      .mockResolvedValueOnce({ data: "audit-1", error: null });

    const req = () =>
      new Request("http://localhost/api/cron/reminders", {
        headers: { authorization: "Bearer cron-secret-2026" },
      });

    const res1 = await GET(req());
    expect(res1.status).toBe(200);
    const body1 = (await res1.json()) as Record<string, unknown>;
    expect(body1.enqueued).toBe(2);
    expect(body1.sent).toBe(2);
    expect(body1.skippedDuplicates).toBe(0);
    expect(sendEmailMock).toHaveBeenCalledTimes(2);
    expect(getUserByIdMock).toHaveBeenCalledWith("u-1");
    expect(rpcMock).toHaveBeenCalledWith(
      "rpc_enqueue_notification",
      expect.objectContaining({ p_dedupe_key: "payment_due:pay-1:2026-12-03:u-1" }),
    );

    // Run 2: kedua dedupe_key sudah ada (inserted: false) -> nol email tambahan!
    sendEmailMock.mockClear();
    rpcMock
      .mockResolvedValueOnce({ data: [{ id: "n-1", inserted: false }], error: null })
      .mockResolvedValueOnce({ data: [{ id: "n-2", inserted: false }], error: null })
      .mockResolvedValueOnce({ data: 0, error: null })
      .mockResolvedValueOnce({ data: [], error: null })
      .mockResolvedValueOnce({ data: "audit-2", error: null });

    const res2 = await GET(req());
    expect(res2.status).toBe(200);
    const body2 = (await res2.json()) as Record<string, unknown>;
    expect(body2.enqueued).toBe(0);
    expect(body2.sent).toBe(0);
    expect(body2.skippedDuplicates).toBe(2);
    expect(sendEmailMock).not.toHaveBeenCalled();
  });

  it("mengirim pengingat ke kedua co-owner dan mendeduplikasi per pemilik", async () => {
    fromMock.mockImplementation((table: string) => {
      if (table === "payments") {
        return {
          select: () => ({
            eq: () => ({
              lte: () => ({
                limit: () =>
                  Promise.resolve({
                    data: [
                      {
                        id: "pay-2",
                        wedding_id: "w-2",
                        label: "Pelunasan Venue",
                        amount: 30_000_000,
                        due_date: "2026-12-05",
                        weddings: { display_name: "Rina & Dimas", status: "active" },
                      },
                    ],
                    error: null,
                  }),
              }),
            }),
          }),
        };
      }
      if (table === "checklist_items") {
        return {
          select: () => ({
            in: () => ({
              lte: () => ({
                limit: () => Promise.resolve({ data: [], error: null }),
              }),
            }),
          }),
        };
      }
      if (table === "wedding_members") {
        return {
          select: () => ({
            in: () => ({
              eq: () =>
                Promise.resolve({
                  data: [
                    { wedding_id: "w-2", user_id: "u-1" },
                    { wedding_id: "w-2", user_id: "u-2" },
                  ],
                  error: null,
                }),
            }),
          }),
        };
      }
      return { select: () => Promise.resolve({ data: [], error: null }) };
    });

    rpcMock
      .mockResolvedValueOnce({ data: [{ id: "n-a", inserted: true }], error: null })
      .mockResolvedValueOnce({ data: null, error: null })
      .mockResolvedValueOnce({ data: [{ id: "n-b", inserted: true }], error: null })
      .mockResolvedValueOnce({ data: null, error: null })
      .mockResolvedValueOnce({ data: 0, error: null })
      .mockResolvedValueOnce({ data: [], error: null })
      .mockResolvedValueOnce({ data: "audit-3", error: null });

    const req = () =>
      new Request("http://localhost/api/cron/reminders", {
        headers: { authorization: "Bearer cron-secret-2026" },
      });
    const res = await GET(req());
    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.enqueued).toBe(2);
    expect(body.sent).toBe(2);
    expect(sendEmailMock).toHaveBeenCalledWith(expect.objectContaining({ to: "rina@example.com" }));
    expect(sendEmailMock).toHaveBeenCalledWith(
      expect.objectContaining({ to: "dimas@example.com" }),
    );
  });

  it("menyaring tenggat per zona waktu wedding dan mengirim tugas ke kolaborator assignee", async () => {
    vi.useFakeTimers();
    // 2026-12-01T16:30:00Z = 2026-12-01 23:30 WIB (H+3=2026-12-04) / 2026-12-02 01:30 WIT (H+3=2026-12-05)
    vi.setSystemTime(new Date("2026-12-01T16:30:00.000Z"));
    getUserByIdMock.mockImplementation((id: string) =>
      Promise.resolve({
        data: {
          user: {
            id,
            email: id === "u-collab" ? "wo@example.com" : "rina@example.com",
          },
        },
        error: null,
      }),
    );

    try {
      fromMock.mockImplementation((table: string) => {
        if (table === "payments") {
          return {
            select: () => ({
              eq: () => ({
                lte: () => ({
                  limit: () => Promise.resolve({ data: [], error: null }),
                }),
              }),
            }),
          };
        }
        if (table === "checklist_items") {
          return {
            select: () => ({
              in: () => ({
                lte: () => ({
                  limit: () =>
                    Promise.resolve({
                      data: [
                        {
                          id: "chk-wib-skip",
                          wedding_id: "w-1",
                          title: "Terlalu jauh di WIB",
                          due_date: "2026-12-05",
                          assignee_member_id: null,
                          weddings: {
                            display_name: "Rina & Dimas",
                            status: "active",
                            timezone: "Asia/Jakarta",
                          },
                        },
                        {
                          id: "chk-wit-send",
                          wedding_id: "w-1",
                          title: "Cek gladi resik",
                          due_date: "2026-12-05",
                          assignee_member_id: "m-collab",
                          weddings: {
                            display_name: "Rina & Dimas",
                            status: "active",
                            timezone: "Asia/Jayapura",
                          },
                        },
                      ],
                      error: null,
                    }),
                }),
              }),
            }),
          };
        }
        if (table === "wedding_members") {
          return {
            select: (cols: string) => ({
              in: () =>
                cols.startsWith("id,")
                  ? Promise.resolve({
                      data: [{ id: "m-collab", user_id: "u-collab", wedding_id: "w-1" }],
                      error: null,
                    })
                  : {
                      eq: () =>
                        Promise.resolve({
                          data: [{ wedding_id: "w-1", user_id: "u-1" }],
                          error: null,
                        }),
                    },
            }),
          };
        }
        return { select: () => Promise.resolve({ data: [], error: null }) };
      });

      rpcMock
        .mockResolvedValueOnce({ data: [{ id: "n-1", inserted: true }], error: null })
        .mockResolvedValueOnce({ data: null, error: null })
        .mockResolvedValueOnce({ data: [{ id: "n-2", inserted: true }], error: null })
        .mockResolvedValueOnce({ data: null, error: null })
        .mockResolvedValueOnce({ data: 0, error: null })
        .mockResolvedValueOnce({ data: [], error: null })
        .mockResolvedValueOnce({ data: "audit-4", error: null });

      const res = await GET(
        new Request("http://localhost/api/cron/reminders", {
          headers: { authorization: "Bearer cron-secret-2026" },
        }),
      );
      expect(res.status).toBe(200);
      const body = (await res.json()) as Record<string, unknown>;
      expect(body.enqueued).toBe(2);
      expect(sendEmailMock).toHaveBeenCalledTimes(2);
      expect(sendEmailMock).toHaveBeenCalledWith(
        expect.objectContaining({ to: "rina@example.com" }),
      );
      expect(sendEmailMock).toHaveBeenCalledWith(expect.objectContaining({ to: "wo@example.com" }));
      expect(rpcMock).not.toHaveBeenCalledWith(
        "rpc_enqueue_notification",
        expect.objectContaining({ p_dedupe_key: expect.stringContaining("chk-wib-skip") }),
      );
    } finally {
      vi.useRealTimers();
    }
  });
});
