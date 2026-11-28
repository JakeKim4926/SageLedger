"""P7 캡처 (docs/spec.md 7.2): 설치된 Edge 로 배포된 /capture 를 열어, 이번에 올릴 묶음을 넣고 찍는다.

넣는 약속은 web/src/client/lib/capture.ts 와 같다:
  window.__SAGE_CAPTURE__ = { bundle, avatars } 를 넣고,
  main[data-capture-ready="true"] 를 기다려 그 main 만 찍는다.
"""
from __future__ import annotations

import base64
import json
from pathlib import Path

READY = 'main[data-capture-ready="true"]'
TIMEOUT_MS = 15_000
VIEWPORT = {"width": 1300, "height": 1500}  # S9(1200 × 1440 이하)보다 넉넉하게, main 만 찍는다 (qa 와 같음)


class CaptureError(Exception):
    pass


def avatar_data_urls(paths: dict[str, Path]) -> dict[str, str]:
    """회원 ID → data:image/png 주소 (화면이 data:image/ 로 시작하는 것만 쓴다)."""
    return {mid: "data:image/png;base64," + base64.b64encode(p.read_bytes()).decode("ascii")
            for mid, p in paths.items()}


def capture_page(base_url: str, bundle: dict, avatars: dict[str, str]) -> bytes:
    from playwright.sync_api import Error, sync_playwright

    url = base_url.rstrip("/") + "/capture"
    payload = json.dumps({"bundle": bundle, "avatars": avatars})  # ASCII 로: U+2028·짝 없는 서로게이트 방지
    # 리다이렉트나 프레임으로 다른 페이지가 열려도 장부가 그 페이지에 들어가지 않게, /capture 에서만 넣는다
    script = (f"if (location.href.split(/[?#]/)[0] === {json.dumps(url)}) "
              f"window.__SAGE_CAPTURE__ = {payload};")
    with sync_playwright() as p:
        try:
            browser = p.chromium.launch(channel="msedge")
        except Error:
            raise CaptureError("Edge 를 띄우지 못했습니다 (설치된 Microsoft Edge 를 씁니다).") from None
        try:
            page = browser.new_page(viewport=VIEWPORT)
            page.add_init_script(script)
            res = page.goto(url, timeout=TIMEOUT_MS)
            if res is None or not res.ok:
                raise CaptureError(f"캡처 화면을 열지 못했습니다 ({res.status if res else '응답 없음'}).")
            try:
                page.wait_for_selector(READY, timeout=TIMEOUT_MS)
            except Error:
                main = page.locator("main")
                error = main.get_attribute("data-capture-error", timeout=TIMEOUT_MS) if main.count() else None
                raise CaptureError(f"캡처 화면이 준비되지 않았습니다 ({error or '시간 초과'}).") from None
            return page.locator("main").screenshot(timeout=TIMEOUT_MS)
        except Error as e:
            first = (e.message or "").splitlines()
            raise CaptureError(f"캡처 실패: {first[0] if first else '알 수 없는 오류'}") from None
        finally:
            browser.close()
