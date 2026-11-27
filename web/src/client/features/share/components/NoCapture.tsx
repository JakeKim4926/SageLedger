import { Icon } from "../../../components/ui/Icon";

/** 전송 가능인데 캡처가 아직 없음 (design/states.md 9번): 점선 자리 + 안내 */
export function NoCapture() {
  return (
    <div className="flex aspect-[1200/1270] max-h-96 w-full flex-col items-center justify-center gap-2 rounded-md border border-dashed border-control px-6 text-center">
      <Icon name="inbox" size={32} className="text-fg-subtle" />
      <p className="text-card">아직 캡처 이미지가 없어요</p>
      <p className="text-body text-fg-muted">PC에서 반영하면 함께 만들어져요.</p>
    </div>
  );
}
