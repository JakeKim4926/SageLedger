import type { ReactNode } from "react";
import { Icon } from "../../../components/ui/Icon";

const chip = "inline-flex h-6 min-w-9 items-center justify-center rounded-sm px-1.5 text-caption";

function Item({ sample, label }: { sample: ReactNode; label: string }) {
  return (
    <li className="flex items-center gap-2">
      {sample}
      <span>{label}</span>
    </li>
  );
}

/** 범례: 표 보기와 회원별 보기는 표시 모양이 달라서 따로 (design/mockup/src/components/Legend.tsx) */
export function DepositLegend({ view }: { view: "table" | "members" }) {
  return (
    <ul aria-label="범례" className="flex flex-wrap gap-x-5 gap-y-2 text-caption text-fg-muted">
      {view === "table" ? (
        <>
          <Item sample={<span className={`${chip} text-fg`}>1/18</span>} label="낸 날짜" />
          <Item sample={<span className={`${chip} bg-warn-tint font-semibold text-warn`}>미납</span>} label="안 낸 달" />
          <Item sample={<span className={chip}>–</span>} label="가입 전·탈퇴 후" />
          <Item sample={<span className={`${chip} font-semibold text-gold`}>60,000</span>} label="회비와 다른 금액" />
          <Item sample={<span className={chip}>대기</span>} label="이번 달, 아직 미납 아님" />
          <Item sample={<span className={`${chip} border-x border-x-gold-line bg-gold-tint text-fg`}>나</span>} label="내 이름" />
        </>
      ) : (
        <>
          <Item sample={<span className={`${chip} text-fg`}><Icon name="check" size={16} /></span>} label="냈어요" />
          <Item sample={<span className={`${chip} font-semibold text-gold`}>6만</span>} label="회비와 다른 금액" />
          <Item sample={<span className={`${chip} bg-warn-tint font-semibold text-warn`}>미</span>} label="안 낸 달" />
          <Item sample={<span className={chip}>–</span>} label="가입 전·탈퇴 후" />
          <Item sample={<span className={`${chip} text-fg-muted`}><Icon name="circle" size={14} /></span>} label="이번 달, 아직 미납 아님" />
        </>
      )}
    </ul>
  );
}
