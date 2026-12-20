import type { ComponentType, ReactNode } from "react";
import type { PublicInvitationData } from "@/features/invitation/queries";
import type { TemplateViewProps } from "./shared/types";
import { getInvitationTemplate, type TemplateKey } from "./templates";
import { applyThemeOverride } from "./templates/theme";

type ViewModule = { default: ComponentType<TemplateViewProps> };

/**
 * Setiap template punya layout sendiri di `src/invitation/<key>/view.tsx`. Dimuat dinamis
 * supaya CSS dan font sebuah template hanya ikut halaman yang memakainya.
 */
const VIEW_LOADERS: Record<TemplateKey, () => Promise<ViewModule>> = {
  "kertas-klasik": () => import("./kertas-klasik/view"),
  "daun-botani": () => import("./daun-botani/view"),
  "senja-terakota": () => import("./senja-terakota/view"),
  "minimalis-modern": () => import("./minimalis-modern/view"),
  "adat-anggun": () => import("./adat-anggun/view"),
  "sinema-hangat": () => import("./sinema-hangat/view"),
};

/**
 * Pintu masuk renderer undangan publik & pratinjau. Slot tamu personal disisipkan lewat
 * `guestSlot`; `guestName` dipakai cover pembuka pada template yang punya cover.
 */
export async function InvitationView({
  invitation,
  guestSlot,
  guestName = null,
  isPreview = false,
  previewCover = false,
}: {
  invitation: PublicInvitationData;
  guestSlot?: ReactNode;
  guestName?: string | null;
  isPreview?: boolean;
  previewCover?: boolean;
}) {
  const template = applyThemeOverride(
    getInvitationTemplate(invitation.templateKey),
    invitation.theme,
  );
  const { default: View } = await VIEW_LOADERS[template.key]();
  return (
    <View
      invitation={invitation}
      template={template}
      guestName={guestName}
      guestSlot={guestSlot}
      isPreview={isPreview}
      previewCover={previewCover}
    />
  );
}
