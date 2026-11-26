import { useCallback, useState, type MouseEvent } from 'react'
import { ReferenceLine } from 'recharts'
import { useCanHover } from '../lib/direction'

/**
 * 차트 공통 조각 (S5). 색은 tokens.css 의 --color-chart-* 를 읽어 써요 (Recharts 는 SVG 속성에 색 값을 받아서).
 * 규칙: 선 2px, 점 지름 8px 이상 + 흰 테두리 2px, 막대 24px 이하·끝 4px 둥글게, 격자는 가로 실선 1px.
 */
export function chartColors() {
  const st = getComputedStyle(document.documentElement)
  const v = (n: string) => st.getPropertyValue(n).trim()
  return {
    gold: v('--color-chart-1'),
    ink: v('--color-chart-2'),
    gray: v('--color-chart-3'),
    silver: v('--color-chart-4'),
    grid: v('--color-chart-grid'),
    axis: v('--color-chart-axis'),
    label: v('--color-chart-label'),
    bg: v('--color-bg'),
    /** 수입 막대 테두리 굵기 (px) */
    markStroke: parseFloat(v('--sl-mark-stroke')) || 1.5,
  }
}

export const CHART_H = 220

/** 축 공통 설정 */
export function axisProps(colors: ReturnType<typeof chartColors>) {
  return {
    tick: { fill: colors.label, fontSize: 12 },
    tickLine: false,
    axisLine: { stroke: colors.axis },
  } as const
}

/**
 * 누르기: 마우스 기기는 바로 그 화면으로 이동, 터치 기기는 먼저 고르기만 해요
 * (툴팁을 보려고 누른 손가락이 화면을 넘겨 버리지 않게). 고른 값은 카드 아래 링크에 반영돼요.
 */
export function usePick<T>(initial: T, go: (v: T) => void): [T, (v: T | undefined) => void, boolean] {
  const canHover = useCanHover()
  const [picked, setPicked] = useState(initial)
  const pick = useCallback(
    (v: T | undefined) => {
      if (v === undefined) return
      if (canHover) go(v)
      else setPicked(v)
    },
    [canHover, go],
  )
  return [picked, pick, !canHover]
}

/**
 * 누른 위치의 칸 번호. Recharts 의 onClick 상태는 터치(탭)에서 비어 와서, 그리는 영역(clipPath)으로 직접 계산해요.
 * band = 막대 차트(칸 가운데), 아니면 선 차트(점 위치).
 */
export function indexAt(e: MouseEvent<HTMLElement>, n: number, band: boolean): number | undefined {
  const svg = e.currentTarget.querySelector('svg.recharts-surface')
  const clip = svg?.querySelector('clipPath rect')
  if (!svg || !clip || n === 0) return undefined
  const left = Number(clip.getAttribute('x'))
  const w = Number(clip.getAttribute('width'))
  const x = e.clientX - svg.getBoundingClientRect().left
  if (x < left - 12 || x > left + w + 12) return undefined
  const t = Math.min(Math.max((x - left) / w, 0), 1)
  return band ? Math.min(n - 1, Math.floor(t * n)) : n === 1 ? 0 : Math.round(t * (n - 1))
}

export interface TipRow {
  name: string
  value: string
  color?: string
  /** 범례와 같은 모양의 작은 표시. outline = 골드 테두리만 있는 빈 막대 */
  mark?: Mark
}

/** 툴팁: 값이 먼저·굵게, 이름은 뒤에 작게 (dataviz interaction.md) */
export function Tip({ title, rows, note }: { title: string; rows: TipRow[]; note?: string }) {
  return (
    <div className="pointer-events-none flex min-w-36 flex-col gap-1 rounded-md border border-line bg-bg px-3 py-2 text-caption shadow-overlay">
      <span className="font-semibold text-fg-muted">{title}</span>
      {rows.map((r) => (
        <span key={r.name} className="flex items-center gap-2">
          {r.color && <Key color={r.color} mark={r.mark ?? 'line'} />}
          <span className="text-body font-bold text-fg">{r.value}</span>
          <span className="text-fg-muted">{r.name}</span>
        </span>
      ))}
      {note && <span className="text-fg-muted">{note}</span>}
    </div>
  )
}

export type Mark = 'line' | 'bar' | 'outline'

export function Key({ color, mark }: { color: string; mark: Mark }) {
  if (mark === 'outline') return <span aria-hidden="true" className="inline-block size-2.5 shrink-0 rounded-key border-(length:--sl-mark-stroke) bg-bg" style={{ borderColor: color }} />
  return mark === 'line' ? (
    <span aria-hidden="true" className="inline-block h-0.5 w-3 shrink-0 rounded-full" style={{ background: color }} />
  ) : (
    <span aria-hidden="true" className="inline-block size-2.5 shrink-0 rounded-key" style={{ background: color }} />
  )
}

/** 범례 한 줄 (2개 이상 계열일 때) */
export function ChartLegend({ items }: { items: { name: string; color: string; mark: Mark }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-caption text-fg-muted">
      {items.map((i) => (
        <li key={i.name} className="flex items-center gap-1.5">
          <Key color={i.color} mark={i.mark} />
          {i.name}
        </li>
      ))}
    </ul>
  )
}

/** 터치 기기에서 고른 칸 표시 (마우스 기기는 누르면 바로 이동해서 필요 없어요) */
export function SelLine({ x, color, show }: { x: string | number; color: string; show: boolean }) {
  return show ? <ReferenceLine x={x} stroke={color} strokeWidth={1} ifOverflow="hidden" /> : null
}

/**
 * 수입 막대: 흰 바탕 + 골드 테두리만 (01-color 2.9 "막대 계열의 골드는 테두리만").
 * 선이 막대 안쪽에 들어오게 반 굵기만큼 줄여서, 위 모서리만 4px 둥글게 그려요.
 */
export function OutlineBar(props: { sw?: number } & Record<string, unknown>) {
  const { x, y, width, height, stroke, fill, sw = 1.5 } = props as unknown as { x: number; y: number; width: number; height: number; stroke: string; fill: string; sw?: number }
  if (!height || height <= 0 || !width) return <g />
  const l = x + sw / 2
  const t = y + sw / 2
  const w = Math.max(width - sw, 0)
  const h = Math.max(height - sw / 2, 0)
  const r = Math.min(4, w / 2, h) // --radius-mark
  const d = `M${l},${t + h} L${l},${t + r} Q${l},${t} ${l + r},${t} L${l + w - r},${t} Q${l + w},${t} ${l + w},${t + r} L${l + w},${t + h} Z`
  return <path d={d} fill={fill} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
}
