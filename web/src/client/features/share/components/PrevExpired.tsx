import { useEffect, useRef } from "react";
import { Button } from "../../../components/ui/Button";
import { Icon } from "../../../components/ui/Icon";
import { monthName } from "../../../../shared/time";

export interface PrevExpiredProps {
  /** 주소의 달 (이제 보낼 수 없는 달) */
  month: string;
  /** 지금 다시 보낼 수 있는 지난달 (안내 본문 첫 줄·[N월 정산 보기]). 없으면 null → 첫 줄과 버튼을 뺀다 */
  nowPrev: string | null;
  onOpenPrev: () => void;
  onDashboard: () => void;
}

/**
 * S8 직전 달이 바뀌어 보낼 수 없을 때 (시안 36번, design/mockup/src/screens/S8Share.tsx). 이미지·문구·순서 칸 대신 이 카드만 보인다.
 * 열리면 포커스를 제목으로 옮긴다.
 */
export function PrevExpired({ month, nowPrev, onOpenPrev, onDashboard }: PrevExpiredProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), [month]);
  return (
    <section aria-labelledby="prev-expired-h" className="flex max-w-xl flex-col gap-3.5 rounded-lg border border-line p-6 lg:p-8">
      <Icon name="lock" size={28} className="text-fg-muted" />
      <h2 id="prev-expired-h" ref={heading} tabIndex={-1} className="text-card outline-none">
        {monthName(month)} 정산은 이제 보낼 수 없어요
      </h2>
      <p className="text-body text-fg-muted">
        {nowPrev && (
          <>
            달이 바뀌어서 다시 보낼 수 있는 지난달이 {monthName(nowPrev)}이 됐어요.
            <br />
          </>
        )}
        이미 단톡방에 보냈다면 그대로 두셔도 돼요.
      </p>
      <div className="mt-1.5 flex flex-col gap-2.5 sm:flex-row">
        <Button variant="primary" onClick={onDashboard}>
          대시보드로
        </Button>
        {nowPrev && <Button onClick={onOpenPrev}>{monthName(nowPrev)} 정산 보기</Button>}
      </div>
    </section>
  );
}
