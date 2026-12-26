import { beforeEach, describe, expect, it, vi } from "vitest";

const WEDDING_ID = "11111111-1111-4111-8111-111111111111";

let weddingRow: Record<string, unknown>;
let existingInvitation: Record<string, unknown> | null;
let sessionRows: { name: string; starts_at: string | null }[];
let updateRows: unknown[] = [
  { slug: "rina-dimas", updated_at: "2026-12-26T10:00:05.000000+00:00" },
];
const writes: string[] = [];

function chain(result: () => unknown) {
  const node: Record<string, unknown> = {};
  for (const method of ["select", "eq", "order"]) node[method] = () => node;
  node.maybeSingle = async () => ({ data: result(), error: null });
  node.then = (resolve: (v: unknown) => unknown) => resolve({ data: result(), error: null });
  return node;
}

const fakeSupabase = {
  from(table: string) {
    if (table === "weddings") return chain(() => weddingRow);
    if (table === "event_sessions") return chain(() => sessionRows);
    if (table === "invitations") {
      const base = chain(() => existingInvitation);
      return {
        ...base,
        update: () => {
          writes.push("update");
          return chain(() => updateRows);
        },
        insert: () => {
          writes.push("insert");
          return chain(() => [{ slug: "rina-dimas" }]);
        },
      };
    }
    return chain(() => null);
  },
  storage: { from: () => ({ remove: async () => ({}) }) },
};

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), updateTag: vi.fn() }));
vi.mock("@/features/auth/session", () => ({ requireUser: async () => ({ id: "user-1" }) }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => fakeSupabase }));

import { saveInvitation, saveInvitationTheme } from "./actions";
import { nextKnownVersion } from "./version";
import { defaultInvitationSections } from "./schema";

function form(status: "draft" | "published", expectedUpdatedAt?: string): FormData {
  const data = new FormData();
  if (expectedUpdatedAt !== undefined) data.set("expectedUpdatedAt", expectedUpdatedAt);
  data.set("slug", "rina-dimas");
  data.set("templateKey", "kertas-klasik");
  data.set("status", status);
  data.set("rsvpDeadline", "");
  data.set("waMessageTemplate", "");
  data.set("sectionsJson", JSON.stringify(defaultInvitationSections("Rina", "Dimas")));
  return data;
}

describe("saveInvitation: terbit saat tanggal sesi tidak cocok", () => {
  beforeEach(() => {
    writes.length = 0;
    weddingRow = { timezone: "Asia/Jakarta", date_start: "2027-06-12", date_end: null };
    existingInvitation = { id: "i1", slug: "rina-dimas", status: "draft", sections: [] };
    sessionRows = [{ name: "Akad", starts_at: "2027-06-12T02:00:00Z" }];
  });

  it("menahan terbit bila ada sesi di luar tanggal pernikahan", async () => {
    sessionRows = [
      { name: "Akad", starts_at: "2027-06-12T02:00:00Z" },
      { name: "Resepsi", starts_at: "2027-05-30T05:00:00Z" },
    ];
    const result = await saveInvitation(WEDDING_ID, {}, form("published"));
    expect(result).toEqual({ error: "sessionsOutsideDates" });
    expect(writes).toEqual([]);
  });

  it("menerbitkan bila semua sesi cocok", async () => {
    const result = await saveInvitation(WEDDING_ID, {}, form("published"));
    expect(result).toEqual({ saved: true, updatedAt: "2026-12-26T10:00:05.000000+00:00" });
    expect(writes).toEqual(["update"]);
  });

  it("menyimpan draf walau tanggal sesi belum cocok", async () => {
    sessionRows = [{ name: "Resepsi", starts_at: "2027-05-30T05:00:00Z" }];
    const result = await saveInvitation(WEDDING_ID, {}, form("draft"));
    expect(result).toMatchObject({ saved: true });
  });
});

