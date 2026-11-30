import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MAX_AMOUNT, MAX_PAX, MAX_UNIT_PRICE } from "./limits";

const migration = readFileSync(
  new URL("../../supabase/migrations/20261129000200_budget_limits.sql", import.meta.url),
  "utf8",
);

describe("batas sama dengan constraint database", () => {
  it.each([
    ["total_budget", MAX_AMOUNT],
    ["guest_estimate", MAX_PAX],
    ["estimated_amount", MAX_AMOUNT],
    ["unit_price", MAX_UNIT_PRICE],
    ["pax_manual", MAX_PAX],
    ["amount", MAX_AMOUNT],
  ])("%s", (column, max) => {
    expect(migration).toContain(`check (${column} <= ${max})`);
  });
});
