import { describe, expect, it } from "vitest";
import { buildShareMetadata } from "./share-metadata";

const base = {
  slug: "rina-dimas",
  displayName: "Rina & Dimas",
  partnerAName: "Rina",
  partnerBName: "Dimas",
  dateStart: "2027-06-12",
  timezone: "Asia/Jakarta",
};

describe("buildShareMetadata", () => {
  it("judul memuat nama mempelai dan deskripsi memuat tanggal panjang", () => {
    const meta = buildShareMetadata(base, "https://contoh.id", "Situs Uji");
    expect(meta.title).toBe("Undangan Pernikahan Rina & Dimas");
    expect(meta.description).toBe("Rina & Dimas mengundang Anda pada 12 Juni 2027.");
    expect(meta.openGraph).toMatchObject({
      type: "website",
      locale: "id_ID",
      siteName: "Situs Uji",
      url: "https://contoh.id/u/rina-dimas",
      title: "Undangan Pernikahan Rina & Dimas",
    });
  });

  it("tanpa tanggal, deskripsi tidak menyebut tanggal", () => {
    const meta = buildShareMetadata({ ...base, dateStart: null }, "https://contoh.id", "Situs Uji");
    expect(meta.description).toBe("Rina & Dimas mengundang Anda ke hari pernikahan mereka.");
  });

  it("tetap noindex agar undangan tidak masuk mesin pencari", () => {
    const meta = buildShareMetadata(base, "https://contoh.id", "Situs Uji");
    expect(meta.robots).toEqual({ index: false, follow: false });
  });

  it("tanpa URL dasar, url Open Graph dihilangkan", () => {
    const meta = buildShareMetadata(base, null, "Situs Uji");
    expect(meta.openGraph).not.toHaveProperty("url");
  });

  it("slug dengan karakter khusus di-encode di URL", () => {
    const meta = buildShareMetadata({ ...base, slug: "a b" }, "https://contoh.id", "Situs Uji");
    expect(meta.openGraph?.url).toBe("https://contoh.id/u/a%20b");
  });
});
