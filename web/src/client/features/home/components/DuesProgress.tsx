import { Section } from "../../../components/ui/Section";
import type { Bundle } from "../../../../shared/contract";
import { thisMonthStat } from "../home";

/** 이번 달 회비 납부 진행 (PC 가 센 members_due·members_paid 그대로, design/mockup/src/screens/S2Home.tsx) */
export function DuesProgress({ bundle }: { bundle: Bundle }) {
  const stat = thisMonthStat(bundle);
  const paid = stat?.members_paid ?? 0;
  const total = stat?.members_due ?? 0;
  return (
    <Section title="이번 달 회비">
      <div className="flex flex-col gap-2">
        <p className="text-amount">
          {total}명 중 {paid}명이 냈어요
        </p>
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={paid}
          aria-label="이번 달 회비"
          className="h-1.5 overflow-hidden rounded-full bg-line"
        >
          <div className="h-full rounded-full bg-ink" style={{ width: `${total ? (paid / total) * 100 : 0}%` }} />
        </div>
      </div>
    </Section>
  );
}
