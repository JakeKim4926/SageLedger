import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";

export interface ToastProps {
  /** 보일 문구. 없으면 아무것도 안 보인다 (알림 영역은 남아 있어 다음 문구를 화면 읽기 프로그램이 읽는다) */
  message: string | null;
  tone?: "success" | "error";
  /** 같은 문구를 다시 띄울 때 나타나는 움직임을 다시 보이게 하는 값 (예: 띄운 시각) */
  stamp?: number;
  /** 오른쪽 밑줄 글자 버튼 (예: S3 [되돌리기]) */
  action?: { label: string; onClick: () => void };
  /** 마우스가 올라가 있거나 포커스가 안에 있는지 알린다 (그동안 띄운 쪽이 닫는 시간을 멈추게, S3 35번 ②) */
  onHold?: (held: boolean) => void;
}

/** 지금 떠 있는 토스트를 숨기는 함수. 토스트는 한 번에 하나: 새 것이 뜨면 앞의 것을 대신한다 (S3 35번 ①) */
let hideShown: (() => void) | null = null;

/** 잠깐 뜨는 알림: 하단 탭 위 (PC 는 아래쪽) (design/mockup/src/components/Feedback.tsx). 닫는 시간은 띄운 쪽이 정한다 */
export function Toast({ message, tone = "success", stamp, action, onHold }: ToastProps) {
  const key = message === null ? null : `${stamp ?? ""}|${message}`;
  const [hiddenKey, setHiddenKey] = useState<string | null>(null);
  const hold = useRef({ hover: false, focus: false });
  useEffect(() => {
    if (key === null) return;
    // 상자가 사라질 때는 pointerleave·blur 가 안 올 수 있어서, 올림·포커스 기억을 비운다 (다음 토스트로 이어지지 않게)
    const forget = () => (hold.current = { hover: false, focus: false });
    const hide = () => {
      forget();
      setHiddenKey(key);
    };
    hideShown?.();
    hideShown = hide;
    return () => {
      forget();
      if (hideShown === hide) hideShown = null;
    };
  }, [key]);
  const report = (k: "hover" | "focus", v: boolean) => {
    hold.current[k] = v;
    onHold?.(hold.current.hover || hold.current.focus);
  };

  // 알림 영역은 늘 붙여 두고 문구만 바꾼다: 문구를 담은 채 새로 붙는 영역은 화면 읽기 프로그램이 읽지 않는 경우가 많다.
  // 영역은 fixed 라 흐름에서 빠진다 (flex 열 안에 두어도 빈칸이 생기지 않게). fixed 는 쌓임 맥락을 만들어서
  // 영역 자체에 z-50 을 줘야 안의 상자가 표의 고정 열(z-10)보다 위에 그려진다
  return (
    <div role="status" aria-live="polite" className="fixed z-50">
      {key !== null && hiddenKey !== key && (
        <div
          key={stamp}
          onPointerEnter={(e) => e.pointerType === "mouse" && report("hover", true)}
          onPointerLeave={(e) => e.pointerType === "mouse" && report("hover", false)}
          onFocus={() => report("focus", true)}
          onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && report("focus", false)}
          className={`fixed inset-x-(--sl-pad-page) bottom-[calc(var(--sl-tabbar-h)+env(safe-area-inset-bottom)+--spacing(3))] z-50 mx-auto flex max-w-md animate-fade items-center gap-2.5 rounded-md bg-ink text-body font-medium text-on-ink shadow-overlay lg:bottom-8 ${
            action ? "justify-between py-0.5 pr-1 pl-4" : "px-4 py-3"
          }`}
        >
          <span className="flex min-w-0 items-center gap-2.5">
            <Icon name={tone === "success" ? "check" : "alert"} size={20} className={`shrink-0 ${tone === "success" ? "text-on-ink" : "text-warn-line"}`} />
            {message}
          </span>
          {action && (
            <button type="button" onClick={action.onClick} className="min-h-(--sl-touch) shrink-0 rounded-sm px-3 font-bold underline underline-offset-3">
              {action.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
