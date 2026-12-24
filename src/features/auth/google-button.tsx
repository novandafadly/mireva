import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { signInWithGoogle } from "./actions";

export async function GoogleButton({ nextPath }: { nextPath: string }) {
  const t = await getTranslations("auth");
  return (
    <div className="flex flex-col gap-2">
      <form action={signInWithGoogle}>
        <input type="hidden" name="lanjut" value={nextPath} />
        <Button type="submit" variant="outline" className="w-full">
          {t("google")}
        </Button>
      </form>
      <p className="text-center text-xs leading-relaxed text-muted-foreground">
        Membuka dari WhatsApp atau Instagram? Ketuk ikon menu (⋮) lalu pilih buka di browser agar
        masuk Google lancar.
      </p>
    </div>
  );
}
