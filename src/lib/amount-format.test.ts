import { describe, expect, it } from "vitest";
import { parseRupiah } from "./money";
import { caretAfterFormat, formatAmountTyping, sameAmount } from "./amount-format";

describe("formatAmountTyping", () => {
  it("menambah titik ribuan saat mengetik", () => {
    expect(formatAmountTyping("1")).toBe("1");
    expect(formatAmountTyping("1500")).toBe("1.500");
    expect(formatAmountTyping("1500000")).toBe("1.500.000");
    expect(formatAmountTyping("1.5000")).toBe("15.000");
  });

  it("membuang nol di depan dan memahami awalan Rp", () => {
    expect(formatAmountTyping("0500")).toBe("500");
    expect(formatAmountTyping("Rp 2500000")).toBe("2.500.000");
    expect(formatAmountTyping("0")).toBe("0");
  });

  it("kosong tetap kosong dan isian bukan angka dibiarkan", () => {
    expect(formatAmountTyping("")).toBe("");
    expect(formatAmountTyping("abc")).toBe("abc");
    expect(formatAmountTyping("1,5jt")).toBe("1,5jt");
    expect(formatAmountTyping("1.500.000,50")).toBe("1.500.000,50");
  });

  it("nilai yang dibaca server sama sebelum dan sesudah penataan", () => {
    for (const raw of ["1", "999", "1000", "1500000", "250000000", "1.500.000", "Rp 750000"]) {
      const formatted = formatAmountTyping(raw);
      expect(parseRupiah(formatted)).toBe(parseRupiah(raw));
      expect(sameAmount(raw, formatted)).toBe(true);
    }
  });

  it("hasil penataan selalu sah untuk parseRupiah", () => {
    expect(parseRupiah(formatAmountTyping("12345678"))).toBe(12_345_678);
  });
});

describe("caretAfterFormat", () => {
  it("menjaga kursor di antara angka yang sama saat titik ditambahkan", () => {
    // "1500|" menjadi "1.500|"
    expect(caretAfterFormat("1500", 4, "1.500")).toBe(5);
    // "15|00" menjadi "1.5|00"
    expect(caretAfterFormat("1500", 2, "1.500")).toBe(3);
  });
  it("kursor di awal tetap di awal", () => {
    expect(caretAfterFormat("1500", 0, "1.500")).toBe(0);
  });
});
