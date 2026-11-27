import { Icon } from "../../../components/ui/Icon";
import type { YearMonth } from "../../../../shared/contract";
import { yearMonthLabel } from "../../../../shared/time";

export interface MonthSelectProps {
  label: string;
  months: YearMonth[];
  value: YearMonth;
  onChange: (m: YearMonth) => void;
}

/** 직접 지정의 달 고르기: 보이는 글자 위에 투명한 기본 선택창 (design/mockup/src/screens/S5Stats.tsx MonthSelect) */
export function MonthSelect({ label, months, value, onChange }: MonthSelectProps) {
  return (
    // 선택창이 투명해서 키보드 포커스 테두리는 보이는 겉 영역에 그린다
    <label className="relative inline-flex min-h-(--sl-touch) items-center gap-1 rounded-pill border border-line-strong px-3 text-body font-semibold lg:min-h-10 has-[select:focus-visible]:outline-2 has-[select:focus-visible]:outline-offset-2 has-[select:focus-visible]:outline-gold">
      <span className="sr-only">{label}</span>
      <span aria-hidden="true">{value ? yearMonthLabel(value) : "–"}</span>
      <Icon name="chevron-down" size={16} className="text-fg-muted" />
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="absolute -inset-px cursor-pointer appearance-none text-input opacity-0"
      >
        {months.map((m) => (
          <option key={m} value={m}>
            {yearMonthLabel(m)}
          </option>
        ))}
      </select>
    </label>
  );
}
