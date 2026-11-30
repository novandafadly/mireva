import { Suspense } from "react";
import { PageLoading } from "@/components/page-loading";

export default function AppLayout({ children }: LayoutProps<"/app">) {
  return <Suspense fallback={<PageLoading />}>{children}</Suspense>;
}
