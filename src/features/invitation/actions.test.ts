import { beforeEach, describe, expect, it, vi } from "vitest";

const WEDDING_ID = "11111111-1111-4111-8111-111111111111";

let weddingRow: Record<string, unknown>;
let existingInvitation: Record<string, unknown> | null;
let sessionRows: { name: string; starts_at: string | null }[];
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
          return chain(() => [{ slug: "rina-dimas" }]);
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

import { saveInvitation } from "./actions";
import { defaultInvitationSections } from "./schema";

function form(status: "draft" | "published"): FormData {
  const data = new FormData();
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
    expect(result).toEqual({ saved: true });
    expect(writes).toEqual(["update"]);
  });

  it("menyimpan draf walau tanggal sesi belum cocok", async () => {
    sessionRows = [{ name: "Resepsi", starts_at: "2027-05-30T05:00:00Z" }];
    const result = await saveInvitation(WEDDING_ID, {}, form("draft"));
    expect(result).toEqual({ saved: true });
  });
});
