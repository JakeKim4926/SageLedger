import type { ReactNode } from "react";
import { EmptyState } from "../components/ui/EmptyState";
import type { IconName } from "../components/ui/Icon";

export interface StateMessageProps {
  icon: IconName;
  title: string;
  body: string;
  action?: ReactNode;
}

/** 화면 전체 상태의 본문: 화면 읽기용 h1 + 가운데 안내 (design/mockup/src/screens/States.tsx, design/states.md) */
export function StateMessage({ icon, title, body, action }: StateMessageProps) {
  return (
    <div className="mx-auto max-w-(--sl-content-max) px-(--sl-pad-page) py-(--sl-gap-section)">
      <h1 className="sr-only">{title}</h1>
      <EmptyState icon={icon} title={title} body={body} action={action} />
    </div>
  );
}
