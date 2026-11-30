"""관리자 PC 명령 흐름 (docs/spec.md 3장). 입력은 가짜 콘솔, 업로드는 가짜 클라이언트, 파일은 임시 폴더."""
from __future__ import annotations

import json
from datetime import datetime
from pathlib import Path

import pytest
from factories import RULES, deposit, make_ledger, member, tx

from SageLedger import pc_commands as cmd
from SageLedger.ledger import load_ledger, save_ledger
from SageLedger.pc_api import UploadError
from SageLedger.pc_capture import CaptureError


class FakeConsole:
    def __init__(self, asks=(), secrets=(), confirms=(), chooses=()):
        self.asks, self.secrets = list(asks), list(secrets)
        self.confirms, self.chooses = list(confirms), list(chooses)
        self.said: list[str] = []

    def say(self, text):
        self.said.append(text)

    def ask(self, prompt):
        return self.asks.pop(0)

    def secret(self, prompt):
        return self.secrets.pop(0)

    def confirm(self, prompt):
        return self.confirms.pop(0)

    def choose(self, prompt, options):
        return self.chooses.pop(0)


class FakeClient:
    base_url = "https://ledger.example.com"

    def __init__(self, fail=False, fail_capture=False):
        self.calls: list[tuple] = []
        self.fail, self.fail_capture = fail, fail_capture

    def put_capture(self, g, png):
        if self.fail_capture:
            raise UploadError("업로드 실패 500")
        self.calls.append(("capture", g, png))

    def put_bundle(self, g, bundle):
        if self.fail:
            raise UploadError("업로드 실패 500")
        self.calls.append(("bundle", g, bundle))

    def put_avatar(self, g, member_id, png):
        self.calls.append(("avatar", g, member_id))

    def set_password(self, g, password):
        self.calls.append(("password", g, password))


TXS = [deposit("2026-01-10T10:00", "회원일", 20000, balance=120000),
       tx("2026-01-31T00:00", 50, "예금이자", balance=120050)]


@pytest.fixture
def root(tmp_path: Path) -> Path:
    (tmp_path / "config").mkdir()
    (tmp_path / "config" / "category_rules.yml").write_text(
        json.dumps({**RULES, "categories": ["식비", "교통비", "기타"]}, ensure_ascii=False), encoding="utf-8")
    save_ledger(make_ledger([member("m01", "회원일"), member("m02", "회원이")], opening=100000),
                tmp_path / "data" / "test" / "ledger.json")
    return tmp_path


class FakeCapture:
    def __init__(self, fail=False):
        self.calls: list[tuple] = []
        self.fail = fail

    def __call__(self, base_url, bundle, avatars):
        if self.fail:
            raise CaptureError("캡처 화면이 준비되지 않았습니다 (시간 초과).")
        self.calls.append((base_url, bundle, avatars))
        return b"PNG"


def context(root, console, client=None, txs=TXS, capture=None):
    return cmd.Context(root=root, console=console, client=client, now=lambda: datetime(2026, 2, 1, 9),
                       load_transactions=lambda path, pw: list(txs), capture=capture or FakeCapture())


def ledger_of(root):
    return load_ledger(root / "data" / "test" / "ledger.json")


def bundles(client):
    return [c for c in client.calls if c[0] == "bundle"]


FILE = Path("카카오뱅크_거래내역_N0_20260201090000.xlsx")


def test_apply_saves_and_uploads_once(root):
    client = FakeClient()
    assert cmd.apply(context(root, FakeConsole(confirms=[True]), client), "test", FILE)
    assert ledger_of(root)["dues"]["deposits"]["m01"] == {"2026-01": {"date": "2026-01-10", "amount": 20000}}
    assert len(bundles(client)) == 1 and bundles(client)[0][2]["group"]["id"] == "test"
    assert (root / "data" / "test" / "history").exists()  # 반영 직전 스냅샷

    console = FakeConsole()
    assert not cmd.apply(context(root, console, client), "test", FILE)  # 같은 파일 다시
    assert len(bundles(client)) == 1 and "이미 반영한 파일" in console.said[-1]


