import { useNavigate } from "react-router";
import { logout } from "../lib/api";
import { clearLastPlace } from "../lib/session";

/** 로그아웃: 쿠키 삭제 + 이 기기의 "마지막으로 간 곳" 지우기 → S1 (docs/spec.md 6장 화면 주소) */
export function useLogout(): () => Promise<void> {
  const navigate = useNavigate();
  return async () => {
    await logout();
    clearLastPlace();
    navigate("/", { replace: true });
  };
}
