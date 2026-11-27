import type { ReactNode } from "react";
import { Link } from "react-router";
import { Icon, type IconName } from "./Icon";

export interface NoticeProps {
  tone: "warn" | "ok";
  icon?: IconName;
  title: string;
  children?: ReactNode;
  /** 있으면 누를 수 있는 링크 (오른쪽 화살표) */
  to?: string;
  /** 링크 끝에 붙는 화면 읽기용 설명 등 */
  trailing?: ReactNode;
}

/** 안내 상자 (design/mockup/src/components/Feedback.tsx 의 Notice). 링크가 아닌 경고는 alert 로 바로 읽어 준다. */
export function Notice({ tone, icon, title, children, to, trailing }: NoticeProps) {
  const warn = tone === "warn";
  const cls = `group flex items-start gap-3 rounded-lg border p-4 ${warn ? "border-warn-line" : "border-line"} ${to ? "hover:border-ink" : ""}`;
  const inner = (
    <>
      <Icon name={icon ?? (warn ? "alert" : "check")} className={`mt-0.5 shrink-0 ${warn ? "text-warn" : "text-gold"}`} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={`text-card ${warn ? "text-warn" : ""}`}>{title}</span>
        {children && <span className="text-body">{children}</span>}
      </span>
      {trailing}
      {to && <Icon name="chevron-right" size={20} className="mt-0.5 text-fg-muted group-hover:text-fg" />}
    </>
  );
  return to ? (
    <Link to={to} className={cls}>
      {inner}
    </Link>
  ) : (
    <div role={warn ? "alert" : "status"} className={cls}>
      {inner}
    </div>
  );
}
