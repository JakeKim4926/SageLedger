import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { login } from "../../../lib/api";
import { writeLastPlace } from "../../../lib/session";
import { GAME_PATH, placePath, readLogin } from "../auth";

export type LoginState = "idle" | "checking" | "wrong" | "blocked" | "neterror";

/** S1 제출과 차단 카운트다운. 남은 시간은 브라우저 안에서만 센다 (서버에 매초 묻지 않음). */
export function useLogin() {
  const navigate = useNavigate();
  const [state, setState] = useState<LoginState>("idle");
  const [blockedUntil, setBlockedUntil] = useState(0);
  const [blockedFor, setBlockedFor] = useState(0); // 화면 읽기용: 막힌 순간의 남은 시간 (매초 다시 읽지 않게)
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (state !== "blocked") return;
    const tick = () => {
      const left = Math.ceil((blockedUntil - Date.now()) / 1000);
      if (left <= 0) setState("idle");
      else setSecondsLeft(left);
    };
    tick();
    const t = window.setInterval(tick, 1000);
    return () => window.clearInterval(t);
  }, [state, blockedUntil]);

  async function submit(password: string) {
    if (!password || state === "checking" || state === "blocked") return;
    setState("checking");
    const outcome = readLogin(await login(password));
    if (outcome.kind === "ok") {
      writeLastPlace(outcome.place);
      navigate(placePath(outcome.place), { replace: true });
    } else if (outcome.kind === "game") {
      window.location.replace(GAME_PATH);
    } else if (outcome.kind === "blocked") {
      setBlockedUntil(Date.now() + outcome.seconds * 1000);
      setBlockedFor(outcome.seconds);
      setSecondsLeft(outcome.seconds);
      setState("blocked");
    } else {
      setState(outcome.kind);
    }
  }

  /** 틀린 뒤 다시 입력하면 오류 표시를 지운다 */
  function clearWrong() {
    if (state === "wrong") setState("idle");
  }

  return { state, secondsLeft, blockedFor, submit, clearWrong };
}
