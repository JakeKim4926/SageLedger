import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

export interface EmptyStateProps {
  icon?: IconName;
  title: string;
  body?: string;
  action?: ReactNode;
}

/** 빈 상태: 선 아이콘 + 제목 + 설명 (+ 행동) (design/mockup/src/components/Feedback.tsx) */
export function EmptyState({ icon = "inbox", title, body, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
      <Icon name={icon} size={40} className="text-fg-subtle" />
      <p className="text-card">{title}</p>
      {body && <p className="max-w-sm text-body text-fg-muted">{body}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
