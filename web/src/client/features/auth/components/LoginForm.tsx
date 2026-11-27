import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "../../../components/ui/Button";
import { CheckSpinner } from "../../../components/ui/CheckSpinner";
import { Notice } from "../../../components/ui/Notice";
import { TextField } from "../../../components/ui/TextField";
import { formatWait } from "../auth";
import { useLogin } from "../hooks/useLogin";

export interface LoginFormProps {
  /** 401 로 돌아왔을 때 "다시 로그인해 주세요" (design/states.md 3번). 제출하면 사라진다 */
  expired: boolean;
}

/** S1 비밀번호 칸 하나 + 틀림·차단·로그인 풀림·연결 오류 안내 (design/mockup/src/screens/S1Login.tsx) */
export function LoginForm({ expired }: LoginFormProps) {
  const { state, secondsLeft, blockedFor, submit, clearWrong } = useLogin();
  const [password, setPassword] = useState("");
  const [showExpired, setShowExpired] = useState(expired);
  const blocked = state === "blocked";
  const inputRef = useRef<HTMLInputElement>(null);
  const wasBlocked = useRef(false);

  // 막히는 순간 입력칸이 비활성이 되어 포커스가 빠지므로, 풀리면 입력칸으로 돌려 놓는다
  useEffect(() => {
    if (blocked) wasBlocked.current = true;
    else if (wasBlocked.current) {
      wasBlocked.current = false;
      inputRef.current?.focus();
    }
  }, [blocked]);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setShowExpired(false);
    void submit(password);
  };

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-(--sl-gap-block)" noValidate>
      {showExpired && (
        <Notice tone="ok" icon="lock" title="다시 로그인해 주세요">
          로그인 시간이 지났거나 비밀번호가 바뀌었어요.
        </Notice>
      )}
      {blocked && (
        <Notice tone="warn" icon="lock" title="잠시 입력을 막았어요">
          {/* 안내 상자는 alert 라 내용이 바뀌면 다시 읽힌다: 매초 바뀌는 시간은 화면에만, 화면 읽기에는 막힌 순간 값으로 한 번 */}
          <span aria-hidden="true">여러 번 틀려서 {formatWait(secondsLeft)} 뒤에 다시 넣을 수 있어요.</span>
          <span className="sr-only">여러 번 틀려서 {formatWait(blockedFor)} 뒤에 다시 넣을 수 있어요.</span>
        </Notice>
      )}
      <TextField
        label="비밀번호"
        hideLabel
        password
        ref={inputRef}
        name="password"
        autoComplete="current-password"
        enterKeyHint="go"
        autoFocus
        value={password}
        disabled={blocked}
        onChange={(e) => {
          setPassword(e.target.value);
          clearWrong();
        }}
        error={state === "wrong" ? "비밀번호가 맞지 않아요. 다시 확인해 주세요." : undefined}
        placeholder="비밀번호"
      />
      {state === "neterror" && (
        <Notice tone="warn" icon="alert" title="지금은 확인할 수 없어요">
          연결 상태를 확인하고 다시 눌러 주세요.
        </Notice>
      )}
      <Button
        type="submit"
        variant="primary"
        disabled={!password || blocked || state === "checking"}
        aria-busy={state === "checking"}
        className="w-full"
      >
        {state === "checking" ? (
          <>
            <CheckSpinner />
            확인하고 있어요
          </>
        ) : (
          "들어가기"
        )}
      </Button>
      <p className="text-center text-caption text-fg-muted">이 기기에서는 7일 동안 다시 묻지 않아요.</p>
    </form>
  );
}
