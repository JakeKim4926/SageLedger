import type { ReactNode } from "react";
import { formatManwon } from "../../../../shared/money";
import { feeShape } from "../deposits";
import { DuesMark, WaitingMark } from "./DuesMark";

const chip = "inline-flex h-6 min-w-9 items-center justify-center rounded-sm px-1.5 text-caption";
const mark = "inline-flex w-7.5 justify-center";

function Item({ sample, label }: { sample: ReactNode; label: string }) {
  return (
    <li className="flex items-center gap-2">
      {sample}
      <span>{label}</span>
    </li>
  );
}

/** 회원별 보기 범례의 한 줄: 묶음 이름 + 견본들 */
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-x-5 gap-y-2">
      <span className="w-16 font-bold text-fg">{title}</span>
      <ul className="contents">{children}</ul>
    </li>
  );
}

export interface DepositLegendProps {
  view: "table" | "members";
  /** 모임의 회비 종류 (큰 금액부터, feeTiers). 회원별 보기 회비 견본용 */
  tiers: number[];
}

/** 범례: 표 보기와 회원별 보기는 표시 모양이 달라서 따로 (design/mockup/src/components/Legend.tsx) */
export function DepositLegend({ view, tiers }: DepositLegendProps) {
  if (view === "table")
    return (
      <ul aria-label="범례" className="flex flex-wrap gap-x-5 gap-y-2 text-caption text-fg-muted">
        <Item sample={<span className={`${chip} text-fg`}>1/18</span>} label="낸 날짜" />
        <Item sample={<span className={`${chip} bg-warn-tint font-semibold text-warn`}>미납</span>} label="안 낸 달" />
        <Item sample={<span className={chip}>–</span>} label="가입 전·탈퇴 후" />
        <Item sample={<span className={`${chip} font-semibold text-gold`}>60,000</span>} label="회비와 다른 금액" />
        <Item sample={<span className={chip}>대기</span>} label="이번 달, 아직 미납 아님" />
        <Item sample={<span className={`${chip} border-x border-x-gold-line bg-gold-tint text-fg`}>나</span>} label="내 이름 · 머리나 칸을 누르면 바뀌어요" />
      </ul>
    );
  const top = tiers[0] ?? 0;
  const shape = feeShape(tiers, top);
  return (
    <ul aria-label="범례" className="flex flex-col gap-2.5 text-caption text-fg-muted">
      <Group title="회비">
        {tiers.map((t) => (
          <Item key={t} sample={<span className={mark}><DuesMark shape={feeShape(tiers, t)} amount={t} timing="on_time" /></span>} label={`월 ${formatManwon(t)}`} />
        ))}
      </Group>
      <Group title="납부 시점">
        <Item sample={<span className={mark}><DuesMark shape={shape} amount={top} timing="on_time" /></span>} label="정상" />
        <Item sample={<span className={mark}><DuesMark shape={shape} amount={top} timing="early" /></span>} label="선납" />
        <Item sample={<span className={mark}><DuesMark shape={shape} amount={top} timing="late" /></span>} label="지연" />
        <Item sample={<span className={mark}><DuesMark shape={shape} amount={top} timing={null} /></span>} label="모름 (예전 기록)" />
      </Group>
      <Group title="그 밖">
        <Item sample={<span className={`${mark} font-bold text-gold`}>6만</span>} label="회비와 다른 금액" />
        <Item sample={<span className="inline-flex size-5 items-center justify-center rounded-sm bg-warn-tint font-semibold text-warn">미</span>} label="미납" />
        <Item sample={<span className={`${mark} text-fg-muted`}>–</span>} label="가입 전·탈퇴 후" />
        <Item sample={<span className={mark}><WaitingMark /></span>} label="이번 달 대기" />
        <Item sample={<span className="inline-block h-4 w-5 border border-dashed border-line" />} label="아직 안 온 달" />
        <Item sample={<span className="rounded-pill border border-gold-line bg-gold-tint px-2 text-fg">나</span>} label="내 이름" />
      </Group>
    </ul>
  );
}