def test_apply_balance_mismatch_errors_without_saving(root):
    client, before = FakeClient(), ledger_of(root)
    txs = [deposit("2026-01-10T10:00", "회원일", 20000, balance=999)]
    with pytest.raises(cmd.CommandError, match="저장·업로드를 중단"):
        cmd.apply(context(root, FakeConsole(), client, txs), "test", FILE)
    assert ledger_of(root) == before and client.calls == []


def test_apply_cancel_does_not_save(root):
    client, console, before = FakeClient(), FakeConsole(confirms=[False]), ledger_of(root)
    assert not cmd.apply(context(root, console, client), "test", FILE)
    assert ledger_of(root) == before and client.calls == [] and "취소했어요" in console.said[-1]


def test_apply_with_nothing_new_does_not_save(root):
    client = FakeClient()
    cmd.apply(context(root, FakeConsole(confirms=[True]), client), "test", FILE)
    console = FakeConsole()
    assert not cmd.apply(context(root, console, client), "test", Path("겹친_20260202090000.xlsx"))
    assert len(bundles(client)) == 1 and "새로 반영할 거래가 없어요" in console.said[-1]


def test_apply_asks_owner_and_category(root):
    txs = [deposit("2026-01-10T10:00", "엄마이름", 20000, balance=120000),
           tx("2026-01-12T10:00", -8000, "일반이체", "OO택시", balance=112000)]
    console = FakeConsole(chooses=[1, 1], asks=["택시"], confirms=[True])  # 회원이 / 교통비 / 키워드
    cmd.apply(context(root, console, None, txs), "test", FILE)
    saved = ledger_of(root)
    assert saved["dues"]["deposits"]["m02"] == {"2026-01": {"date": "2026-01-10", "amount": 20000}}
    assert saved["group"]["category_overrides"] == {"택시": "교통비"}


def test_upload_failure_keeps_saved_ledger(root):
    with pytest.raises(cmd.CommandError):
        cmd.apply(context(root, FakeConsole(confirms=[True]), FakeClient(fail=True)), "test", FILE)
    assert "m01" in ledger_of(root)["dues"]["deposits"]  # 저장은 됐고 업로드만 실패


def test_undo_restores_previous_and_same_file_can_be_reapplied(root):
    client = FakeClient()
    cmd.apply(context(root, FakeConsole(confirms=[True]), client), "test", FILE)
    cmd.undo(context(root, FakeConsole(confirms=[True]), client), "test")
    assert ledger_of(root)["dues"]["deposits"] == {} and ledger_of(root)["imports"] == []
    assert cmd.apply(context(root, FakeConsole(confirms=[True]), client), "test", FILE)  # 명세 3.2
    assert len(bundles(client)) == 3


def test_undo_can_be_cancelled(root):
    cmd.apply(context(root, FakeConsole(confirms=[True]), None), "test", FILE)
    after = ledger_of(root)
    cmd.undo(context(root, FakeConsole(confirms=[False]), None), "test")
    assert ledger_of(root) == after


def test_member_lifecycle(root):
    client = FakeClient()
    cmd.member_add(context(root, FakeConsole(), client), "test", "회원삼", "취직", "2026-02")
    cmd.member_status(context(root, FakeConsole(), client), "test", "회원삼", "미취직", "2026-05")
    cmd.member_rename(context(root, FakeConsole(), client), "test", "m03", "회원셋")
    console = FakeConsole(confirms=[True], secrets=["new-group-password", "new-group-password"])
    cmd.member_leave(context(root, console, client), "test", "회원셋", "2026-08")
    m = ledger_of(root)["members"][-1]
    assert (m["id"], m["name"], m["joined"], m["left"]) == ("m03", "회원셋", "2026-02", "2026-08")
    assert m["status_history"] == [{"from": "2026-02", "status": "취직"},
                                   {"from": "2026-05", "status": "미취직"}]
    assert ("password", "test", "new-group-password") in client.calls
    assert len(bundles(client)) == 4  # 변경마다 업로드


