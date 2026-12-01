import { describe, expect, it } from "vitest";
import { buildWeddingExportBundle, formatWeddingExportCsv } from "./export";

describe("wedding export UU PDP", () => {
  it("menghapus kolom hash/secret internal dari bundel ekspor JSON", () => {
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
      },
    });

    const serialized = JSON.stringify(bundle);
    expect(serialized).not.toContain("secret-invite-token");
    expect(serialized).not.toContain("secret-qr-token");
    expect(serialized).not.toContain("token_hash");
    expect(serialized).not.toContain("pin_hash");
    expect(bundle.tables.guests[0]).toMatchObject({
      id: "g-1",
      full_name: "Budi Santoso",
      phone: "08123456789",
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
});
