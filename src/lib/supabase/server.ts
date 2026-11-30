import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { publicEnv } from "@/lib/env";

/**
 * Klien Supabase dengan sesi pengguna (D-003). RLS berlaku penuh.
 * Buat klien baru di setiap request, jangan dibagikan antar request.
 */
export async function createClient() {
  const env = publicEnv();
  const cookieStore = await cookies();
  // Membuat klien ini sudah membaca jam: createServerClient memasang
  // onAuthStateChange, lalu auth-js membandingkan masa berlaku sesi dengan
  // Date.now() di latar belakang. Cache Components melarang itu saat prerender,
  // termasuk runtime prefetch. io() menghentikan prerender di sini dan langsung
  // selesai pada request biasa, server action, dan route handler.
  // Harus sesudah cookies(): bila prerender saat build berhenti sebelum
  // menyentuh cookies, Next menganggap shell route tidak bergantung pada sesi
  // dan router berhenti melakukan runtime prefetch.
  await io();

  return createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // Server Component tidak bisa menulis cookie. Penyegaran sesi
            // ditangani proxy (ditambahkan bersama modul auth).
          }
        },
      },
    },
  );
}
