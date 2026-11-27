export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

export interface SegmentedProps<T extends string> {
  label: string;
  options: SegmentedOption<T>[];
  value: T;
  onChange: (v: T) => void;
  className?: string;
}

/** 세그먼트: 선택 = 차콜 바탕 + 흰 글자, 알약 모양 (design/mockup/src/components/Segmented.tsx) */
export function Segmented<T extends string>({ label, options, value, onChange, className = "" }: SegmentedProps<T>) {
  return (
    <div role="group" aria-label={label} className={`inline-flex rounded-pill border border-line-strong p-0.5 ${className}`}>
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(o.value)}
            className={`min-h-11 rounded-pill px-4 text-body transition-colors duration-(--sl-duration) lg:min-h-10 ${
              selected ? "bg-ink font-semibold text-on-ink" : "text-fg-muted hover:text-fg"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
