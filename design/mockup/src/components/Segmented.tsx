interface Option<T extends string> {
  value: T
  label: string
}

interface Props<T extends string> {
  label: string
  options: Option<T>[]
  value: T
  onChange: (v: T) => void
  className?: string
}

/** 세그먼트: 선택 = 차콜 바탕 + 흰 글자 (2.3). A는 알약, B는 각진 모양 — 모서리 토큰으로만 달라져요. */
export function Segmented<T extends string>({ label, options, value, onChange, className = '' }: Props<T>) {
  return (
    <div role="group" aria-label={label} className={`inline-flex rounded-pill border border-line-strong p-0.5 ${className}`}>
      {options.map((o) => {
        const selected = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(o.value)}
            className={`min-h-11 rounded-pill px-4 lg:min-h-10 text-body transition-colors duration-(--sl-duration) ${
              selected ? 'bg-ink font-semibold text-on-ink' : 'text-fg-muted hover:text-fg'
            }`}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
