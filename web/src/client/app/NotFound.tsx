import { useNavigate } from "react-router";
import { Button } from "../components/ui/Button";
import { BareShell } from "./BareShell";
import { StateMessage } from "./StateMessage";

/** 없는 주소 (design/states.md 5번). 로그인 전일 수도 있어서 로그아웃은 두지 않는다 */
export function NotFound() {
  const navigate = useNavigate();
  return (
    <BareShell logout={false}>
      <StateMessage
        icon="inbox"
        title="없는 화면이에요"
        body="주소를 다시 확인해 주세요."
        action={<Button onClick={() => navigate("/")}>처음으로</Button>}
      />
    </BareShell>
  );
}
