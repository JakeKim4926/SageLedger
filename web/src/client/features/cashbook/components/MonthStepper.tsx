import { Icon } from "../../../components/ui/Icon";
import type { YearMonth } from "../../../../shared/contract";
import { yearMonthLabel } from "../../../../shared/time";

export interface MonthStepperProps {
  months: YearMonth[];
  value: YearMonth;
  onChange: (month: YearMonth) => void;
}

const btn =
  "inline-flex size-(--sl-touch) shrink-0 items-center justify-center rounded-md text-fg hover:bg-transparent hover:text-ink-hover disabled:text-fg-subtle lg:size-10";

/** 달 고르기: ‹ 2026년 11월 › — 가운데 글자를 누르면 기기 기본 목록(폰은 휠) (design/mockup/src/screens/S4Ledger.tsx) */
export function MonthStepper({ months, value, onChange }: MonthStepperProps) {
  const idx = months.indexOf(value);
  const step = (d: number) => onChange(months[idx + d] ?? value);
  return (
    <div className="flex items-center rounded-pill border border-line-strong">
      <button type="button" className={btn} aria-label="이전 달" disabled={idx <= 0} onClick={() => step(-1)}>
        <Icon name="chevron-left" size={20} />
      </button>
      {/* 선택창이 투명해서 키보드 포커스 테두리는 보이는 겉 영역에 그린다 */}
      <label className="relative inline-flex min-h-(--sl-touch) items-center gap-1 rounded-md px-1 text-body font-semibold lg:min-h-10 has-[select:focus-visible]:outline-2 has-[select:focus-visible]:outline-offset-2 has-[select:focus-visible]:outline-gold">
        <span aria-hidden="true">{yearMonthLabel(value)}</span>
        <Icon name="chevron-down" size={16} className="text-fg-muted" />
        {/* 보이는 글자 위에 투명한 기본 선택창을 겹친다 (글자 16px: iOS 확대 방지) */}
        <select
          aria-label="달 고르기"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="absolute inset-0 cursor-pointer appearance-none text-input opacity-0"
        >
          {[...months].reverse().map((m) => (
            <option key={m} value={m}>
              {yearMonthLabel(m)}
            </option>
          ))}
        </select>
      </label>
      <button type="button" className={btn} aria-label="다음 달" disabled={idx === months.length - 1} onClick={() => step(1)}>
        <Icon name="chevron-right" size={20} />
      </button>
    </div>
  );
}
