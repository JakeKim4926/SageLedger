import { Button } from "../components/ui/Button";
import { BareShell } from "./BareShell";
import { StateMessage } from "./StateMessage";
import { useLogout } from "./useLogout";

/** 그룹 비밀번호로 관리자 화면을 열었을 때 (403, design/states.md 24번): 그룹 화면 403 과 같은 틀(배지 없음) + 다른 비밀번호로 */
export function AdminForbidden() {
  const logout = useLogout();
  return (
    <BareShell>
      <StateMessage
        icon="lock"
        title="관리자 화면은 볼 수 없어요"
        body="지금 로그인한 비밀번호로는 모임 장부만 볼 수 있어요."
        action={<Button onClick={() => void logout()}>다른 비밀번호로 들어가기</Button>}
      />
    </BareShell>
  );
}
