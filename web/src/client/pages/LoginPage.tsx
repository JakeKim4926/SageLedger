import { Navigate, useLocation } from "react-router";
import { LogoMark, Wordmark } from "../components/ui/Logo";
import { isForGame, placePath } from "../features/auth/auth";
import { LoginForm } from "../features/auth/components/LoginForm";
import { isExpiredState, readLastPlace } from "../lib/session";

/**
 * S1 비밀번호 입력 (docs/spec.md 6장 화면 주소).
 * - 전에 로그인한 기기면 마지막으로 간 곳으로 바로 보낸다.
 * - 게임이 로그인하라고 보냈으면(/?next=game) 머문다.
 * - 화면이 401 을 받고 보냈으면 머문다. "다시 로그인해 주세요" 는 전에 로그인한 기기에서만 (처음 연 사람은 만료가 아님).
 */
export function LoginPage() {
  const location = useLocation();
  const sentBack = isExpiredState(location.state);
  const last = readLastPlace();
  if (last && !sentBack && !isForGame(location.search)) return <Navigate to={placePath(last)} replace />;
  const expired = sentBack && last !== null;

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-(--sl-pad-page) pt-[max(env(safe-area-inset-top),--spacing(6))] pb-[max(env(safe-area-inset-bottom),--spacing(6))]">
      <div className="flex w-full max-w-sm flex-col gap-(--sl-gap-section) lg:rounded-lg lg:border lg:border-line lg:p-10">
        <div className="flex flex-col items-center gap-3 text-center">
          <LogoMark size={48} decorative />
          <h1 className="text-title">
            <Wordmark />
          </h1>
          <p className="text-body text-fg-muted">모임에서 받은 비밀번호를 넣어 주세요</p>
        </div>
        <LoginForm expired={expired} />
        <p className="text-center text-caption text-fg-muted">비밀번호를 모르면 모임 총무에게 물어봐 주세요.</p>
      </div>
    </main>
  );
}
