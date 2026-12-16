import { TEMPLATE_KEYS, type TemplateKey } from "./index";

/**
 * Template untuk halaman pratinjau pemilik. Parameter `?template=` hanya mengganti tampilan
 * sementara; tidak ada yang disimpan, sehingga template premium aman dicoba sebelum membayar.
 */
export function resolvePreviewTemplate(
  raw: string | string[] | undefined,
  savedKey: TemplateKey,
): { key: TemplateKey; isTrial: boolean } {
  const candidate = typeof raw === "string" ? raw : "";
  const key = (TEMPLATE_KEYS as readonly string[]).includes(candidate)
    ? (candidate as TemplateKey)
    : savedKey;
  return { key, isTrial: key !== savedKey };
}
