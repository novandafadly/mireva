import type { Metadata, Viewport } from "next";
import { DM_Mono, Instrument_Serif, Plus_Jakarta_Sans } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { PwaProvider } from "@/components/pwa-provider";
import { brand } from "@/config/brand";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta" });
const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-instrument-serif",
});
const dmMono = DM_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-dm-mono" });

function resolveMetadataBase(): URL | undefined {
  const raw = process.env.NEXT_PUBLIC_SITE_URL;
  if (!raw) return undefined;
  try {
    return new URL(raw);
  } catch {
    return undefined;
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  const description = t("description");
  return {
    metadataBase: resolveMetadataBase(),
    title: { default: brand.name, template: `%s | ${brand.name}` },
    description,
    applicationName: brand.name,
    openGraph: {
      type: "website",
      locale: "id_ID",
      siteName: brand.name,
      title: brand.name,
      description,
    },
    twitter: {
      card: "summary_large_image",
      title: brand.name,
      description,
    },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#2E0B22",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const locale = await getLocale();
  return (
    <html
      lang={locale}
      className={`h-full font-sans antialiased ${jakarta.variable} ${instrumentSerif.variable} ${dmMono.variable}`}
    >
      <body className="flex min-h-full flex-col">
        <PwaProvider>
          <NextIntlClientProvider>{children}</NextIntlClientProvider>
        </PwaProvider>
      </body>
    </html>
  );
}