@pytest.mark.parametrize("call, error", [
    (lambda ctx: cmd.member_add(ctx, "test", "회원일", "취직", "2026-02"), "같은 이름"),
    (lambda ctx: cmd.member_rename(ctx, "test", "m02", "회원일"), "같은 이름"),
    (lambda ctx: cmd.member_rename(ctx, "test", "m02", "  "), "비어"),
    (lambda ctx: cmd.upload(ctx, "BAD/ID"), "그룹 ID"),
    (lambda ctx: cmd.member_add(ctx, "test", "회원삼", "백수", "2026-02"), "알 수 없는 상태"),
    (lambda ctx: cmd.member_status(ctx, "test", "없는사람", "취직", "2026-02"), "찾을 수 없습니다"),
    (lambda ctx: cmd.member_leave(ctx, "test", "회원일", "2026-2"), "YYYY-MM"),
])
def test_member_input_errors(root, call, error):
    with pytest.raises(cmd.CommandError, match=error):
        call(context(root, FakeConsole(), FakeClient()))


def test_group_new_registers_password(root):
    client = FakeClient()
    console = FakeConsole(secrets=["group-password-1", "group-password-1"])
    cmd.group_new(context(root, console, client), "newg", "새 모임", {"일반": 30000}, "2026-12", 5000)
    saved = load_ledger(root / "data" / "newg" / "ledger.json")
    assert saved["group"]["dues_tiers"] == [{"from": "2026-12", "tiers": {"일반": 30000}}]
    assert saved["cashbook"]["opening_balance"] == 5000
    assert ("password", "newg", "group-password-1") in client.calls


def test_group_new_rejects_mismatched_password(root):
    console = FakeConsole(secrets=["group-password-1", "group-password-2"])
    with pytest.raises(cmd.CommandError, match="다릅니다"):
        cmd.group_new(context(root, console, FakeClient()), "newg", "새 모임", {"일반": 30000}, "2026-12", 0)
    assert not (root / "data" / "newg").exists()


def test_group_password_minimum_is_six(root):
    client = FakeClient()
    with pytest.raises(cmd.CommandError, match="6자 이상"):
        cmd.group_password(context(root, FakeConsole(secrets=["abcde"]), client), "test")
    cmd.group_password(context(root, FakeConsole(secrets=["abcdef", "abcdef"]), client), "test")
    assert client.calls == [("password", "test", "abcdef")]


def test_member_avatar_is_cropped_and_flagged(root, tmp_path):
    from PIL import Image

    Image.new("RGB", (400, 300), "white").save(tmp_path / "photo.jpg")
    client = FakeClient()
    cmd.member_avatar(context(root, FakeConsole(), client), "test", "회원일", tmp_path / "photo.jpg")
    with Image.open(root / "data" / "test" / "avatars" / "m01.png") as im:
        assert im.size == (256, 256)
    assert ("avatar", "test", "m01") in client.calls
    members = {m["id"]: m for m in bundles(client)[-1][2]["members"]}
    assert members["m01"]["has_avatar"] and not members["m02"]["has_avatar"]


def test_no_upload_mode_skips_upload(root):
    console, capture = FakeConsole(confirms=[True]), FakeCapture()
    assert cmd.apply(context(root, console, None, capture=capture), "test", FILE)
    assert any("건너뛰었어요" in s for s in console.said)
    assert capture.calls == []


def test_apply_captures_then_uploads_capture_before_bundle(root):
    from PIL import Image

    (root / "data" / "test" / "avatars").mkdir()
    Image.new("RGB", (8, 8)).save(root / "data" / "test" / "avatars" / "m02.png")
    client, capture = FakeClient(), FakeCapture()
    cmd.apply(context(root, FakeConsole(confirms=[True]), client, capture=capture), "test", FILE)
    assert [c[0] for c in client.calls] == ["capture", "bundle"]  # 명세 2.3: 캡처 먼저
    assert client.calls[0] == ("capture", "test", b"PNG")
    base_url, bundle, avatars = capture.calls[0]
    assert base_url == client.base_url and bundle == client.calls[1][2]  # 찍은 묶음 = 올린 묶음
    assert list(avatars) == ["m02"] and avatars["m02"].startswith("data:image/png;base64,")
    assert (root / "data" / "test" / "share" / "latest.png").read_bytes() == b"PNG"


def test_capture_failure_uploads_nothing_but_keeps_saved_ledger(root):
    client = FakeClient()
    with pytest.raises(cmd.CommandError, match="sage.py upload test"):
        cmd.apply(context(root, FakeConsole(confirms=[True]), client, capture=FakeCapture(fail=True)),
                  "test", FILE)
    assert client.calls == []
    assert "m01" in ledger_of(root)["dues"]["deposits"]


