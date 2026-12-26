import { Suspense, type ComponentProps } from "react";
import { connection } from "next/server";
import { getTurnstileSiteKey } from "@/lib/turnstile";
import { AuthForm } from "./auth-form";

async function Resolved(props: Omit<ComponentProps<typeof AuthForm>, "turnstileSiteKey">) {
  // Kunci situs dibaca dari env container saat jalan, bukan saat build.
  await connection();
  return <AuthForm {...props} turnstileSiteKey={getTurnstileSiteKey()} />;
}

/** AuthForm dengan widget Turnstile yang hanya aktif bila kunci situs diisi di server. */
export function AuthFormWithCaptcha(
  props: Omit<ComponentProps<typeof AuthForm>, "turnstileSiteKey">,
) {
  return (
    <Suspense fallback={null}>
      <Resolved {...props} />
    </Suspense>
  );
}
