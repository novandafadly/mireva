import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { TEMPLATE_KEYS } from "./templates";

/** Template bawaan boleh memuat font lebih awal; font template lain tidak ikut dipraunduh. */
const DEFAULT_TEMPLATE = "kertas-klasik";

describe("praunduh font template", () => {
  it.each(TEMPLATE_KEYS.filter((key) => key !== DEFAULT_TEMPLATE))(
    "%s mematikan preload di setiap font",
    (key) => {
      const source = readFileSync(join(__dirname, key, "fonts.ts"), "utf8");
      const constructors = source.match(/= [A-Za-z_]+\(\{/g) ?? [];
      const preloadOff = source.match(/preload:\s*false/g) ?? [];
      expect(constructors.length).toBeGreaterThan(0);
      expect(preloadOff.length).toBe(constructors.length);
    },
  );
});