describe("saveInvitation: versi sudah berubah", () => {
  const VERSION = "2026-12-26T10:00:00.000000+00:00";

  beforeEach(() => {
    writes.length = 0;
    weddingRow = { timezone: "Asia/Jakarta", date_start: "2027-06-12", date_end: null };
    existingInvitation = {
      id: "i1",
      slug: "rina-dimas",
      status: "draft",
      sections: [],
      updated_at: VERSION,
    };
    sessionRows = [{ name: "Akad", starts_at: "2027-06-12T02:00:00Z" }];
    updateRows = [{ slug: "rina-dimas", updated_at: "2026-12-26T10:00:05.000000+00:00" }];
  });

  it("menolak simpan bila versi yang dibuka sudah lebih lama dari yang tersimpan", async () => {
    const result = await saveInvitation(
      WEDDING_ID,
      {},
      form("draft", "2026-12-26T09:00:00.000000+00:00"),
    );
    expect(result).toEqual({ error: "stale" });
    expect(writes).toEqual([]);
  });

  it("menyimpan bila versi cocok", async () => {
    const result = await saveInvitation(WEDDING_ID, {}, form("draft", VERSION));
    expect(result).toMatchObject({ saved: true });
    expect(writes).toEqual(["update"]);
  });

  it("tetap menyimpan bila klien tidak mengirim versi (kompatibel dengan klien lama)", async () => {
    const result = await saveInvitation(WEDDING_ID, {}, form("draft"));
    expect(result).toMatchObject({ saved: true });
  });

  it("menolak bila versi berubah di antara pemeriksaan dan penulisan", async () => {
    updateRows = [];
    const result = await saveInvitation(WEDDING_ID, {}, form("draft", VERSION));
    expect(result).toEqual({ error: "stale" });
  });
});

describe("saveInvitationTheme: urutan versi", () => {
  const VERSION = "2026-12-26T10:00:00.000000+00:00";
  const AFTER = "2026-12-26T10:00:05.000000+00:00";

  function themeForm(): FormData {
    const data = new FormData();
    data.set("accent", "#7a1f3d");
    data.set("accentSoft", "#f3dce3");
    data.set("pageBg", "#fffaf5");
    return data;
  }

  beforeEach(() => {
    writes.length = 0;
    existingInvitation = {
      id: "i1",
      slug: "rina-dimas",
      template_key: "kertas-klasik",
      updated_at: VERSION,
    };
    updateRows = [{ slug: "rina-dimas", updated_at: AFTER }];
  });

  it("mengembalikan versi sebelum dan sesudah simpan", async () => {
    const result = await saveInvitationTheme(WEDDING_ID, {}, themeForm());
    expect(result).toEqual({ saved: true, updatedAt: AFTER, previousUpdatedAt: VERSION });
  });

  it("menolak sebagai stale bila versi berubah di antara baca dan tulis", async () => {
    updateRows = [];
    const result = await saveInvitationTheme(WEDDING_ID, {}, themeForm());
    expect(result).toEqual({ error: "stale" });
  });
});

describe("nextKnownVersion", () => {
  const V1 = "2026-12-26T10:00:00.000000+00:00";
  const V2 = "2026-12-26T10:00:05.000000+00:00";
  const V3 = "2026-12-26T10:00:09.000000+00:00";

  it("maju bila simpan tema berurutan dari versi yang dilihat: simpan warna lalu simpan isi berhasil", () => {
    expect(nextKnownVersion(V1, { updatedAt: V2, previousUpdatedAt: V1 })).toBe(V2);
  });

  it("tidak maju bila ada simpanan lain di antaranya: simpanan orang lain tetap ditolak", () => {
    // Editor melihat V1, orang lain menyimpan (jadi V2), lalu tema disimpan di atas V2 (jadi V3).
    expect(nextKnownVersion(V1, { updatedAt: V3, previousUpdatedAt: V2 })).toBe(V1);
  });

  it("tanpa versi baru, versi yang dikenal tidak berubah", () => {
    expect(nextKnownVersion(V1, {})).toBe(V1);
  });
});
