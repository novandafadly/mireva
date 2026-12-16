import { describe, expect, it } from "vitest";
import { filterSendGuests, summarizeSend } from "./send-filter";
import type { InvitationSendGuest } from "./queries";

function guest(over: Partial<InvitationSendGuest>): InvitationSendGuest {
  return {
    id: over.id ?? "g",
    name: "Tamu",
    phoneNormalized: null,
    inviteToken: "tok",
    sentAt: null,
    openedAt: null,
    status: "not_sent",
    ...over,
  };
}

const guests = [
  guest({ id: "1", name: "Budi Santoso", phoneNormalized: "628111" }),
  guest({
    id: "2",
    name: "Siti Aminah",
    phoneNormalized: "628222",
    sentAt: "2026-12-01T00:00:00Z",
    status: "sent",
  }),
  guest({
    id: "3",
    name: "Évi Rahayu",
    sentAt: "2026-12-01T00:00:00Z",
    openedAt: "2026-12-02T00:00:00Z",
    status: "opened",
  }),
  guest({
    id: "4",
    name: "Joko",
    sentAt: "2026-12-01T00:00:00Z",
    openedAt: "2026-12-02T00:00:00Z",
    status: "rsvp_attending",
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

  it("filter tindak lanjut: sudah dikirim, dibuka, belum RSVP", () => {
    const hasil = filterSendGuests(guests, { query: "", filter: "followup" });
    expect(hasil.map((g) => g.id)).toEqual(["3"]);
  });

  it("filter tanpa nomor HP", () => {
    expect(filterSendGuests(guests, { query: "", filter: "nophone" }).map((g) => g.id)).toEqual([
      "3",
      "4",
    ]);
  });

  it("filter dan pencarian digabung", () => {
    expect(filterSendGuests(guests, { query: "siti", filter: "unsent" })).toEqual([]);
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
