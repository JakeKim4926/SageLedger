import { Section } from "../../../components/ui/Section";
import type { Bundle } from "../../../../shared/contract";
import { duesView } from "../home";

/** 그 달 회비 납부 진행 (PC 가 센 members_due·members_paid 그대로, design/mockup/src/screens/S2Home.tsx) */
export function DuesProgress({ bundle }: { bundle: Bundle }) {
  const v = duesView(bundle);
  const title = `${v.monthLabel} 회비`;
  return (
    <Section title={title}>
      {v.kind === "empty" ? (
        <p className="text-body text-fg-muted">아직 회비 기록이 없어요</p>
      ) : v.kind === "nodue" ? (
        <p className="text-body text-fg-muted">이번 달은 회비를 낼 회원이 없어요</p>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-amount">
            {v.total}명 중 {v.paid}명이 냈어요
          </p>
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={v.total}
            aria-valuenow={v.paid}
            aria-label={title}
            className="h-1.5 overflow-hidden rounded-full bg-line"
          >
            <div className="h-full rounded-full bg-ink" style={{ width: `${(v.paid / v.total) * 100}%` }} />
          </div>
        </div>
      )}
    </Section>
  );
}
