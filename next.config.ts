import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

function storageRemotePatterns(): NonNullable<NextConfig["images"]>["remotePatterns"] {
  const patterns: NonNullable<NextConfig["images"]>["remotePatterns"] = [];
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (rawUrl) {
    try {
      const parsed = new URL(rawUrl);
      patterns.push({
        protocol: parsed.protocol === "http:" ? "http" : "https",
        hostname: parsed.hostname,
        ...(parsed.port ? { port: parsed.port } : {}),
        pathname: "/storage/v1/object/public/**",
      });
    } catch {
      // Abaikan URL env yang belum lengkap saat build statis.
    }
  }
  return patterns;
}

const CSP_REPORT_ONLY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com",
  "frame-src https://challenges.cloudflare.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https: wss:",
  "worker-src 'self'",
  "manifest-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

// Direktif yang aman diberlakukan tanpa nonce. `script-src`/`style-src` masih Report-Only
// sampai nonce per-request siap, karena `unsafe-inline` dibutuhkan inline script Next.js.
const CSP_ENFORCED = [
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
  "form-action 'self'",
].join("; ");

const GLOBAL_SECURITY_HEADERS = [
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Content-Security-Policy", value: CSP_ENFORCED },
  { key: "Content-Security-Policy-Report-Only", value: CSP_REPORT_ONLY },
];

const NOINDEX_HEADER = { key: "X-Robots-Tag", value: "noindex, nofollow" };

const nextConfig: NextConfig = {
  // Image Docker kecil untuk server sendiri (lihat infra/app/).
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  serverExternalPackages: ["esbuild", "exceljs"],
  images: {
    remotePatterns: storageRemotePatterns(),
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: GLOBAL_SECURITY_HEADERS,
      },
      {
        // Link undangan memuat token tamu: jangan bocor lewat referrer atau mesin pencari.
        source: "/u/:path*",
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }, NOINDEX_HEADER],
      },
      {
        // Crew PWA membutuhkan kamera untuk scan QR; tetap noindex dan jangan bocor referrer.
        source: "/crew/:path*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
          NOINDEX_HEADER,
        ],
      },
      {
        source: "/gabung/:path*",
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }, NOINDEX_HEADER],
      },
      {
        source: "/layar/:path*",
        headers: [NOINDEX_HEADER],
      },
      {
        source: "/app/:path*",
        headers: [NOINDEX_HEADER],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
