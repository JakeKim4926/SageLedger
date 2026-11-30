import { LogoMark } from "../../../components/ui/Logo";
import type { MonthSummary } from "../../../../shared/contract";
import { formatNumber } from "../../../../shared/money";
import { yearMonthLabel } from "../../../../shared/time";

export interface CaptureSummaryProps {
  groupName: string;
  summary: MonthSummary;
}

/**
 * S9 캡처 위쪽: 모임 이름·정산 달, 수입·지출·잔액 (design/mockup/src/screens/S9Capture.tsx).
 * 미납은 아래 표의 미납 칸이 보여줘서 따로 적지 않는다 (2026-11-30).
 * 폰 카톡에서 약 1/3 크기로 보여서 확대 없이 읽히는 크기. 값은 PC 가 만든 summary 그대로.
 * 큰 금액은 data-fit="summary" 로 표시해 두면 화면이 글자를 줄여 맞춘다.
 */
export function CaptureSummary({ groupName, summary: s }: CaptureSummaryProps) {
  const tiles = [
    { label: "들어온 돈", value: `+${formatNumber(s.income)}`, tone: "text-gold" },
    { label: "나간 돈", value: `−${formatNumber(s.expense)}`, tone: "" },
    { label: "지금 모임 잔액", value: formatNumber(s.balance), tone: "" },
  ];
  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <div className="flex items-center gap-4">
          <LogoMark size={56} />
          <h1 className="text-cap-title font-bold">{groupName}</h1>
        </div>
        <p className="text-cap-title font-semibold">{yearMonthLabel(s.month)} 정산</p>
      </header>

      <dl className="grid grid-cols-3 gap-6">
        {tiles.map((t) => (
          <div key={t.label} className="flex min-w-0 flex-col gap-1 rounded-lg border border-line p-6">
            <dt className="text-cap-label text-fg-muted">{t.label}</dt>
            <dd data-fit="summary" className={`overflow-hidden text-cap-num font-bold whitespace-nowrap ${t.tone}`}>
              {t.value}
              <span className="ml-1 text-unit font-semibold">원</span>
            </dd>
          </div>
        ))}
      </dl>

    </>
  );
}
