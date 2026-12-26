// @vitest-environment jsdom
import { createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import messages from "../../../messages/id.json";

/**
 * Menjalankan LinkOfferToBudgetForm di DOM dari isian sampai tersimpan, dengan action server yang
 * asli dan basis data palsu. Menjaga bug "isian dikosongkan React setelah kiriman pertama,
 * lalu konfirmasi mengirim paket lama dan jadwal kosong".
 */

const W = "11111111-1111-4111-8111-111111111111";
const V = "22222222-2222-4222-8222-222222222222";
const OFFER_OLD = "33333333-3333-4333-8333-333333333331";
const OFFER_NEW = "33333333-3333-4333-8333-333333333332";
const ITEM = "44444444-4444-4444-8444-444444444444";

type Op = { table: string; calls: { name: string; args: unknown[] }[] };
const db = vi.hoisted(() => ({
  ops: [] as Op[],
  payments: [] as {
    id: string;
    kind: string;
    amount: number;
    due_date: string | null;
    status: string;
  }[],
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/features/auth/session", () => ({
  requireUser: vi.fn().mockResolvedValue({ id: "user-1" }),
}));
vi.mock("@/features/weddings/queries", () => ({
  getWeddingContext: vi
    .fn()
    .mockResolvedValue({ role: "owner", status: "active", permissions: {} }),
}));
vi.mock("@/features/attachments/storage", () => ({ removeObjects: vi.fn() }));
vi.mock("next-intl", () => ({
  useTranslations: (namespace: string) => (key: string, values?: Record<string, unknown>) => {
    const found = `${namespace}.${key}`
      .split(".")
      .reduce<unknown>(
        (node, part) => (node as Record<string, unknown> | undefined)?.[part],
        messages,
      );
    const text = typeof found === "string" ? found : `${namespace}.${key}`;
    return text.replace(/\{(\w+)\}/g, (_, name: string) => String(values?.[name] ?? `{${name}}`));
  },
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: (table: string) => {
      const op: Op = { table, calls: [] };
      db.ops.push(op);
      const chain: Record<string, unknown> = {};
      for (const name of [
        "select",
        "eq",
        "neq",
        "in",
        "limit",
        "update",
        "insert",
        "maybeSingle",
      ]) {
        chain[name] = (...args: unknown[]) => {
          op.calls.push({ name, args });
          return chain;
        };
      }
      const has = (n: string) => op.calls.some((c) => c.name === n);
      chain.then = (resolve: (value: unknown) => unknown) => {
        if (table === "vendors") {
          return resolve({ data: { id: V, name: "Katering", category_id: "c" }, error: null });
        }
        if (table === "vendor_offers") {
          if (has("update")) return resolve({ data: [{ id: "x" }], error: null });
          const id = op.calls.find((c) => c.name === "eq" && c.args[0] === "id")?.args[1];
          return resolve({
            data: { id, package_name: "Paket", price: id === OFFER_NEW ? 2000 : 1000 },
            error: null,
          });
        }
        if (table === "payments") {
          if (has("update") || has("insert")) return resolve({ data: null, error: null });
          return resolve({ data: db.payments, error: null });
        }
        if (table === "budget_items") {
          if (has("update")) return resolve({ data: [{ id: ITEM }], error: null });
          if (has("maybeSingle")) {
            return resolve({ data: { id: ITEM, pricing_mode: "fixed" }, error: null });
          }
          return resolve({ data: [], error: null });
        }
        return resolve({ data: [], error: null });
      };
      return chain;
    },
  }),
}));

import { LinkOfferToBudgetForm } from "./vendor-forms";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const vendor = {
  id: V,
  categoryId: "c",
  name: "Katering",
  contactName: "",
  phone: "",
  email: "",
  instagram: "",
  website: "",
  status: "negotiation" as const,
  notes: "",
  rating: null,
};
const offers = [
  {
    id: OFFER_OLD,
    vendorId: V,
    packageName: "Paket lama",
    price: 1000,
    inclusions: "",
    notes: "",
    isSelected: true,
  },
  {
    id: OFFER_NEW,
    vendorId: V,
    packageName: "Paket baru",
    price: 2000,
    inclusions: "",
    notes: "",
    isSelected: false,
  },
];
const budgetItems = [
  {
    id: ITEM,
    categoryId: "c",
    name: "Katering utama",
    pricingMode: "fixed" as const,
    estimatedAmount: 1000,
    vendorId: V,
  },
];

let container: HTMLDivElement;
let root: Root;

const q = <T extends Element>(selector: string) => container.querySelector(selector) as T;
const buttonByText = (text: string) =>
  [...container.querySelectorAll("button")].find((b) => b.textContent?.includes(text)) as
    HTMLButtonElement | undefined;

async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
}

