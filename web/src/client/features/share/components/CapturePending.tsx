import { Button } from "../../../components/ui/Button";
import { CheckSpinner } from "../../../components/ui/CheckSpinner";
import { Icon } from "../../../components/ui/Icon";

export interface CapturePendingProps {
  /** 받다가 실패했으면 [다시 불러오기] 를 누를 때 */
  onReload?: () => void;
}

/** 캡처 이미지 자리 (design/states.md 25번): 받는 중이면 기다림, 실패면 안내 + [다시 불러오기] */
export function CapturePending({ onReload }: CapturePendingProps) {
  if (!onReload)
    return (
      <div role="status" className="flex aspect-[1200/1270] max-h-96 w-full items-center justify-center gap-2 rounded-md border border-line text-body text-fg-muted">
        <CheckSpinner size={18} />
        이미지를 불러오고 있어요
      </div>
    );
  return (
    <div className="flex aspect-[1200/1270] max-h-96 w-full flex-col items-center justify-center gap-3 rounded-md border border-line px-6 text-center">
      <Icon name="alert" size={32} className="text-fg-subtle" />
      <p className="text-card">이미지를 불러오지 못했어요</p>
      <Button onClick={onReload}>다시 불러오기</Button>
    </div>
  );
}
