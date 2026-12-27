import { describe, expect, it } from "vitest";
import { buildGuestListPdf, buildRundownPdf } from "./pdf";

describe("generator PDF Hari-H (pdf-lib, tanpa Chromium)", () => {
  it("menghasilkan PDF rundown valid dimulai dengan header %PDF-", async () => {
    const bytes = await buildRundownPdf({
      weddingName: "Rina & Dimas",
      dateLabel: "12 Juni 2027",
      items: [
        {
          sessionName: "Akad Nikah",
          timeLabel: "08:00",
          title: "Ijab Kabul — Keluarga Inti",
          durationMin: 30,
          pic: "Budi",
          location: "Pendopo Utama",
        },
        {
          sessionName: "Resepsi",
          timeLabel: "11:00",
          title: "Penerimaan Tamu 🎉",
          durationMin: 120,
          pic: "Tim Penerima",
          location: "Ballroom",
        },
      ],
    });

    const header = Buffer.from(bytes.slice(0, 5)).toString("ascii");
    expect(header).toBe("%PDF-");
    expect(bytes.byteLength).toBeGreaterThan(500);
  });

  it("menghasilkan PDF daftar tamu alfabetis valid untuk banyak tamu (multi-halaman)", async () => {
    const guests = Array.from({ length: 65 }, (_, i) => ({
      name: `Tamu ${String(65 - i).padStart(2, "0")}`,
      category: i % 5 === 0 ? "vip" : "regular",
      side: i % 2 === 0 ? "bride" : "groom",
      paxQuota: 2,
      rsvpSummary: "Hadir 2",
      notes: i === 0 ? "Meja VIP 1 — kursi bayi" : "",
      groupName: i % 3 === 0 ? "Keluarga Besar" : undefined,
      sessionsLabel: i % 2 === 0 ? "Akad, Resepsi" : "Resepsi",
    }));

    const bytes = await buildGuestListPdf({
      weddingName: "Rina & Dimas",
      dateLabel: "12 Juni 2027",
      guests,
    });

    const header = Buffer.from(bytes.slice(0, 5)).toString("ascii");
    expect(header).toBe("%PDF-");
    expect(bytes.byteLength).toBeGreaterThan(1000);
  });
});

describe("daftar tamu cetak dengan pemisah huruf", () => {
  it("tetap menghasilkan PDF valid untuk nama bersapaan dan banyak halaman", async () => {
    const guests = Array.from({ length: 120 }, (_, i) => ({
      name: `${i % 3 === 0 ? "Bapak " : i % 3 === 1 ? "Ibu Dr. " : ""}${String.fromCharCode(65 + (i % 26))}ndi ${i}`,
      category: "regular",
      side: "both",
      paxQuota: 2,
      rsvpSummary: "-",
      notes: "",
    }));
    const bytes = await buildGuestListPdf({
      weddingName: "Rina & Dimas",
      dateLabel: "12 Juni 2027",
      guests,
    });
    expect(Buffer.from(bytes.slice(0, 5)).toString("ascii")).toBe("%PDF-");
  });
});
