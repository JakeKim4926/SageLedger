import type { ReactNode } from "react";
import { Link } from "react-router";
import { Badge } from "../../../components/ui/Badge";
import { Icon } from "../../../components/ui/Icon";
import type { DashboardRow } from "../../../../shared/api";
import { formatNumber } from "../../../../shared/money";
import { pcMdHm, shortDate } from "../../../../shared/time";

const box = "flex flex-col rounded-lg border border-line p-(--sl-pad-card)";

export interface GroupCardProps {
  row: DashboardRow;
  /** 공유 버튼 자리 (페이지가 features/share 의 부품을 끼운다) */
  share: ReactNode;
  /** 모임 이름 요소의 id (공유 버튼이 aria-describedby 로 가리킨다) */
  nameId: string;
}

/** 모임 카드 (A1, design/mockup/src/screens/S7Admin.tsx GroupCard). 이름을 누르면 그 모임 장부 화면 */
export function GroupCard({ row, share, nameId }: GroupCardProps) {
  if (row.name === null)
    return (
      <li className={`${box} gap-3`}>
        <div className="flex flex-col gap-0.5">
          <p className="text-card text-fg-muted">{row.id}</p>
          <p className="text-body">아직 올린 장부가 없어요</p>
          <p className="text-caption text-fg-muted">PC에서 이 모임 장부를 처음 올리면 여기에 보여요.</p>
        </div>
      </li>
    );
  const exported = row.last_import?.exported_at;
  return (
    <li className={`${box} gap-4`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link
            to={`/g/${encodeURIComponent(row.id)}`}
            className="group inline-flex min-h-(--sl-touch) max-w-full items-center gap-1 text-card lg:min-h-8"
          >
            <span id={nameId} className="truncate group-hover:underline group-hover:underline-offset-4" title={row.name}>
              {row.name}
            </span>
            <Icon name="chevron-right" size={18} className="shrink-0 text-fg-muted group-hover:text-fg" />
          </Link>
          {row.last_import && (
            <p className="text-caption text-fg-muted">
              {exported ? `${pcMdHm(exported)} 반영 · ` : ""}마지막 거래 {shortDate(row.last_import.last_tx)}
            </p>
          )}
        </div>
        {row.review_count > 0 && <Badge tone="warn">검토 대기 {row.review_count}건</Badge>}
      </div>

      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-body">
        <dt className="text-fg-muted">잔액</dt>
        <dd className="text-right font-semibold">{row.balance === null ? "–" : `${formatNumber(row.balance)}원`}</dd>
        <dt className="text-fg-muted">미납</dt>
        <dd className={`text-right font-semibold ${row.unpaid_members ? "text-warn" : ""}`}>{row.unpaid_members}명</dd>
      </dl>

      <div className="mt-auto flex flex-col gap-1.5">{share}</div>
    </li>
  );
}
