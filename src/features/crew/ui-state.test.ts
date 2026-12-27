import { afterEach, describe, expect, it, vi } from "vitest";
import {
  disambiguation,
  feedbackProfile,
  fetchWithTimeout,
  loginErrorKey,
  matchesNameQuery,
  syncStatus,
} from "./ui-state";
import { filterLocalGuests, type CrewCachedGuest } from "./sync";

function guest(id: string, name: string, extra: Partial<CrewCachedGuest> = {}): CrewCachedGuest {
  return {
    id,
    name,
    nameNormalized: name.toLowerCase(),
    category: "regular",
    side: "both",
    paxQuota: 1,
    notes: "",
    qrToken: "t".repeat(22),
    sessionIds: [],
    checkedInSessionIds: [],
    ...extra,
  };
}

describe("loginErrorKey", () => {
  it("hanya PIN atau tautan yang ditolak yang disebut PIN salah", () => {
    expect(loginErrorKey("invalid_pin")).toBe("invalidPin");
    expect(loginErrorKey("invalid_link")).toBe("invalidPin");
  });
  it("jaringan putus, galat server, atau jawaban tak dikenal tampil sebagai tidak tersambung", () => {
    expect(loginErrorKey("server_error")).toBe("offline");
    expect(loginErrorKey("network_error")).toBe("offline");
    expect(loginErrorKey(undefined)).toBe("offline");
    expect(loginErrorKey(null)).toBe("offline");
  });
  it("mempertahankan pesan kunci, kedaluwarsa, dicabut, dan batas laju", () => {
    expect(loginErrorKey("locked")).toBe("locked");
    expect(loginErrorKey("expired")).toBe("expired");
    expect(loginErrorKey("revoked")).toBe("revoked");
    expect(loginErrorKey("rate_limited")).toBe("rateLimited");
  });
});

describe("syncStatus", () => {
  it("tersinkron bila online, antrean kosong, dan percobaan terakhir tidak gagal", () => {
    expect(syncStatus({ online: true, pending: 0, lastAttempt: "ok" })).toEqual({ kind: "synced" });
    expect(syncStatus({ online: true, pending: 0, lastAttempt: "none" })).toEqual({
      kind: "synced",
    });
  });
  it("luring menyebut jumlah yang menunggu, apa pun percobaan terakhirnya", () => {
    expect(syncStatus({ online: false, pending: 3, lastAttempt: "ok" })).toEqual({
      kind: "offline",
      pending: 3,
    });
  });
  it("gagal kirim saat online menyebut jumlah yang menunggu", () => {
    expect(syncStatus({ online: true, pending: 2, lastAttempt: "failed" })).toEqual({
      kind: "failed",
      pending: 2,
    });
  });
  it("ada antrean yang belum dicoba kirim berstatus menunggu", () => {
    expect(syncStatus({ online: true, pending: 4, lastAttempt: "none" })).toEqual({
      kind: "waiting",
      pending: 4,
    });
  });
});

describe("fetchWithTimeout", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("memasang sinyal batas waktu pada permintaan", async () => {
    const fetchMock = vi.fn(async () => new Response("ok"));
    vi.stubGlobal("fetch", fetchMock);
    await fetchWithTimeout("/api/x", { method: "POST" });
    const init = (fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect(init.method).toBe("POST");
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });
});

describe("pencarian nama per kata", () => {
  it("urutan kata bebas dan tanda baca diabaikan", () => {
    expect(matchesNameQuery("Budi Santoso", "santoso budi")).toBe(true);
    expect(matchesNameQuery("Budi Santoso", "Santoso, Budi")).toBe(true);
    expect(matchesNameQuery("Budi Santoso", "bud san")).toBe(true);
    expect(matchesNameQuery("H. Ahmad Fauzi, S.E.", "ahmad se")).toBe(true);
  });
  it("aksen dan huruf besar tidak berpengaruh", () => {
    expect(matchesNameQuery("René Müller", "rene muller")).toBe(true);
  });
  it("semua kata harus cocok", () => {
    expect(matchesNameQuery("Budi Santoso", "budi wijaya")).toBe(false);
  });
  it("pencarian kosong cocok dengan semuanya", () => {
    expect(matchesNameQuery("Budi", "  ")).toBe(true);
  });
  it("filterLocalGuests memakai pencarian per kata", () => {
    const list = [guest("1", "Budi Santoso"), guest("2", "Sari Wijaya")];
    expect(filterLocalGuests(list, "Santoso, budi").map((g) => g.id)).toEqual(["1"]);
    expect(filterLocalGuests(list, "")).toHaveLength(2);
  });
});

describe("disambiguation", () => {
  const all = [
    guest("1", "Budi Santoso", { side: "groom", groupName: "Kantor", phoneTail: "421" }),
    guest("2", "budi  santoso", { side: "bride", groupName: "", phoneTail: "908" }),
    guest("3", "Sari Wijaya", { side: "bride" }),
  ];
  it("kosong bila nama unik", () => {
    expect(disambiguation(all[2]!, all)).toBe("");
  });
  it("menampilkan pihak, grup, dan 3 digit akhir nomor bila nama sama", () => {
    expect(disambiguation(all[0]!, all)).toBe("Pihak pria · Kantor · HP ...421");
    expect(disambiguation(all[1]!, all)).toBe("Pihak wanita · HP ...908");
  });
});

describe("feedbackProfile", () => {
  it("tiga hasil memakai pola yang berbeda satu sama lain", () => {
    const patterns = (["success", "already", "failure"] as const).map((kind) =>
      JSON.stringify(feedbackProfile(kind)),
    );
    expect(new Set(patterns).size).toBe(3);
  });

  it("sudah masuk berbunyi dua kali, gagal lebih rendah dan lebih panjang dari berhasil", () => {
    expect(feedbackProfile("already").tones).toHaveLength(2);
    const ok = feedbackProfile("success").tones[0]!;
    const fail = feedbackProfile("failure").tones[0]!;
    expect(fail.hz).toBeLessThan(ok.hz);
    expect(fail.seconds).toBeGreaterThan(ok.seconds);
  });
});
