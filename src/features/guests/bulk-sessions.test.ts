import { describe, expect, it } from "vitest";
import { applyBulkSessions, type GuestSessionsTable } from "./bulk-sessions";

function recorder() {
  const calls: string[] = [];
  let upserted: { guest_id: string; event_session_id: string }[] = [];
  const done = { error: null };
  const table: GuestSessionsTable = {
    upsert(rows, options) {
      calls.push(`upsert:${options.onConflict}:${options.ignoreDuplicates}`);
      upserted = rows;
      return Promise.resolve(done);
    },
    delete() {
      return {
        eq: (c, v) => {
          calls.push(`eq:${c}=${v}`);
          return {
            in: (col, vals) => {
              calls.push(`in:${col}=${vals.join("|")}`);
              return {
                not: (nc, op, nv) => {
                  calls.push(`not:${nc} ${op} ${nv}`);
                  return Promise.resolve(done);
                },
              };
            },
          };
        },
      };
    },
  };
  return { table, calls, upserted: () => upserted };
}

describe("applyBulkSessions", () => {
  it("hanya menyentuh tamu yang dikirim dan hanya tabel guest_sessions", async () => {
    const r = recorder();
    const err = await applyBulkSessions(r.table, "w1", ["g1", "g2"], ["s1", "s2"]);
    expect(err).toBeNull();
    expect(r.upserted().map((x) => `${x.guest_id}:${x.event_session_id}`)).toEqual([
      "g1:s1",
      "g1:s2",
      "g2:s1",
      "g2:s2",
    ]);
    expect(r.calls).toContain("in:guest_id=g1|g2");
    expect(r.calls).toContain("not:event_session_id in (s1,s2)");
    expect(r.calls).toContain("upsert:guest_id,event_session_id:true");
  });

  it("tanpa tamu atau tanpa sesi tidak melakukan apa pun", async () => {
    const r = recorder();
    expect(await applyBulkSessions(r.table, "w1", [], ["s1"])).toBeNull();
    expect(await applyBulkSessions(r.table, "w1", ["g1"], [])).toBeNull();
    expect(r.calls).toEqual([]);
  });
});
