import type { ButtonHTMLAttributes } from "react";
import { Icon } from "./Icon";

export interface FilterChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  selected: boolean;
}

/** 필터 칩: 선택 = 차콜 테두리 + 골드 체크, 비선택 = 실버 테두리 (design/mockup/src/components/FilterChip.tsx) */
export function FilterChip({ selected, children, className = "", ...rest }: FilterChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      {...rest}
      className={`inline-flex min-h-11 items-center gap-1 rounded-pill border px-3.5 text-body transition-colors duration-(--sl-duration) lg:min-h-9 ${
        selected ? "border-ink pl-2.5 font-semibold text-fg" : "border-line-strong text-fg-muted hover:border-control hover:text-fg"
      } disabled:border-line disabled:text-fg-subtle ${className}`}
    >
      {selected && <Icon name="check" size={16} className="text-gold" />}
      {children}
    </button>
  );
}
