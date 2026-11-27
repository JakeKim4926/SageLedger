import { Icon } from "../../../components/ui/Icon";
import { useCountdown } from "../hooks/useCountdown";

/** 지난달을 보낸 뒤 이번 달 공유가 열리기까지 (spec 4.4 next_opens_at, design/mockup/src/screens/S7Admin.tsx NextCountdown) */
export function NextCountdown({ month, at }: { month: string; at: string }) {
  const left = useCountdown(at);
  return (
    <p className="flex items-center gap-1.5 text-caption text-fg-muted">
      <Icon name="lock" size={16} />
      {month} 정산까지 <span className="font-semibold text-fg">{left}</span>
    </p>
  );
}
