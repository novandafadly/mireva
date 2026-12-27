import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  ops: [] as { table: string; calls: { name: string; args: unknown[] }[] }[],
  handler: null as null | ((table: string, calls: { name: string; args: unknown[] }[]) => unknown),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/features/auth/session", () => ({
  requireUser: vi.fn().mockResolvedValue({ id: "user-1" }),
}));
vi.mock("@/features/weddings/queries", () => ({
  getWeddingContext: vi.fn().mockResolvedValue({ role: "owner", permissions: {} }),
}));
vi.mock("@/features/attachments/storage", () => ({ removeObjects: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: (table: string) => {
      const op = { table, calls: [] as { name: string; args: unknown[] }[] };
      state.ops.push(op);
      const chain: Record<string, unknown> = {};
      for (const name of [
        "select",
        "eq",
        "neq",
        "in",
        "limit",
        "update",
        "insert",
        "delete",
        "maybeSingle",
      ]) {
        chain[name] = (...args: unknown[]) => {
          op.calls.push({ name, args });
          return chain;
        };
      }
      chain.then = (resolve: (value: unknown) => unknown) =>
        resolve(state.handler ? state.handler(table, op.calls) : { data: [], error: null });
      return chain;
    },
  }),
}));

import { selectOfferAndLinkBudget } from "./actions";

const W = "11111111-1111-4111-8111-111111111111";
const V = "22222222-2222-4222-8222-222222222222";
const OFFER = "33333333-3333-4333-8333-333333333333";
const ITEM = "44444444-4444-4444-8444-444444444444";

function form(entries: Record<string, string>) {
  const data = new FormData();
  data.set("offerId", OFFER);
  for (const [k, v] of Object.entries(entries)) data.set(k, v);
  return data;
}

type Scenario = {
  payments?: {
    id: string;
    kind: string;
    amount: number;
    due_date: string | null;
    status: string;
  }[];
  linked?: { id: string; name: string }[];
  failOn?: string;
};

function scenario(s: Scenario) {
  state.handler = (table, calls) => {
    const has = (n: string) => calls.some((c) => c.name === n);
    const fail = { data: null, error: { code: "XX000", message: "boom" } };
    if (table === "vendors")
      return { data: { id: V, name: "Katering", category_id: "c" }, error: null };
    if (table === "vendor_offers") {
      if (has("update")) return { data: [{ id: OFFER }], error: null };
      return { data: { id: OFFER, package_name: "Premium", price: 1000 }, error: null };
    }
    if (table === "payments") {
      if (has("update")) return s.failOn === "cancel" ? fail : { data: [{ id: "x" }], error: null };
      if (has("insert")) return s.failOn === "insert" ? fail : { data: null, error: null };
      return s.failOn === "payments" ? fail : { data: s.payments ?? [], error: null };
    }
    if (table === "budget_items") {
      if (has("insert")) return { data: [{ id: ITEM }], error: null };
      if (has("update")) return { data: [{ id: ITEM }], error: null };
      if (has("maybeSingle")) return { data: { id: ITEM, pricing_mode: "fixed" }, error: null };
      return s.failOn === "linked" ? fail : { data: s.linked ?? [], error: null };
    }
    return { data: [], error: null };
  };
}

const writes = () =>
  state.ops.filter((op) => op.calls.some((c) => ["update", "insert", "delete"].includes(c.name)));

