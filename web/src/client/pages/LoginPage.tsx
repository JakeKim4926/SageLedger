import { Navigate, useLocation } from "react-router";
import { LogoMark, Wordmark } from "../components/ui/Logo";
import { placePath } from "../features/auth/auth";
import { LoginForm } from "../features/auth/components/LoginForm";
import { isExpiredState, readLastPlace } from "../lib/session";

/** S1 비밀번호 입력. 전에 로그인한 기기면 마지막으로 간 곳으로 바로 보낸다 (docs/spec.md 6장 화면 주소). */
export function LoginPage() {
  const expired = isExpiredState(useLocation().state);
  const last = expired ? null : readLastPlace();
  if (last) return <Navigate to={placePath(last)} replace />;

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
