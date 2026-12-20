import type { ReactNode } from "react";
import type { PublicInvitationData } from "@/features/invitation/queries";
import type { InvitationTemplate } from "../templates";

/** Props yang diterima setiap layout template (satu `view.tsx` per template). */
export type TemplateViewProps = {
  invitation: PublicInvitationData;
  /** Token template setelah override tema pemilik (warna dan font). */
  template: InvitationTemplate;
  /** Nama tamu dari `?to=` (null bila tidak ada atau tidak valid). */
  guestName: string | null;
  /** Form RSVP personal tamu; hanya ada bila `?to=` valid. */
  guestSlot?: ReactNode;
  isPreview: boolean;
  /** Menampilkan sampul pembuka saat mode pratinjau tanpa mengubah landmark <main>. */
  previewCover?: boolean;
};
