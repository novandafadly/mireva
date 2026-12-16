import { describe, expect, it } from "vitest";
import { resolvePreviewTemplate } from "./preview";

describe("resolvePreviewTemplate", () => {
  it("memakai template dari parameter bila dikenal", () => {
    expect(resolvePreviewTemplate("adat-anggun", "kertas-klasik")).toEqual({
      key: "adat-anggun",
      isTrial: true,
    });
  });

  it("parameter sama dengan template tersimpan bukan percobaan", () => {
    expect(resolvePreviewTemplate("kertas-klasik", "kertas-klasik")).toEqual({
      key: "kertas-klasik",
      isTrial: false,
    });
  });

  it("parameter tidak dikenal, kosong, atau berupa larik jatuh ke template tersimpan", () => {
    for (const raw of ["tidak-ada", "", undefined, ["adat-anggun", "daun-botani"]]) {
      expect(resolvePreviewTemplate(raw, "daun-botani")).toEqual({
        key: "daun-botani",
        isTrial: false,
      });
    }
  });
});
