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
    pass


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

    def _put(self, path: str, body: bytes, content_type: str) -> None:
        req = urllib.request.Request(
            self.base_url + path, data=body, method="PUT",
            # Cloudflare 가 Python 기본 User-Agent(Python-urllib)를 봇으로 막는다 (에러 1010)
            headers={"Authorization": f"Bearer {self.token}", "Content-Type": content_type,
                     "User-Agent": "SageLedger-PC/1.0"},
        )
        try:
            with urllib.request.urlopen(req, timeout=self.timeout):
                return
        except urllib.error.HTTPError as e:
            try:
                detail = json.loads(e.read().decode("utf-8")).get("error", "")
            except Exception:
                detail = ""
            raise UploadError(f"업로드 실패 {e.code} {path}: {detail}") from None
        except urllib.error.URLError as e:
            raise UploadError(f"서버에 연결하지 못했습니다 ({self.base_url}): {e.reason}") from None


def client_from_env() -> UploadClient:
    base, token = os.environ.get("SAGELEDGER_API_BASE"), os.environ.get("SAGELEDGER_UPLOAD_TOKEN")
    if not base or not token:
        raise UploadError(".env 에 SAGELEDGER_API_BASE 와 SAGELEDGER_UPLOAD_TOKEN 을 넣어 주세요 "
                          "(--no-upload 로 건너뛸 수 있음).")
    return UploadClient(base, token)
