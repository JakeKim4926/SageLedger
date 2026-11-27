import { useEffect, useRef, useState, type ReactNode } from "react";
import { Navigate, Outlet, useLocation, useParams } from "react-router";
import { BusyLabel } from "../components/ui/BusyLabel";
import { Button } from "../components/ui/Button";
import { LoadingCard } from "../components/ui/LoadingCard";
import { Toast } from "../components/ui/Toast";
import { useLoadStage } from "../components/ui/useLoadStage";
import { ADMIN_PLACE } from "../features/auth/auth";
import { getGroup, type GroupReply } from "../lib/api";
import type { GroupContext } from "../lib/groupContext";
import { EXPIRED_STATE, readLastPlace } from "../lib/session";
import { GROUP_ID } from "../../shared/contract";
import { BareShell } from "./BareShell";
import { GroupShell } from "./GroupShell";
import { NotFound } from "./NotFound";
import { StateMessage } from "./StateMessage";
import { activeTab } from "./tabs";
import { useLogout } from "./useLogout";

const LOAD_TIMEOUT_MS = 10_000;
const TOAST_MS = 2_600;

/**
 * 그룹 화면(S2~S6) 공통: 묶음을 한 번 받아 탭 화면들이 같이 쓴다 (web-conventions).
 * 화면 전체 상태는 여기서 (design/states.md 1·2·4·6번, 401 은 S1 로).
 */
export function GroupLayout() {
  const { id = "" } = useParams();
  const valid = GROUP_ID.test(id); // 형식이 틀린 주소는 서버가 400 → 없는 화면으로 (states.md 5번)
  const active = activeTab(useLocation().pathname);
  const logout = useLogout();
  // 받은 결과를 그룹 ID 와 같이 둔다: 주소의 그룹이 바뀌면 이전 그룹 결과는 쓰지 않는다
  const [loaded, setLoaded] = useState<{ id: string; reply: GroupReply } | null>(null);
  const reply = loaded?.id === id ? loaded.reply : null; // null = 처음 불러오는 중
  const [retrying, setRetrying] = useState<string | null>(null); // 다시 받는 그룹 ID (다른 그룹 버튼은 잠그지 않는다)
  // 다시 시도가 또 실패한 때 (그룹 ID 와 같이 둬서 다른 그룹 화면에는 안 뜬다)
  const [retryFailed, setRetryFailed] = useState<{ id: string; at: number } | null>(null);
  const loading = useRef<AbortController | null>(null);
  const currentId = useRef(id);

  useEffect(() => {
    currentId.current = id;
    if (!valid) return;
    const ctrl = new AbortController();
    loading.current = ctrl;
    let alive = true;
    void getGroup(id, ctrl.signal).then((r) => alive && setLoaded({ id, reply: r }));
    return () => {
      alive = false;
      ctrl.abort();
    };
  }, [id, valid]);

  // 10초 넘게 못 받으면 요청을 끊어 실패 화면으로 (design/states.md 1번)
  const stage = useLoadStage(valid && reply === null, () => loading.current?.abort());

  useEffect(() => {
    if (!retryFailed) return;
    const t = window.setTimeout(() => setRetryFailed(null), TOAST_MS);
    return () => window.clearTimeout(t);
  }, [retryFailed]);

  // 다시 시도 (design/states.md 16번): 실패 화면은 그대로, 버튼만 기다림. 또 실패하면 토스트, 연결이 없으면 요청 없이 토스트
  const retry = async () => {
    if (retrying === id) return;
    if (!navigator.onLine) return setRetryFailed({ id, at: Date.now() });
    setRetrying(id);
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), LOAD_TIMEOUT_MS);
    const r = await getGroup(id, ctrl.signal);
    window.clearTimeout(timer);
    if (currentId.current === id) {
      // 그새 다른 그룹으로 갔으면 버린다
      if (r.status === "failed") setRetryFailed({ id, at: Date.now() });
      else setLoaded({ id, reply: r });
    }
    setRetrying((r) => (r === id ? null : r));
  };

  if (!valid) return <NotFound />;
  const admin = readLastPlace() === ADMIN_PLACE;
  const shell = (ctx: GroupContext["bundle"], children: ReactNode) => (
    <GroupShell groupId={id} bundle={ctx} loading={reply === null} active={active} admin={admin}>
      {children}
    </GroupShell>
  );

  if (reply === null)
    return shell(
      null,
      <>
        <Outlet context={{ groupId: id, bundle: null } satisfies GroupContext} />
        <LoadingCard
          stage={stage}
          title="장부를 불러오고 있어요"
          slowTitle="조금 더 걸리고 있어요"
          slowBody="인터넷이 느리면 시간이 더 걸려요."
        />
      </>,
    );
  if (reply.status === 200) return shell(reply.body, <Outlet context={{ groupId: id, bundle: reply.body } satisfies GroupContext} />);
  if (reply.status === 401) return <Navigate to="/" replace state={EXPIRED_STATE} />;
  if (reply.status === 403)
    return (
      <BareShell>
        <StateMessage
          icon="lock"
          title="이 모임 장부는 볼 수 없어요"
          body="지금 로그인한 비밀번호로는 다른 모임만 볼 수 있어요."
          action={<Button onClick={() => void logout()}>다른 비밀번호로 들어가기</Button>}
        />
      </BareShell>
    );
  if (reply.status === 404)
    return (
      <BareShell>
        <StateMessage icon="book" title="아직 올라온 장부가 없어요" body="총무가 PC에서 장부를 처음 올리면 여기서 볼 수 있어요." />
      </BareShell>
    );
  const offline = !navigator.onLine;
  return shell(
    null,
    <>
      <StateMessage
        icon="alert"
        title={offline ? "인터넷에 연결되어 있지 않아요" : "장부를 불러오지 못했어요"}
        body={offline ? "연결되면 다시 시도해 주세요." : "잠시 뒤 다시 시도해 주세요."}
        action={
          <Button variant="primary" onClick={() => void retry()} disabled={retrying === id} aria-busy={retrying === id}>
            <BusyLabel idle="다시 시도" busy="다시 불러오고 있어요" isBusy={retrying === id} />
          </Button>
        }
      />
      <Toast key={id} tone="error" stamp={retryFailed?.at} message={retryFailed?.id === id ? "아직 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요." : null} />
    </>,
  );
}
