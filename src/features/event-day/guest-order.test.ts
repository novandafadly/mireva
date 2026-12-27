import { describe, expect, it } from "vitest";
import { nameInitial, nameSortKey, sortGuestsByName } from "./guest-order";

describe("nameSortKey", () => {
  it("membuang sapaan dan gelar di depan", () => {
    expect(nameSortKey("Bapak Dr. Andi Wijaya")).toBe("andi wijaya");
    expect(nameSortKey("Hj. Siti Aminah")).toBe("siti aminah");
    expect(nameSortKey("Ibu Rina")).toBe("rina");
  });

  it("tidak membuang kata yang kebetulan nama satu-satunya", () => {
    expect(nameSortKey("Bu")).toBe("bu");
    expect(nameSortKey("Ibu")).toBe("ibu");
  });

  it("gelar di belakang tetap ada dan nama biasa tidak berubah", () => {
    expect(nameSortKey("Budi Santoso, S.E.")).toContain("budi santoso");
    expect(nameSortKey("Hana")).toBe("hana");
  });

  it("mengabaikan aksen", () => {
    expect(nameSortKey("Éka")).toBe("eka");
  });
});

describe("nameInitial", () => {
  it("memakai huruf pertama setelah sapaan", () => {
    expect(nameInitial("Bapak Andi")).toBe("A");
    expect(nameInitial("Ibu Citra")).toBe("C");
  });
  it("angka atau simbol masuk bagian #", () => {
    expect(nameInitial("123 Studio")).toBe("#");
  });
});

describe("sortGuestsByName", () => {
  it("mengurutkan abaikan sapaan", () => {
    const sorted = sortGuestsByName([
      { name: "Ibu Citra" },
      { name: "Bapak Andi" },
      { name: "Budi" },
      { name: "Dr. Ahmad" },
    ]);
    expect(sorted.map((g) => g.name)).toEqual(["Dr. Ahmad", "Bapak Andi", "Budi", "Ibu Citra"]);
  });
});