def test_capture_upload_failure_does_not_upload_bundle(root):
    client = FakeClient(fail_capture=True)
    with pytest.raises(cmd.CommandError):
        cmd.apply(context(root, FakeConsole(confirms=[True]), client), "test", FILE)
    assert client.calls == []


def test_upload_without_summary_skips_capture(root):
    client, capture, console = FakeClient(), FakeCapture(), FakeConsole()
    cmd.upload(context(root, console, client, capture=capture), "test")  # 반영한 거래내역이 없음
    assert capture.calls == [] and [c[0] for c in client.calls] == ["bundle"]
    assert any("캡처는 건너뛰었어요" in s for s in console.said)


def test_upload_with_summary_month_captures_that_month(root):
    client, capture = FakeClient(), FakeCapture()
    cmd.upload(context(root, FakeConsole(), client, capture=capture), "test", "2026-01")
    assert [c[0] for c in client.calls] == ["capture", "bundle"]
    assert bundles(client)[0][2]["summary"]["month"] == "2026-01"
    assert capture.calls[0][1]["summary"]["month"] == "2026-01"


@pytest.mark.parametrize("month, msg", [("2026-1", "YYYY-MM"), ("2026-02", "지난달"), ("2025-12", "지난달")])
def test_upload_summary_month_rejects_bad_month(root, month, msg):
    client = FakeClient()
    with pytest.raises(cmd.CommandError, match=msg):
        cmd.upload(context(root, FakeConsole(), client), "test", month)  # 지금 = 2026-02
    assert client.calls == []


def test_upload_summary_month_only_without_imports(root):
    assert cmd.apply(context(root, FakeConsole(confirms=[True]), FakeClient()), "test", FILE)
    client = FakeClient()
    with pytest.raises(cmd.CommandError, match="반영 기록이 없는"):
        cmd.upload(context(root, FakeConsole(), client), "test", "2026-01")
    assert client.calls == []


def test_ledger_group_id_must_match_folder(root):
    ledger = ledger_of(root)
    ledger["group"]["id"] = "other"
    save_ledger(ledger, root / "data" / "test" / "ledger.json")
    with pytest.raises(cmd.CommandError, match="폴더 이름"):
        cmd.upload(context(root, FakeConsole(), FakeClient()), "test")


@pytest.mark.parametrize("url, ok", [("https://ledger.example.com", True), ("http://localhost:8787", True),
                                     ("http://ledger.example.com", False)])
def test_upload_client_requires_https(url, ok):
    from SageLedger.pc_api import UploadClient

    if ok:
        UploadClient(url, "token")
    else:
        with pytest.raises(UploadError, match="https"):
            UploadClient(url, "token")


# --- 4.4 카톡 자동 전송 -----------------------------------------------------------------------

class FakeKakao:
    def __init__(self):
        self.calls: list[tuple] = []

    def ensure_ready(self):
        self.calls.append(("ready",))

    def open_room(self, room):
        self.calls.append(("open", room))
        return 7

    def send_file(self, hwnd, path):
        self.calls.append(("file", hwnd, Path(path).read_bytes()))

    def send_text(self, hwnd, text):
        self.calls.append(("text", hwnd, text))

    def close_room(self, hwnd):
        self.calls.append(("close", hwnd))


def share_state(state="ready", month="2026-11", prev=None, summary="11월 문구"):
    return {"name": "테스트 모임", "share": {"state": state, "month": month, "opens_at": "", "done_at": None,
                                          "next_opens_at": None},
            "summary": summary if state in ("ready", "done") else None, "prev": prev}


class ShareClient(FakeClient):
    def __init__(self, reply, capture=b"PNG", fail_done=False):
        super().__init__()
        self.reply, self.capture, self.fail_done = reply, capture, fail_done

    def get_share(self, g):
        return self.reply

    def get_capture(self, g, month=None):
        self.calls.append(("get_capture", g, month))
        return self.capture

    def mark_done(self, g, month=None):
        if self.fail_done:
            raise UploadError("업로드 실패 409")
        self.calls.append(("done", g, month))
        return {}


