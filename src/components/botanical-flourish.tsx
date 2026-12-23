import { cn } from "@/lib/utils";

/**
 * Ornamen garis botani tipis dekoratif untuk kartu plum gelap (D-042).
 * Selalu memakai currentColor dan aria-hidden agar ringan serta tidak mengganggu pembaca layar.
 */
export function BotanicalFlourish({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 220 170"
      fill="none"
      aria-hidden="true"
      className={cn("pointer-events-none select-none", className)}
    >
      <path
        d="M210 165C178 134 152 104 128 66C114 44 102 28 84 14"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        opacity="0.48"
      />
      <path
        d="M170 124C144 124 122 110 112 92C134 90 156 102 170 124Z"
        stroke="currentColor"
        strokeWidth="1.1"
        opacity="0.4"
      />
      <path
        d="M174 126C174 100 186 78 206 68C206 94 194 114 174 126Z"
        stroke="currentColor"
        strokeWidth="1.1"
        opacity="0.4"
      />
      <path
        d="M136 80C110 82 88 70 76 52C98 48 122 60 136 80Z"
        stroke="currentColor"
        strokeWidth="1.1"
        opacity="0.4"
      />
      <path
        d="M142 84C146 56 160 36 184 26C180 54 166 72 142 84Z"
        stroke="currentColor"
        strokeWidth="1.1"
        opacity="0.38"
      />
      <g transform="translate(86 58)" stroke="currentColor" strokeWidth="1" opacity="0.52">
        <ellipse cx="0" cy="-14" rx="5.5" ry="10" transform="rotate(0)" />
        <ellipse cx="0" cy="-14" rx="5.5" ry="10" transform="rotate(72)" />
        <ellipse cx="0" cy="-14" rx="5.5" ry="10" transform="rotate(144)" />
        <ellipse cx="0" cy="-14" rx="5.5" ry="10" transform="rotate(216)" />
        <ellipse cx="0" cy="-14" rx="5.5" ry="10" transform="rotate(288)" />
        <circle cx="0" cy="0" r="3.2" fill="currentColor" opacity="0.4" />
      </g>
      <g
        transform="translate(152 108) scale(0.85)"
        stroke="currentColor"
        strokeWidth="1"
        opacity="0.48"
      >
        <ellipse cx="0" cy="-14" rx="5.5" ry="10" transform="rotate(18)" />
        <ellipse cx="0" cy="-14" rx="5.5" ry="10" transform="rotate(90)" />
        <ellipse cx="0" cy="-14" rx="5.5" ry="10" transform="rotate(162)" />
        <ellipse cx="0" cy="-14" rx="5.5" ry="10" transform="rotate(234)" />
        <ellipse cx="0" cy="-14" rx="5.5" ry="10" transform="rotate(306)" />
        <circle cx="0" cy="0" r="3.2" fill="currentColor" opacity="0.4" />
      </g>
      <path
        d="M54 162C84 140 112 134 148 136"
        stroke="currentColor"
        strokeWidth="1.1"
        strokeLinecap="round"
        opacity="0.34"
      />
      <path
        d="M96 144C82 126 62 118 42 122C56 138 74 146 96 144Z"
        stroke="currentColor"
        strokeWidth="1"
        opacity="0.36"
      />
    </svg>
  );
}
