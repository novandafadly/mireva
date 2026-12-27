import { useTranslations } from "next-intl";
import { fieldClass } from "@/components/form-styles";
import { permissionHintKey } from "./permission-hints";
import { ACCESS_LEVELS, PHASE_ONE_MODULE_KEYS, type Permissions } from "./schema";

/** Satu pilihan izin per modul. Nama kolom: `perm_<modul>`. */
export function PermissionFields({
  idPrefix,
  defaults = {},
  disabled = false,
}: {
  idPrefix: string;
  defaults?: Permissions;
  disabled?: boolean;
}) {
  const t = useTranslations("members");
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {PHASE_ONE_MODULE_KEYS.map((key) => {
        const id = `${idPrefix}-${key}`;
        const hintKey = permissionHintKey(key);
        const hintId = `${id}-hint`;
        return (
          <div key={key} className="flex flex-col gap-1.5">
            <label htmlFor={id} className="text-sm font-medium">
              {t(`modules.${key}`)}
            </label>
            <select
              id={id}
              aria-describedby={hintKey ? hintId : undefined}
              name={`perm_${key}`}
              defaultValue={defaults[key] ?? "none"}
              disabled={disabled}
              className={`${fieldClass} h-12`}
            >
              {ACCESS_LEVELS.map((level) => (
                <option key={level} value={level}>
                  {t(`levels.${level}`)}
                </option>
              ))}
            </select>
            {hintKey ? (
              <p id={hintId} className="text-xs text-muted-foreground">
                {t(`hints.${hintKey}`)}
              </p>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
