"""관리자 PC → Worker 관리자 API 업로드 (docs/spec.md 7.3 의 /api/pc/*). 표준 라이브러리만 쓴다.

설정 (.env):
  SAGELEDGER_API_BASE      예: https://ledger.example.com
  SAGELEDGER_UPLOAD_TOKEN  web/scripts/make-secrets.mjs 가 만든 업로드 토큰 원문
"""
from __future__ import annotations

import json
import os
import urllib.error
import urllib.request


class UploadError(RuntimeError):
    def __init__(self, message: str, status: int | None = None):
        super().__init__(message)
        self.status = status  # HTTP 상태 (연결 실패면 None)


def _month_query(month: str | None) -> str:
    return f"?month={month}" if month else ""


class UploadClient:
    def __init__(self, base_url: str, token: str, timeout: float = 30):
        local = base_url.startswith(("http://localhost", "http://127.0.0.1"))
        if not base_url.startswith("https://") and not local:
            raise UploadError("업로드 주소는 https 여야 합니다 (토큰·비밀번호가 평문으로 가지 않게): "
                              f"{base_url}")
        self.base_url = base_url.rstrip("/")
        self.token = token
        self.timeout = timeout

    def put_bundle(self, group_id: str, bundle: dict) -> None:
        body = json.dumps(bundle, ensure_ascii=False).encode("utf-8")
        self._put(f"/api/pc/groups/{group_id}", body, "application/json")

    def put_capture(self, group_id: str, png: bytes) -> None:
        self._put(f"/api/pc/groups/{group_id}/capture", png, "image/png")

    def put_avatar(self, group_id: str, member_id: str, png: bytes) -> None:
        self._put(f"/api/pc/groups/{group_id}/avatars/{member_id}", png, "image/png")

    def set_password(self, group_id: str, password: str) -> None:
        body = json.dumps({"password": password}).encode("utf-8")
        self._put(f"/api/pc/groups/{group_id}/password", body, "application/json")

    def set_player(self, player_id: str, password: str) -> None:
        body = json.dumps({"password": password}).encode("utf-8")
        self._put(f"/api/pc/game/players/{player_id}", body, "application/json")

    def remove_player(self, player_id: str) -> None:
        self._send("DELETE", f"/api/pc/game/players/{player_id}")

    # --- 카톡 자동 전송 (spec 4.4): 관리자 공유 화면과 같은 규칙. month 는 직전 달을 보낼 때만 ---

    def get_share(self, group_id: str) -> dict:
        """공유 상태·요약 문구 (ShareReply: name, share, summary, prev)."""
        return json.loads(self._send("GET", f"/api/pc/groups/{group_id}/share").decode("utf-8"))

    def get_capture(self, group_id: str, month: str | None = None) -> bytes | None:
        """캡처 PNG. 보낼 수 없거나 없으면(404) None."""
        try:
            return self._send("GET", f"/api/pc/groups/{group_id}/share/capture{_month_query(month)}")
        except UploadError as e:
            if e.status == 404:
                return None
            raise

    def mark_done(self, group_id: str, month: str | None = None) -> dict:
        """공유 완료 표시 (ShareDoneReply). 그새 보낼 수 없게 됐으면 409 UploadError."""
        path = f"/api/pc/groups/{group_id}/share/done{_month_query(month)}"
        return json.loads(self._send("POST", path).decode("utf-8"))

    def _put(self, path: str, body: bytes, content_type: str) -> None:
        self._send("PUT", path, body, content_type)

    def _send(self, method: str, path: str, body: bytes | None = None,
              content_type: str | None = None) -> bytes:
        # Cloudflare 가 Python 기본 User-Agent(Python-urllib)를 봇으로 막는다 (에러 1010)
        headers = {"Authorization": f"Bearer {self.token}", "User-Agent": "SageLedger-PC/1.0"}
        if content_type:
            headers["Content-Type"] = content_type
        req = urllib.request.Request(self.base_url + path, data=body, method=method, headers=headers)
        try:
            with urllib.request.urlopen(req, timeout=self.timeout) as res:
                return res.read()
        except urllib.error.HTTPError as e:
            try:
                detail = json.loads(e.read().decode("utf-8")).get("error", "")
            except Exception:
                detail = ""
            what = "업로드" if method == "PUT" else "서버 요청"
            raise UploadError(f"{what} 실패 {e.code} {path}: {detail}", status=e.code) from None
        except urllib.error.URLError as e:
            raise UploadError(f"서버에 연결하지 못했습니다 ({self.base_url}): {e.reason}") from None


def client_from_env() -> UploadClient:
    base, token = os.environ.get("SAGELEDGER_API_BASE"), os.environ.get("SAGELEDGER_UPLOAD_TOKEN")
    if not base or not token:
        raise UploadError(".env 에 SAGELEDGER_API_BASE 와 SAGELEDGER_UPLOAD_TOKEN 을 넣어 주세요 "
                          "(--no-upload 로 건너뛸 수 있음).")
    return UploadClient(base, token)