async function fill(selector: string, value: string) {
  await act(async () => {
    const el = q<HTMLInputElement | HTMLSelectElement>(selector);
    // Setter asli supaya pelacak nilai React melihat perubahan, seperti ketikan pengguna.
    const proto = el instanceof HTMLSelectElement ? HTMLSelectElement : HTMLInputElement;
    Object.getOwnPropertyDescriptor(proto.prototype, "value")!.set!.call(el, value);
    el.dispatchEvent(
      new Event(el instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }),
    );
  });
}

async function submitForm() {
  await act(async () => {
    q<HTMLFormElement>("form").requestSubmit();
  });
  await settle();
}

const writesTo = (table: string, method: string) =>
  db.ops.filter((op) => op.table === table && op.calls.some((c) => c.name === method));

describe("LinkOfferToBudgetForm dari isian sampai tersimpan", () => {
  beforeEach(async () => {
    db.ops.length = 0;
    db.payments = [
      { id: "paid-dp", kind: "dp", amount: 100, due_date: "2027-01-01", status: "paid" },
      { id: "old", kind: "pelunasan", amount: 400, due_date: "2027-03-01", status: "scheduled" },
    ];
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    await act(async () => {
      root.render(
        createElement(LinkOfferToBudgetForm, { weddingId: W, vendor, offers, budgetItems }),
      );
    });
    await fill("#link-offer-id", OFFER_NEW);
    await fill("#link-dpAmount", "200");
    await fill("#link-dpDueDate", "2027-01-01");
    await fill("#link-pelunasanAmount", "800");
    await fill("#link-pelunasanDueDate", "2027-03-01");
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  it("isian tetap ada setelah kiriman pertama dan 'Lanjutkan simpan' mengirim paket serta jadwal baru", async () => {
    await submitForm();

    // Belum ada yang ditulis, konfirmasi tampil, dan isian tidak dikosongkan.
    expect(container.textContent).toContain("Belum ada yang berubah");
    expect(container.textContent).toContain("1 jadwal bayar");
    expect(db.ops.some((op) => op.calls.some((c) => ["update", "insert"].includes(c.name)))).toBe(
      false,
    );
    expect(q<HTMLSelectElement>("#link-offer-id").value).toBe(OFFER_NEW);
    expect(q<HTMLInputElement>("#link-dpAmount").value).toBe("200");
    expect(q<HTMLInputElement>("#link-pelunasanAmount").value).toBe("800");

    await act(async () => buttonByText("Lanjutkan simpan")!.click());
    await settle();

    expect(container.textContent).toContain("Penawaran dipilih dan ditautkan ke anggaran.");

    // Penawaran baru terpilih, jadwal lama dibatalkan, dan jadwal baru dari isian ikut tersimpan.
    const selected = writesTo("vendor_offers", "update").find((op) =>
      op.calls.some(
        (c) => c.name === "update" && (c.args[0] as { is_selected?: boolean }).is_selected === true,
      ),
    );
    expect(selected?.calls.find((c) => c.name === "eq" && c.args[0] === "id")?.args[1]).toBe(
      OFFER_NEW,
    );
    const cancel = writesTo("payments", "update")[0];
    expect(cancel?.calls.find((c) => c.name === "update")?.args[0]).toEqual({
      status: "cancelled",
    });
    expect(cancel?.calls.find((c) => c.name === "in")?.args[1]).toEqual(["old"]);
    const inserted = writesTo("payments", "insert")[0]?.calls.find((c) => c.name === "insert")
      ?.args[0] as { kind: string; amount: number }[];
    expect(inserted.map((r) => [r.kind, r.amount])).toEqual([
      ["dp", 200],
      ["pelunasan", 800],
    ]);
  });

  it("mengubah isian setelah konfirmasi tampil menutup konfirmasi dan meminta ulang bila dikirim lagi", async () => {
    await submitForm();
    expect(buttonByText("Lanjutkan simpan")).toBeDefined();

    await fill("#link-dpAmount", "250");
    expect(buttonByText("Lanjutkan simpan")).toBeUndefined();
    expect(container.textContent).not.toContain("Penawaran dipilih dan ditautkan");

    await submitForm();
    expect(buttonByText("Lanjutkan simpan")).toBeDefined();
    expect(q<HTMLInputElement>("#link-dpAmount").value).toBe("250");
    expect(writesTo("payments", "insert")).toEqual([]);
  });

  it("batal di konfirmasi tidak mengubah apa pun dan isian tetap ada", async () => {
    await submitForm();
    await act(async () => buttonByText("Batal")!.click());
    expect(buttonByText("Lanjutkan simpan")).toBeUndefined();
    expect(q<HTMLInputElement>("#link-dpAmount").value).toBe("200");
    expect(db.ops.some((op) => op.calls.some((c) => ["update", "insert"].includes(c.name)))).toBe(
      false,
    );
  });

  it("tanpa jadwal lama yang tertinggal, simpan langsung tanpa konfirmasi", async () => {
    db.payments = [];
    await submitForm();
    expect(container.textContent).toContain("Penawaran dipilih dan ditautkan ke anggaran.");
    expect(writesTo("payments", "insert")).toHaveLength(1);
  });
});
