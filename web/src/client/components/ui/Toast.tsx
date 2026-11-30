import { Icon } from "./Icon";

export interface ToastProps {
  /** 보일 문구. 없으면 아무것도 안 보인다 (알림 영역은 남아 있어 다음 문구를 화면 읽기 프로그램이 읽는다) */
  message: string | null;
  tone?: "success" | "error";
  /** 같은 문구를 다시 띄울 때 나타나는 움직임을 다시 보이게 하는 값 (예: 띄운 시각) */
  stamp?: number;
  /** 오른쪽 밑줄 글자 버튼 (예: S3 [되돌리기]) */
  action?: { label: string; onClick: () => void };
}

/** 잠깐 뜨는 알림: 하단 탭 위 (PC 는 아래쪽) (design/mockup/src/components/Feedback.tsx) */
export function Toast({ message, tone = "success", stamp, action }: ToastProps) {
  // 알림 영역은 늘 붙여 두고 문구만 바꾼다: 문구를 담은 채 새로 붙는 영역은 화면 읽기 프로그램이 읽지 않는 경우가 많다
  return (
    <div role="status" aria-live="polite">
      {message && (
        <div
          key={stamp}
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
