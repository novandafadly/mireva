import type { MetadataRoute } from "next";
import { brand } from "@/config/brand";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: brand.name,
    short_name: brand.name,
    description:
      brand.tagline || "Perencanaan pernikahan, undangan digital, RSVP, dan check-in hari H.",
    start_url: "/app",
    display: "standalone",
    background_color: "#FAF7F2",
    theme_color: "#2E5A44",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
