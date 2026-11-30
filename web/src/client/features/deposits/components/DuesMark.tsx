import type { FeeShape, Timing } from "../deposits";

export interface DuesMarkProps {
  shape: FeeShape;
  amount: number;
  timing: Timing;
}

/**
 * 회원별 보기 기호 (design/mockup/src/components/DuesMark.tsx): 원을 채운 정도 = 그 달 회비, 원에 붙은 꼬리 = 납부 시점.
 * 꽉 찬 원 = 큰 회비, 아래 반만 찬 원 = 작은 회비 (회비가 3가지 이상인 모임은 원 안에 만원 단위 숫자).
 * 꼬리 없음 = 정상, 왼쪽(앞 달 쪽) = 선납, 오른쪽(뒤 달 쪽) = 지연. 시점을 모르면 같은 원을 흐린 회색으로.
 * 그림만 그린다 — 읽는 문구는 감싸는 칸의 aria-label 이 맡는다. SVG 좌표 숫자는 시안 값.
 */
export function DuesMark({ shape, amount, timing }: DuesMarkProps) {
  const r = shape === "full" ? 6.35 : shape === "half" ? 5.6 : 8;
  const tail = timing === "early" ? (shape === "number" ? -0.5 : 1.9) : timing === "late" ? (shape === "number" ? 25 : 22.6) : null;
  const man = amount / 10000;
  return (
    <svg aria-hidden="true" viewBox="0 0 30 22" className={`block h-auto w-full max-w-7.5 overflow-visible ${timing === null ? "text-fg-subtle" : "text-fg"}`}>
      {shape === "full" && <circle cx="15" cy="11" r={r} fill="currentColor" />}
      {shape === "half" && (
        <>
          <circle cx="15" cy="11" r={r} className="fill-bg" stroke="currentColor" strokeWidth="1.5" />
          <path d="M9.4 11a5.6 5.6 0 0 0 11.2 0z" fill="currentColor" />
        </>
      )}
      {shape === "number" && (
        <>
          <circle cx="15" cy="11" r={r} className="fill-bg" stroke="currentColor" strokeWidth="1.4" />
          <text x="15" y="14.6" textAnchor="middle" fontSize={Number.isInteger(man) ? 10 : 9} className="font-bold" fill="currentColor">
            {man}
          </text>
        </>
      )}
      {tail !== null && <path d={`M${tail} 11h5.5`} stroke="currentColor" strokeWidth="2" strokeLinecap="round" />}
    </svg>
  );
}

/** 이번 달 입금 대기: 점선 빈 원 (아직 미납 아님) */
export function WaitingMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 30 22" className="block h-auto w-full max-w-7.5 text-fg-subtle">
      <circle cx="15" cy="11" r="5.6" fill="none" stroke="currentColor" strokeWidth="1.4" strokeDasharray="2.2 2" />
    </svg>
  );
}