describe("selectOfferAndLinkBudget: ganti paket", () => {
  beforeEach(() => {
    state.ops.length = 0;
    state.handler = null;
  });

  const newPlan = {
    budgetItemId: ITEM,
    dpAmount: "200",
    dpDueDate: "2027-01-01",
    pelunasanAmount: "800",
    pelunasanDueDate: "2027-03-01",
  };

  it("meminta konfirmasi dengan jumlah dan total, tanpa mengubah apa pun", async () => {
    scenario({
      payments: [
        { id: "paid-dp", kind: "dp", amount: 100, due_date: "2027-01-01", status: "paid" },
        { id: "old", kind: "pelunasan", amount: 400, due_date: "2027-03-01", status: "scheduled" },
      ],
    });
    const result = await selectOfferAndLinkBudget(W, V, {}, form(newPlan));
    expect(result).toEqual({
      needsConfirm: { replaceCount: 1, replaceTotal: 400, token: expect.any(String) },
    });
    expect(writes()).toEqual([]);
  });

  it("konfirmasi tanpa token yang cocok tidak menyimpan apa pun dan meminta konfirmasi ulang", async () => {
    scenario({
      payments: [
        { id: "old", kind: "pelunasan", amount: 400, due_date: null, status: "scheduled" },
      ],
    });
    const noToken = await selectOfferAndLinkBudget(W, V, {}, form({ ...newPlan, confirm: "yes" }));
    expect(noToken.needsConfirm).toBeDefined();
    expect(writes()).toEqual([]);

    const first = await selectOfferAndLinkBudget(W, V, {}, form(newPlan));
    // Isian berubah setelah konfirmasi diminta: token lama tidak berlaku.
    const changed = await selectOfferAndLinkBudget(
      W,
      V,
      {},
      form({
        ...newPlan,
        dpAmount: "999",
        confirm: "yes",
        confirmToken: first.needsConfirm!.token,
      }),
    );
    expect(changed.needsConfirm).toBeDefined();
    expect(changed.needsConfirm!.token).not.toBe(first.needsConfirm!.token);
    expect(writes()).toEqual([]);
  });

  it("setelah konfirmasi hanya jadwal scheduled yang dibatalkan, tidak dihapus", async () => {
    scenario({
      payments: [
        { id: "paid-dp", kind: "dp", amount: 100, due_date: "2027-01-01", status: "paid" },
        { id: "old", kind: "pelunasan", amount: 400, due_date: "2027-03-01", status: "scheduled" },
      ],
    });
    const first = await selectOfferAndLinkBudget(W, V, {}, form(newPlan));
    const token = first.needsConfirm?.token ?? "";
    expect(token).not.toBe("");
    const result = await selectOfferAndLinkBudget(
      W,
      V,
      {},
      form({ ...newPlan, confirm: "yes", confirmToken: token }),
    );
    expect(result).toEqual({ saved: true });
    const paymentWrites = writes().filter((op) => op.table === "payments");
    const cancel = paymentWrites.find((op) => op.calls.some((c) => c.name === "update"));
    expect(cancel?.calls.find((c) => c.name === "update")?.args[0]).toEqual({
      status: "cancelled",
    });
    expect(cancel?.calls.find((c) => c.name === "in")?.args[1]).toEqual(["old"]);
    expect(state.ops.some((op) => op.calls.some((c) => c.name === "delete"))).toBe(false);
    const insert = paymentWrites.find((op) => op.calls.some((c) => c.name === "insert"));
    expect(insert?.calls.find((c) => c.name === "insert")?.args[0]).toHaveLength(2);
  });

  it("pilih ulang paket yang sama tidak meminta konfirmasi dan tidak menambah baris", async () => {
    scenario({
      payments: [
        { id: "a", kind: "dp", amount: 200, due_date: "2027-01-01", status: "paid" },
        { id: "b", kind: "pelunasan", amount: 800, due_date: "2027-03-01", status: "scheduled" },
      ],
    });
    const result = await selectOfferAndLinkBudget(W, V, {}, form(newPlan));
    expect(result).toEqual({ saved: true });
    expect(writes().some((op) => op.table === "payments")).toBe(false);
  });

  it("item baru saat vendor sudah punya item lain: minta konfirmasi dan tawarkan item itu", async () => {
    scenario({ linked: [{ id: "old-item", name: "Katering lama" }] });
    const result = await selectOfferAndLinkBudget(
      W,
      V,
      {},
      form({ budgetItemId: "__new__", newItemName: "Katering baru" }),
    );
    expect(result).toEqual({
      needsConfirm: {
        replaceCount: 0,
        replaceTotal: 0,
        existingItem: { id: "old-item", name: "Katering lama" },
        token: expect.any(String),
      },
    });
    expect(writes()).toEqual([]);
  });

  it("item baru dengan nama yang sama memakai item yang ada tanpa konfirmasi", async () => {
    scenario({ linked: [{ id: "old-item", name: "Katering" }] });
    const result = await selectOfferAndLinkBudget(
      W,
      V,
      {},
      form({ budgetItemId: "__new__", newItemName: "Katering" }),
    );
    expect(result).toEqual({ saved: true });
    expect(
      writes().some(
        (op) => op.table === "budget_items" && op.calls.some((c) => c.name === "insert"),
      ),
    ).toBe(false);
  });

  it("gagal membaca jadwal lama menghentikan proses tanpa menulis apa pun", async () => {
    scenario({ failOn: "payments" });
    const result = await selectOfferAndLinkBudget(W, V, {}, form(newPlan));
    expect(result.error).toBeDefined();
    expect(result.saved).toBeUndefined();
    expect(writes()).toEqual([]);
  });

  it("gagal membaca item terhubung menghentikan proses tanpa menulis apa pun", async () => {
    scenario({ failOn: "linked" });
    const result = await selectOfferAndLinkBudget(
      W,
      V,
      {},
      form({ budgetItemId: "__new__", newItemName: "Katering" }),
    );
    expect(result.error).toBeDefined();
    expect(writes()).toEqual([]);
  });

  it("galat saat membatalkan jadwal lama menghentikan sebelum menambah jadwal baru", async () => {
    scenario({
      payments: [{ id: "old", kind: "termin", amount: 5, due_date: null, status: "scheduled" }],
      failOn: "cancel",
    });
    const first = await selectOfferAndLinkBudget(W, V, {}, form(newPlan));
    const result = await selectOfferAndLinkBudget(
      W,
      V,
      {},
      form({ ...newPlan, confirm: "yes", confirmToken: first.needsConfirm?.token ?? "" }),
    );
    expect(result.error).toBeDefined();
    expect(
      writes().some((op) => op.table === "payments" && op.calls.some((c) => c.name === "insert")),
    ).toBe(false);
  });
});
