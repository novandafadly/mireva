import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

/** Judul kartu yang menuju halaman lengkapnya: judul serif dan panah. */
export function CardTitleLink({
  href,
  label,
  children,
}: {
  href: string;
  label: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-label={label}
      className="-my-1 flex min-h-11 items-center gap-1 self-start"
    >
      <h2 className="font-heading text-lg leading-snug font-extrabold">{children}</h2>
      <ChevronRight aria-hidden="true" className="size-4 text-muted-foreground" />
    </Link>
  );
}
