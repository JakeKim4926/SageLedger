// 차트 공통 설정 (design/mockup/src/components/Chart.tsx). Recharts 는 SVG 속성에 색 값을 받아서 tokens.css 의 변수를 읽어 쓴다.
// 규칙: 선 2px, 점 지름 8px 이상 + 흰 테두리 2px, 막대 끝 4px 둥글게, 격자는 가로 실선 1px.

import type { MouseEvent } from "react";

export interface ChartColors {
  gold: string;
  ink: string;
  gray: string;
  silver: string;
  grid: string;
  axis: string;
  label: string;
  bg: string;
  /** 수입 막대 테두리 굵기 (px) */
  markStroke: number;
  /** 축·라벨 글자 크기 (px, --text-caption) */
  fontSize: number;
  /** 막대 끝 둥글기 (px, --radius-mark) */
  radius: number;
}

export function chartColors(): ChartColors {
  const st = getComputedStyle(document.documentElement);
  const v = (n: string) => st.getPropertyValue(n).trim();
  return {
    gold: v("--color-chart-1"),
    ink: v("--color-chart-2"),
    gray: v("--color-chart-3"),
    silver: v("--color-chart-4"),
    grid: v("--color-chart-grid"),
    axis: v("--color-chart-axis"),
    label: v("--color-chart-label"),
    bg: v("--color-bg"),
    markStroke: parseFloat(v("--sl-mark-stroke")) || 1.5,
    fontSize: parseFloat(v("--text-caption")) * parseFloat(st.fontSize) || 12,
    radius: parseFloat(v("--radius-mark")) || 4,
  };
}

/** 차트 높이 (Recharts 는 숫자를 받는다) */
export const CHART_H = 220;

/** 축 공통 설정 */
export function axisProps(colors: ChartColors) {
  return {
    tick: { fill: colors.label, fontSize: colors.fontSize },
    tickLine: false,
    axisLine: { stroke: colors.axis },
  } as const;
}

/**
 * 누른 위치의 칸 번호. Recharts 의 onClick 상태는 터치(탭)에서 비어 와서, 그리는 영역(clipPath)으로 직접 계산한다.
 * band = 막대 차트(칸 가운데), 아니면 선 차트(점 위치).
 */
export function indexAt(e: MouseEvent<HTMLElement>, n: number, band: boolean): number | undefined {
  const svg = e.currentTarget.querySelector("svg.recharts-surface");
  const clip = svg?.querySelector("clipPath rect");
  if (!svg || !clip || n === 0) return undefined;
  const left = Number(clip.getAttribute("x"));
  const w = Number(clip.getAttribute("width"));
  const x = e.clientX - svg.getBoundingClientRect().left;
  if (x < left - 12 || x > left + w + 12) return undefined;
  const t = Math.min(Math.max((x - left) / w, 0), 1);
  return band ? Math.min(n - 1, Math.floor(t * n)) : n === 1 ? 0 : Math.round(t * (n - 1));
}
