import { describe, expect, it } from "vitest";
import { buildGoogleCalendarUrl, buildIcs, type CalendarEvent } from "./calendar";

const event: CalendarEvent = {
  uid: "sesi-1@situs-uji",
  title: "Akad Rina & Dimas",
  startsAt: "2026-12-20T02:00:00Z",
  endsAt: "2026-12-20T04:00:00Z",
  location: "Masjid Al-Ikhlas, Jl. Merdeka 1, Bandung",
};

describe("buildIcs", () => {
  it("menghasilkan VEVENT dengan waktu UTC dan CRLF", () => {
    const ics = buildIcs(event, new Date("2026-12-01T00:00:00Z"));
    expect(ics).toContain("BEGIN:VCALENDAR\r\n");
    expect(ics).toContain("UID:sesi-1@situs-uji\r\n");
    expect(ics).toContain("DTSTART:20261220T020000Z\r\n");
    expect(ics).toContain("DTEND:20261220T040000Z\r\n");
    expect(ics).toContain("DTSTAMP:20261201T000000Z\r\n");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });

  it("meloloskan koma, titik koma, garis miring terbalik, dan baris baru", () => {
    const ics = buildIcs({ ...event, title: "A, B; C\\D\nE" });
    expect(ics).toContain("SUMMARY:A\\, B\\; C\\\\D\\nE\r\n");
    expect(ics).toContain("LOCATION:Masjid Al-Ikhlas\\, Jl. Merdeka 1\\, Bandung\r\n");
  });

  it("tanpa waktu selesai memakai durasi dua jam", () => {
    const ics = buildIcs({ ...event, endsAt: null });
    expect(ics).toContain("DTEND:20261220T040000Z\r\n");
  });

  it("melipat baris yang lebih dari 75 oktet", () => {
    const ics = buildIcs({ ...event, title: "x".repeat(200) });
    for (const line of ics.split("\r\n")) {
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    }
  });
});

describe("buildGoogleCalendarUrl", () => {
  it("membangun tautan templat dengan tanggal UTC dan teks ter-encode", () => {
    const url = new URL(buildGoogleCalendarUrl(event));
    expect(url.origin + url.pathname).toBe("https://calendar.google.com/calendar/render");
    expect(url.searchParams.get("action")).toBe("TEMPLATE");
    expect(url.searchParams.get("text")).toBe("Akad Rina & Dimas");
    expect(url.searchParams.get("dates")).toBe("20261220T020000Z/20261220T040000Z");
    expect(url.searchParams.get("location")).toBe(event.location);
  });
});
