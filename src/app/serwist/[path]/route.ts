import { createSerwistRoute } from "@serwist/turbopack";

// Hanya ekspor generateStaticParams & GET agar kompatibel dengan Next.js 16 cacheComponents.
const route = createSerwistRoute({
  swSrc: "src/app/sw.ts",
  useNativeEsbuild: true,
});

export const { generateStaticParams, GET } = route;
