import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { PublicInvitationData } from "@/features/invitation/queries";
import { invitationForGuest } from "./guest-sessions";

const session = (id: string, name: string) => ({
  id,
  kind: "akad",
  name,
  startsAt: `2027-06-12T0${id.length}:00:00.000Z`,
  endsAt: null,
  venueName: `Tempat ${name}`,
  venueAddress: `Alamat ${name}`,
  mapsUrl: "",
});

const base = {
  sessions: [session("a", "Akad"), session("bb", "Resepsi"), session("ccc", "Syukuran")],
} as unknown as PublicInvitationData;

describe("invitationForGuest", () => {
  it("menyaring sesi ke yang diundang, tanpa mengubah urutan", () => {
    const out = invitationForGuest(base, ["ccc", "a"]);
    expect(out.sessions.map((s) => s.id)).toEqual(["a", "ccc"]);
    expect(JSON.stringify(out.sessions)).not.toContain("Resepsi");
    expect(JSON.stringify(out.sessions)).not.toContain("Tempat Resepsi");
  });

  it("tamu tidak dikenali atau tanpa sesi terdaftar melihat semua sesi", () => {
    expect(invitationForGuest(base, null)).toBe(base);
    expect(invitationForGuest(base, [])).toBe(base);
  });

  it("id yang tidak cocok sesi mana pun tidak mengosongkan jadwal", () => {
    expect(invitationForGuest(base, ["zzz"])).toBe(base);
  });

  it("tidak mengubah objek asli (cache undangan publik dipakai bersama)", () => {
    invitationForGuest(base, ["a"]);
    expect(base.sessions).toHaveLength(3);
  });
});

describe("semua template membaca sesi lewat invitation.sessions", () => {
  const root = join(process.cwd(), "src/invitation");
  const dirs = readdirSync(root, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .filter((name) => {
      try {
        readFileSync(join(root, name, "view.tsx"));
        return true;
      } catch {
        return false;
      }
    });

  it("menemukan keenam template", () => {
    expect(dirs.sort()).toEqual([
      "adat-anggun",
      "daun-botani",
      "kertas-klasik",
      "minimalis-modern",
      "senja-terakota",
      "sinema-hangat",
    ]);
  });

  for (const dir of dirs) {
    it(`${dir} tidak mengambil sesi dari sumber lain`, () => {
      const source = readFileSync(join(root, dir, "view.tsx"), "utf8");
      expect(source).not.toMatch(/getCachedPublicInvitation|\.from\("event_sessions"\)/);
      expect(source).toMatch(/invitation\.sessions/);
    });
  }
});
