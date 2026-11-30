import { Icon } from "../../../components/ui/Icon";
import type { ShareStateName } from "../../../../shared/api";
import { useCountdown } from "../hooks/useCountdown";

export interface ShareButtonProps {
  state: ShareStateName;
  /** "11월" */
  month: string;
  /** 잠김: 열리는 시각 (ISO) */
  unlockAt?: string;
  /** 완료: "11/30 21:04" */
  sentAt?: string;
  /** 완료 글을 바꿀 때 (직전 달: "11/2 21:04 10월 전송 완료", 시안 31번) */
  doneLabel?: string;
  onShare?: () => void;
  onResend?: () => void;
  /** 이 버튼이 어느 모임 것인지 읽히게 (카드 이름 요소의 id) */
  describedBy?: string;
}

const base = "flex min-h-12 w-full items-center justify-center gap-2 rounded-md px-4 text-body transition-colors duration-(--sl-duration)";

/**
 * 공유 버튼 4상태 (S7·S8, design/mockup/src/components/ShareButton.tsx). 색 말고도 아이콘·문구·테두리 모양(없음/점선/채움/선)이 모두 다르다.
 * 상태 판단은 서버가 하고, 이 부품은 받은 상태를 그리기만 한다.
 */
export function ShareButton({ state, month, unlockAt, sentAt, doneLabel, onShare, onResend, describedBy }: ShareButtonProps) {
  const countdown = useCountdown(state === "locked" ? (unlockAt ?? null) : null);

  if (state === "locked")
    return (
      <button type="button" aria-disabled="true" aria-describedby={describedBy} className={`${base} border border-line text-fg-muted`}>
        <Icon name="lock" size={20} />
        <span>
          {month} 정산까지 <span className="font-semibold text-fg">{countdown}</span>
        </span>
      </button>
    );
  if (state === "needs_import")
    return (
      <button type="button" aria-disabled="true" aria-describedby={describedBy} className={`${base} border border-dashed border-control text-fg`}>
        <Icon name="monitor" size={20} className="text-fg-muted" />
        PC에서 {month} 거래내역 반영 필요
      </button>
    );
  if (state === "ready")
    return (
      <button type="button" onClick={onShare} aria-describedby={describedBy} className={`${base} bg-ink font-semibold text-on-ink hover:bg-ink-hover active:bg-ink-press`}>
        <Icon name="share" size={20} />
        {month} 정산 공유하기
      </button>
    );
  return (
    <div className={`${base} justify-between border border-line pr-1`}>
      <span className="flex items-center gap-2 text-fg">
        <Icon name="check" size={20} className="text-gold" />
        {doneLabel ?? `${sentAt ?? ""} 전송 완료`}
      </span>
      <button type="button" onClick={onResend} aria-describedby={describedBy} className="inline-flex min-h-11 items-center px-3 font-semibold text-gold underline-offset-4 hover:underline">
        다시 보내기
      </button>
    </div>
  );
}
