"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { removeMember, type MemberActionState } from "./actions";

/** Mengeluarkan owner kedua saat wedding memiliki lebih dari satu owner. */
export function RemoveOwnerButton({
  weddingId,
  memberId,
  name,
}: {
  weddingId: string;
  memberId: string;
  name: string;
}) {
  const t = useTranslations("members");
  const [state, action, pending] = useActionState<MemberActionState>(
    removeMember.bind(null, weddingId, memberId),
    {},
  );

  return (
    <div className="flex flex-col gap-2">
      <form
        action={action}
        onSubmit={(event) => {
          if (!window.confirm(t("removeConfirm", { name }))) event.preventDefault();
        }}
      >
        <Button type="submit" variant="destructive" disabled={pending}>
          {t("remove")}
        </Button>
      </form>
      {state.error ? (
        <p role="alert" className="font-semibold text-soon">
          {t(`errors.${state.error}`)}
        </p>
      ) : null}
    </div>
  );
}