def share_ctx(root, client, kakao, confirms=(True,)):
    (root / "config" / "groups.yml").write_text("groups:\n  test:\n    kakao_room: 테스트방\n",
                                                encoding="utf-8")
    ctx = context(root, FakeConsole(confirms=confirms), client)
    ctx.kakao = lambda: kakao
    return ctx


def test_share_sends_image_then_text_then_marks_done(root):
    client, kakao = ShareClient(share_state()), FakeKakao()
    cmd.share(share_ctx(root, client, kakao), ["test"])
    assert kakao.calls == [("ready",), ("open", "테스트방"), ("file", 7, b"PNG"), ("text", 7, "11월 문구"),
                           ("close", 7)]
    assert ("get_capture", "test", None) in client.calls and ("done", "test", None) in client.calls


def test_share_prev_month_uses_prev_summary_and_capture(root):
    prev = {"month": "2026-10", "done_at": None, "summary": "10월 문구"}
    client, kakao = ShareClient(share_state(state="needs_import", prev=prev)), FakeKakao()
    cmd.share(share_ctx(root, client, kakao), ["test"], month="2026-10")
    assert ("text", 7, "10월 문구") in kakao.calls
    assert ("get_capture", "test", "2026-10") in client.calls and ("done", "test", "2026-10") in client.calls


@pytest.mark.parametrize("reply, month, why", [
    (share_state(state="locked"), None, "잠겨"),
    (share_state(state="needs_import"), None, "반영해야"),
    (share_state(state="done"), None, "이미 보냈어요"),
    (share_state(prev={"month": "2026-10", "done_at": None, "summary": ""}), "2026-09",
     "보낼 수 있는 달: 2026-11, 2026-10"),
])
def test_share_skips_what_server_does_not_allow(root, reply, month, why):
    client, kakao = ShareClient(reply), FakeKakao()
    ctx = share_ctx(root, client, kakao)
    cmd.share(ctx, ["test"], month=month)
    assert kakao.calls == [] and not [c for c in client.calls if c[0] in ("get_capture", "done")]
    assert any(why in s for s in ctx.console.said)


def test_share_resend_done_month_only_when_asked(root):
    client, kakao = ShareClient(share_state(state="done")), FakeKakao()
    cmd.share(share_ctx(root, client, kakao), ["test"], month="2026-11")
    assert ("text", 7, "11월 문구") in kakao.calls and ("done", "test", None) in client.calls


def test_share_dry_run_only_opens_room(root):
    client, kakao = ShareClient(share_state()), FakeKakao()
    cmd.share(share_ctx(root, client, kakao, confirms=()), ["test"], dry_run=True)
    assert kakao.calls == [("ready",), ("open", "테스트방"), ("close", 7)]
    assert not [c for c in client.calls if c[0] == "done"]


def test_share_cancel_sends_nothing(root):
    client, kakao = ShareClient(share_state()), FakeKakao()
    cmd.share(share_ctx(root, client, kakao, confirms=(False,)), ["test"])
    assert kakao.calls == [] and not [c for c in client.calls if c[0] == "done"]


def test_share_without_capture_skips(root):
    client, kakao = ShareClient(share_state(), capture=None), FakeKakao()
    ctx = share_ctx(root, client, kakao)
    cmd.share(ctx, ["test"])
    assert kakao.calls == [] and any("캡처 이미지가 없어요" in s for s in ctx.console.said)


def test_share_done_failure_is_reported_not_raised(root):
    client, kakao = ShareClient(share_state(), fail_done=True), FakeKakao()
    ctx = share_ctx(root, client, kakao)
    cmd.share(ctx, ["test"])
    assert ("text", 7, "11월 문구") in kakao.calls
    assert any("[보냈어요]" in s for s in ctx.console.said)


def test_share_needs_upload_client(root):
    with pytest.raises(cmd.CommandError, match="no-upload"):
        cmd.share(context(root, FakeConsole(), None), ["test"])


def test_all_groups_lists_ledgers(root):
    assert cmd.all_groups(context(root, FakeConsole(), FakeClient())) == ["test"]


class FailingKakao(FakeKakao):
    """두 번째 방에서 문구를 보내다 실패하는 카톡."""
    def send_text(self, hwnd, text):
        if len([c for c in self.calls if c[0] == "text"]) == 1:
            raise cmd.CommandError("클립보드 잠김")
        super().send_text(hwnd, text)


