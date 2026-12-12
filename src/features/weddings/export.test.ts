import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildWeddingExportBundle,
  EXCLUDED_WEDDING_EXPORT_TABLES,
  formatWeddingExportCsv,
  WEDDING_EXPORT_TABLES,
} from "./export";

describe("wedding export UU PDP", () => {
  it("menghapus kolom hash/secret internal dan tabel sensitif dari bundel ekspor JSON", () => {
    const bundle = buildWeddingExportBundle({
      exportedAt: "2026-12-01T12:00:00.000Z",
      wedding: {
        id: "w-1",
        display_name: "Rina & Doni",
        city: "Bandung",
        status: "active",
      },
      tables: {
        guests: [
          {
            id: "g-1",
            full_name: "Budi Santoso",
            phone: "08123456789",
            invite_token: "secret-invite-token",
            qr_token: "secret-qr-token",
          },
        ],
        checkins: [
          {
            id: "c-1",
            guest_id: "g-1",
            pax_actual: 2,
            token_hash: "should-strip",
            pin_hash: "should-strip",
          },
        ],
        orders: [
          {
            id: "o-1",
            amount_idr: 149000,
            status: "paid",
            payment_url: "https://snap.example/secret-redirect",
          },
        ],
        wedding_invites: [{ id: "inv-1", email: "x@example.com", token_hash: "secret" }],
      },
    });

    const serialized = JSON.stringify(bundle);
    expect(serialized).not.toContain("secret-invite-token");
    expect(serialized).not.toContain("secret-qr-token");
    expect(serialized).not.toContain("token_hash");
    expect(serialized).not.toContain("pin_hash");
    expect(serialized).not.toContain("payment_url");
    expect(bundle.tables.wedding_invites).toBeUndefined();
    expect(bundle.tables.guests[0]).toMatchObject({
      id: "g-1",
      full_name: "Budi Santoso",
      phone: "08123456789",
    });
    expect(bundle.tables.orders[0]).toEqual({
      id: "o-1",
      amount_idr: 149000,
      status: "paid",
    });
  });

  it("menghasilkan CSV aman dari formula injection (CSV injection)", () => {
    const bundle = buildWeddingExportBundle({
      exportedAt: "2026-12-01T12:00:00.000Z",
      wedding: { id: "w-1", display_name: "Rina & Doni" },
      tables: {
        guests: [{ id: "g-1", full_name: "=CMD|' /C calc'!A0", notes: "Hadir berdua" }],
      },
    });

    const csv = formatWeddingExportCsv(bundle);
    expect(csv).toContain("table,row_id,field,value");
    expect(csv).toContain("'=CMD|' /C calc'!A0");
    expect(csv).not.toContain(",=CMD");
  });

  it("mencakup seluruh tabel publik berkolom wedding_id (Phase 1–3) atau mengecualikannya secara eksplisit", () => {
    const typesSource = readFileSync(
      path.join(process.cwd(), "src/lib/supabase/database.types.ts"),
      "utf8",
    );
    const publicTablesBlock = typesSource.match(
      /"public":\s*\{\s*Tables:\s*\{([\s\S]*?)\n\s*\}\s*Views:/,
    );
    expect(publicTablesBlock).not.toBeNull();

    const weddingScopedTables: string[] = [];
    for (const [, name, row] of publicTablesBlock![1].matchAll(
      /"([a-z0-9_]+)":\s*\{\s*Row:\s*\{([\s\S]*?)\}/g,
    )) {
      if (/"wedding_id":/.test(row)) {
        weddingScopedTables.push(name);
      }
    }

    const exported = new Set<string>(WEDDING_EXPORT_TABLES);
    const excluded = new Set<string>(EXCLUDED_WEDDING_EXPORT_TABLES);

    // Tidak ada tumpang tindih antara daftar ekspor dan pengecualian.
    for (const table of excluded) {
      expect(exported.has(table), `${table} tidak boleh ada di keduanya`).toBe(false);
    }

    const unaccounted = weddingScopedTables.filter(
      (table) => !exported.has(table) && !excluded.has(table),
    );
    expect(
      unaccounted,
      "tabel baru berkolom wedding_id wajib masuk ekspor UU PDP atau pengecualian eksplisit",
    ).toEqual([]);

    // Pastikan modul Phase 2 & 3 penting benar-benar masuk daftar ekspor.
    for (const required of [
      "registry_items",
      "registry_claims",
      "parties",
      "budget_item_shares",
      "contributions",
      "guest_simulations",
      "savings_goals",
      "savings_deposits",
      "receipt_scans",
      "notifications",
      "orders",
      "addons",
      "moodboards",
      "moodboard_images",
      "seserahan_items",
      "uniform_people",
      "album_photos",
      "thank_you_messages",
      "ai_threads",
      "ai_messages",
      "ai_actions",
    ]) {
      expect(exported.has(required), `${required} wajib masuk WEDDING_EXPORT_TABLES`).toBe(true);
    }
  });
});
