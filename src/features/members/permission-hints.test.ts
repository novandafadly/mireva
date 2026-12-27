import { describe, expect, it } from "vitest";
import { permissionHintKey } from "./permission-hints";

describe("permissionHintKey", () => {
  it("Hari H menjelaskan bahwa daftar tamu butuh izin Tamu", () => {
    expect(permissionHintKey("event_day")).toBe("eventDayNeedsGuests");
  });
  it("modul lain tanpa petunjuk", () => {
    expect(permissionHintKey("budget")).toBeNull();
    expect(permissionHintKey("guests")).toBeNull();
  });
});
