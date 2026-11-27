import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

export interface NoticeProps {
  tone: "warn" | "ok";
  icon?: IconName;
  title: string;
  children?: ReactNode;
}

/** 안내 상자 (design/mockup/src/components/Feedback.tsx 의 Notice). 경고는 alert 로 바로 읽어 준다. */
export function Notice({ tone, icon, title, children }: NoticeProps) {
  const warn = tone === "warn";
  return (
    <div
      role={warn ? "alert" : "status"}
      className={`flex items-start gap-3 rounded-lg border p-4 ${warn ? "border-warn-line" : "border-line"}`}
    >
      <Icon name={icon ?? (warn ? "alert" : "check")} className={`mt-0.5 shrink-0 ${warn ? "text-warn" : "text-gold"}`} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={`text-card ${warn ? "text-warn" : ""}`}>{title}</span>
        {children && <span className="text-body">{children}</span>}
      </span>
    </div>
  );
}
