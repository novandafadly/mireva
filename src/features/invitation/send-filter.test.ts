import { describe, expect, it } from "vitest";
import type { InvitationSendGuest } from "./queries";
import {
  buildGuestMessageVars,
  filterSendGuests,
  resolveSendTemplate,
  summarizeSend,
} from "./send-filter";

function guest(over: Partial<InvitationSendGuest>): InvitationSendGuest {
  return {
    id: over.id ?? "g",
    name: "Tamu",
    phoneNormalized: null,
    inviteToken: "tok",
    sentAt: null,
    openedAt: null,
    status: "not_sent",
    groupId: null,
    groupName: null,
    paxQuota: 2,
    sessionIds: [],
    sessionSummary: "",
    eventDateLabel: "",
    venueLabel: "",
    ...over,
  };
}

const guests = [
  guest({
    id: "1",
    name: "Budi Santoso",
    phoneNormalized: "628111",
    groupId: "grp-keluarga",
    groupName: "Keluarga",
    sessionIds: ["ses-akad", "ses-resepsi"],
    sessionSummary: "Akad Nikah & Resepsi",
    eventDateLabel: "12 Jun 2027 · 08.00 WIB",
    venueLabel: "Pendopo Utama Bandung",
  }),
  guest({
    id: "2",
    name: "Siti Aminah",
    phoneNormalized: "628222",
    sentAt: "2026-12-01T00:00:00Z",
    status: "sent",
    groupId: "grp-kantor",
    groupName: "Kantor",
    sessionIds: ["ses-resepsi"],
  }),
  guest({
    id: "3",
    name: "Évi Rahayu",
    sentAt: "2026-12-01T00:00:00Z",
    openedAt: "2026-12-02T00:00:00Z",
    status: "opened",
    groupId: null,
    sessionIds: ["ses-resepsi"],
  }),
  guest({
    id: "4",
    name: "Joko",
    sentAt: "2026-12-01T00:00:00Z",
    openedAt: "2026-12-02T00:00:00Z",
    status: "rsvp_attending",
    groupId: "grp-keluarga",
    sessionIds: ["ses-akad"],
  }),
];

describe("filterSendGuests", () => {
  it("tanpa filter mengembalikan semua tamu", () => {
    expect(filterSendGuests(guests, { query: "", filter: "all" })).toHaveLength(4);
  });

  it("mencari nama tanpa peduli huruf besar dan aksen", () => {
    const hasil = filterSendGuests(guests, { query: "  evi ", filter: "all" });
    expect(hasil.map((g) => g.id)).toEqual(["3"]);
  });

  it("mencari berdasarkan nomor HP", () => {
    expect(filterSendGuests(guests, { query: "6282", filter: "all" }).map((g) => g.id)).toEqual([
      "2",
    ]);
  });

  it("filter belum dikirim hanya tamu tanpa sentAt", () => {
    expect(filterSendGuests(guests, { query: "", filter: "unsent" }).map((g) => g.id)).toEqual([
      "1",
    ]);
  });

  it("belum menjawab: sudah dikirim, dibuka atau belum, tanpa jawaban RSVP", () => {
    const hasil = filterSendGuests(guests, { query: "", filter: "followup" });
    expect(hasil.map((g) => g.id)).toEqual(["2", "3"]);
  });

  it("belum menjawab tidak memuat tamu yang belum dikirimi, hadir, atau berhalangan", () => {
    const more = [
      ...guests,
      guest({ id: "5", sentAt: "2026-12-01T00:00:00Z", status: "rsvp_declined" }),
    ];
    const ids = filterSendGuests(more, { query: "", filter: "followup" }).map((g) => g.id);
    expect(ids).not.toContain("1");
    expect(ids).not.toContain("4");
    expect(ids).not.toContain("5");
  });

  it("filter tanpa nomor HP", () => {
    expect(filterSendGuests(guests, { query: "", filter: "nophone" }).map((g) => g.id)).toEqual([
      "3",
      "4",
    ]);
  });

  it("filter berdasarkan grup (termasuk tanpa grup) dan sesi acara", () => {
    expect(
      filterSendGuests(guests, { query: "", filter: "all", groupId: "grp-keluarga" }).map(
        (g) => g.id,
      ),
    ).toEqual(["1", "4"]);
    expect(
      filterSendGuests(guests, { query: "", filter: "all", groupId: "none" }).map((g) => g.id),
    ).toEqual(["3"]);
    expect(
      filterSendGuests(guests, { query: "", filter: "all", sessionId: "ses-akad" }).map(
        (g) => g.id,
      ),
    ).toEqual(["1", "4"]);
    expect(
      filterSendGuests(guests, {
        query: "",
        filter: "all",
        groupId: "grp-kantor",
        sessionId: "ses-resepsi",
      }).map((g) => g.id),
    ).toEqual(["2"]);
  });

  it("filter dan pencarian digabung", () => {
    expect(filterSendGuests(guests, { query: "siti", filter: "unsent" })).toEqual([]);
  });
});

describe("buildGuestMessageVars & resolveSendTemplate", () => {
  it("menyiapkan variabel lengkap termasuk sesi, tanggal, lokasi, dan kuota", () => {
    const vars = buildGuestMessageVars(guests[0]!, "Rina & Dimas");
    expect(vars).toEqual({
      mempelai: "Rina & Dimas",
      sesi: "Akad Nikah & Resepsi",
      tanggal: "12 Jun 2027 · 08.00 WIB",
      lokasi: "Pendopo Utama Bandung",
      kuota: "2 orang",
    });
  });

  it("memilih template pengingat RSVP otomatis saat mode tindak lanjut", () => {
    expect(resolveSendTemplate("followup", "Template undangan", "Template pengingat")).toBe(
      "Template pengingat",
    );
    expect(resolveSendTemplate("unsent", "Template undangan", "Template pengingat")).toBe(
      "Template undangan",
    );
  });
});

describe("summarizeSend", () => {
  it("menghitung total, terkirim, dibuka, dan sudah RSVP", () => {
    expect(summarizeSend(guests)).toEqual({ total: 4, sent: 3, opened: 2, responded: 1 });
  });

  it("daftar kosong menghasilkan nol", () => {
    expect(summarizeSend([])).toEqual({ total: 0, sent: 0, opened: 0, responded: 0 });
  });
});
