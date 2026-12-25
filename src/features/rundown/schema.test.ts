import { describe, expect, it } from "vitest";
import {
  groupBySession,
  orderRundownForPrint,
  rundownItemSchema,
  type RundownItem,
} from "./schema";

const valid = {
  title: " Ijab kabul ",
  eventSessionId: "",
  startsAt: "2027-05-10T08:35",
  durationMin: "20",
  picText: "Pak Hasan",
  picMemberId: "",
  location: "Masjid",
  notes: "",
};

describe("rundownItemSchema", () => {
  it("merapikan isian", () => {
    expect(rundownItemSchema.parse(valid)).toEqual({
      title: "Ijab kabul",
      eventSessionId: null,
      startsAt: "2027-05-10T08:35",
      durationMin: 20,
      picText: "Pak Hasan",
      picMemberId: null,
      location: "Masjid",
      notes: "",
    });
  });

  it("menerima picMemberId UUID dan menolak bukan UUID", () => {
    const id = "11111111-1111-4111-8111-111111111111";
    expect(rundownItemSchema.parse({ ...valid, picMemberId: id }).picMemberId).toBe(id);
    expect(rundownItemSchema.safeParse({ ...valid, picMemberId: "bukan-uuid" }).success).toBe(
      false,
    );
  });

  it("jam dan durasi boleh kosong", () => {
    const parsed = rundownItemSchema.parse({ ...valid, startsAt: "", durationMin: "" });
    expect(parsed.startsAt).toBeNull();
    expect(parsed.durationMin).toBeNull();
  });

  it("menolak judul kosong", () => {
    expect(rundownItemSchema.safeParse({ ...valid, title: " " }).success).toBe(false);
  });

  it("menolak durasi negatif, pecahan, atau lebih dari sehari", () => {
    expect(rundownItemSchema.safeParse({ ...valid, durationMin: "-5" }).success).toBe(false);
    expect(rundownItemSchema.safeParse({ ...valid, durationMin: "1.5" }).success).toBe(false);
    expect(rundownItemSchema.safeParse({ ...valid, durationMin: "1441" }).success).toBe(false);
  });

  it("menolak format jam yang salah", () => {
    expect(rundownItemSchema.safeParse({ ...valid, startsAt: "jam 8" }).success).toBe(false);
  });

  it("sesi harus UUID bila diisi", () => {
    expect(rundownItemSchema.safeParse({ ...valid, eventSessionId: "akad" }).success).toBe(false);
  });
});

describe("groupBySession", () => {
  const sessions = [
    { id: "s1", name: "Akad nikah", sortOrder: 0 },
    { id: "s2", name: "Resepsi", sortOrder: 1 },
  ];
  const item = (overrides: Partial<RundownItem>): RundownItem => ({
    id: "1",
    eventSessionId: null,
    title: "Acara",
    startsAt: null,
    durationMin: null,
    picText: "",
    picMemberId: null,
    location: "",
    notes: "",
    sortOrder: 0,
    ...overrides,
  });

  it("mengelompokkan per sesi sesuai urutan sesi, lalu acara tanpa sesi", () => {
    const groups = groupBySession(sessions, [
      item({ id: "c", eventSessionId: null }),
      item({ id: "b", eventSessionId: "s2" }),
      item({ id: "a", eventSessionId: "s1" }),
    ]);
    expect(groups.map((group) => group.session?.id ?? null)).toEqual(["s1", "s2", null]);
  });

  it("mengurutkan acara menurut jam, yang tanpa jam di akhir menurut sort_order", () => {
    const groups = groupBySession(sessions, [
      item({ id: "tanpa-jam-2", eventSessionId: "s1", sortOrder: 2 }),
      item({ id: "siang", eventSessionId: "s1", startsAt: "2027-05-10T05:00:00Z" }),
      item({ id: "tanpa-jam-1", eventSessionId: "s1", sortOrder: 1 }),
      item({ id: "pagi", eventSessionId: "s1", startsAt: "2027-05-10T01:00:00Z" }),
    ]);
    expect(groups[0]!.items.map((i) => i.id)).toEqual([
      "pagi",
      "siang",
      "tanpa-jam-1",
      "tanpa-jam-2",
    ]);
  });

  it("sesi tanpa acara tetap ditampilkan, kelompok tanpa sesi hanya bila ada isinya", () => {
    const groups = groupBySession(sessions, []);
    expect(groups.map((group) => group.session?.id ?? null)).toEqual(["s1", "s2"]);
  });
});

describe("orderRundownForPrint", () => {
  const sessions = [
    { id: "s1", name: "Akad", sortOrder: 0 },
    { id: "s2", name: "Resepsi", sortOrder: 1 },
  ];
  const item = (
    id: string,
    sessionId: string | null,
    startsAt: string | null,
    sortOrder: number,
  ) => ({
    id,
    eventSessionId: sessionId,
    title: id,
    startsAt,
    durationMin: null,
    picText: "",
    picMemberId: null,
    location: "",
    notes: "",
    sortOrder,
  });

  it("mengurutkan per sesi lalu per waktu, sama dengan tampilan layar, bukan sort_order", () => {
    const ordered = orderRundownForPrint(sessions, [
      item("resepsi-malam", "s2", "2027-06-12T12:00:00.000Z", 0),
      item("akad-siang", "s1", "2027-06-12T03:00:00.000Z", 5),
      item("akad-pagi", "s1", "2027-06-12T01:00:00.000Z", 9),
      item("tanpa-jam", "s1", null, 1),
      item("umum", null, "2027-06-12T00:00:00.000Z", 2),
    ]);
    expect(ordered.map((o) => [o.sessionName, o.item.id])).toEqual([
      ["Akad", "akad-pagi"],
      ["Akad", "akad-siang"],
      ["Akad", "tanpa-jam"],
      ["Resepsi", "resepsi-malam"],
      ["Umum", "umum"],
    ]);
  });
});