def multi_ctx(root, client, kakao):
    (root / "config" / "groups.yml").write_text(
        "groups:\n  test:\n    kakao_room: 방1\n  two:\n    kakao_room: 방2\n  three:\n    kakao_room: 방3\n",
        encoding="utf-8")
    ctx = context(root, FakeConsole(confirms=(True,)), client)
    ctx.kakao = lambda: kakao
    return ctx


def test_share_stops_on_kakao_failure_and_lists_the_rest(root):
    client, kakao = ShareClient(share_state()), FailingKakao()
    ctx = multi_ctx(root, client, kakao)
    with pytest.raises(cmd.CommandError, match="카톡 전송 실패"):
        cmd.share(ctx, ["test", "two", "three"])
    # 실패한 two 는 완료 표시 안 함
    assert [c for c in client.calls if c[0] == "done"] == [("done", "test", None)]
    assert ("open", "방3") not in kakao.calls
    assert any("보내지 않은 그룹: three" in s for s in ctx.console.said)


def test_share_dedupes_groups(root):
    client, kakao = ShareClient(share_state()), FakeKakao()
    cmd.share(share_ctx(root, client, kakao), ["test", "test"])
    assert [c[0] for c in kakao.calls].count("text") == 1


def test_share_warns_when_done_reply_differs(root):
    class Moved(ShareClient):
        def mark_done(self, g, month=None):
            return {"share": {"month": "2026-11", "state": "ready"}, "prev": None}  # 그새 다시 반영됨
    client, kakao = Moved(share_state()), FakeKakao()
    ctx = share_ctx(root, client, kakao)
    cmd.share(ctx, ["test"])
    assert any("그사이 장부가 바뀌어" in s for s in ctx.console.said)


def test_share_skip_mentions_unsent_prev(root):
    prev = {"month": "2026-10", "done_at": None, "summary": "10월 문구"}
    client, kakao = ShareClient(share_state(state="locked", prev=prev)), FakeKakao()
    ctx = share_ctx(root, client, kakao)
    cmd.share(ctx, ["test"])
    assert any("2026-10 정산은 아직 안 보냈어요 (--month 2026-10)" in s for s in ctx.console.said)


def test_share_adds_group_password_under_link_only_when_sending(root):
    text = "📢 정리 완료\n\n자세한 장부는 아래 주소에서 볼 수 있어요.\n🔗 https://ledger.example.com\n\n끝"
    client, kakao = ShareClient(share_state(summary=text)), FakeKakao()
    (root / "config" / "groups.yml").write_text(
        "groups:\n  test:\n    kakao_room: 테스트방\n    read_pw_env: TEST_PW\n", encoding="utf-8")
    ctx = context(root, FakeConsole(confirms=(True,)), client)
    ctx.kakao, ctx.env = (lambda: kakao), {"TEST_PW": "pw-1234"}
    cmd.share(ctx, ["test"])
    sent = [c[2] for c in kakao.calls if c[0] == "text"][0]
    assert "🔗 https://ledger.example.com\n🔑 비밀번호: pw-1234\n\n끝" in sent
    assert not any("pw-1234" in s for s in ctx.console.said)  # 화면에는 비밀번호를 보이지 않는다


def test_share_without_password_warns_and_sends_plain(root):
    client, kakao = ShareClient(share_state()), FakeKakao()
    ctx = share_ctx(root, client, kakao)
    cmd.share(ctx, ["test"])
    assert ("text", 7, "11월 문구") in kakao.calls
    assert any("비밀번호 줄 없이" in s for s in ctx.console.said)


def test_share_warns_when_summary_has_no_link_line(root):
    client, kakao = ShareClient(share_state()), FakeKakao()  # "11월 문구": 주소 줄 없음
    (root / "config" / "groups.yml").write_text(
        "groups:\n  test:\n    kakao_room: 테스트방\n    read_pw_env: TEST_PW\n", encoding="utf-8")
    ctx = context(root, FakeConsole(confirms=(True,)), client)
    ctx.kakao, ctx.env = (lambda: kakao), {"TEST_PW": "pw-1234"}
    cmd.share(ctx, ["test"])
    assert ("text", 7, "11월 문구") in kakao.calls
    assert any("장부 주소 줄이 없어" in s for s in ctx.console.said)
