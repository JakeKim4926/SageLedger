"""관리자 PC 명령 (docs/spec.md 3장). sage.py 가 부른다.

입출력·업로드·시계는 Context 로 받는다 (테스트 가능하게).

모든 변경은 같은 순서로 끝난다: 장부 저장(이전 파일은 history/ 스냅샷) → 캡처 → 캡처·묶음 업로드.
캡처나 업로드만 실패하면 저장은 그대로 두고 `sage.py upload <그룹>` 으로 다시 올리면 된다.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path
from typing import Callable, Optional, Protocol

from .config_loader import load_yaml
from .kakao_parser import parse_kakaobank_transactions
from .ledger import (
    SCHEMA_VERSION,
    load_ledger,
    restore_latest_snapshot,
    save_ledger,
    ym_from_index,
    ym_index,
    ym_of,
)
from .ledger_compute import apply_transactions
from .ledger_convert import convert, roster_and_tiers
from .ledger_report import build_bundle, validate_bundle
from .models import KakaoTransaction
from .pc_api import UploadClient, UploadError
from .pc_capture import CaptureError, avatar_data_urls, capture_page

YM = re.compile(r"^\d{4}-(0[1-9]|1[0-2])$")
ID = re.compile(r"^[a-z0-9][a-z0-9_-]{0,31}$")  # contracts/bundle.schema.json $defs/id
MIN_GROUP_PASSWORD = 6  # 서버 최소와 같다. 기존 장부 read 비밀번호를 그대로 쓴다 (명세 5장, 2026-11-28)


class Console(Protocol):
    def say(self, text: str) -> None: ...
    def ask(self, prompt: str) -> str: ...
    def secret(self, prompt: str) -> str: ...
    def confirm(self, prompt: str) -> bool: ...
    def choose(self, prompt: str, options: list[str]) -> Optional[int]: ...  # None = 건너뛰기


class CommandError(RuntimeError):
    pass


class Kakao(Protocol):
    """PC 카카오톡 창 조작 (kakao_sender). 테스트에서는 가짜로 바꾼다."""
    def ensure_ready(self) -> None: ...
    def open_room(self, room: str) -> int: ...
    def send_file(self, room_hwnd: int, path: Path) -> None: ...
    def send_text(self, room_hwnd: int, text: str) -> None: ...
    def close_room(self, room_hwnd: int) -> None: ...


class PcKakao:
    """실제 PC 카카오톡. pywin32 는 Windows 에만 있어서 쓸 때 불러온다."""
    def __init__(self) -> None:
        from . import kakao_sender
        self._k = kakao_sender

    def ensure_ready(self) -> None:
        self._call(self._k.ensure_kakao_ready)

    def open_room(self, room: str) -> int:
        return self._call(self._k.open_room, room)

    def send_file(self, room_hwnd: int, path: Path) -> None:
        self._call(self._k.send_file, room_hwnd, path)

    def send_text(self, room_hwnd: int, text: str) -> None:
        self._call(self._k.send_text, room_hwnd, text)

    def close_room(self, room_hwnd: int) -> None:
        self._call(self._k.close_room, room_hwnd)

    @staticmethod
    def _call(fn, *args):
        """카톡 창 조작 오류(KakaoNotReady, 클립보드 잠김 같은 pywin32 오류)를 모두 CommandError 로."""
        try:
            return fn(*args)
        except Exception as e:
            raise CommandError(str(e) or type(e).__name__) from None


@dataclass
class Context:
    root: Path  # data/, input/, config/ 가 있는 폴더
    console: Console
    client: Optional[UploadClient]  # None 이면 업로드하지 않음 (--no-upload)
    now: Callable[[], datetime] = datetime.now
    load_transactions: Callable[[Path, Optional[str]], list[KakaoTransaction]] = field(
        default=lambda path, pw: parse_kakaobank_transactions(path, password=pw))
    env: dict = field(default_factory=dict)  # .env 값 (거래내역 파일 비번)
    capture: Callable[[str, dict, dict], bytes] = capture_page  # (API 주소, 묶음, 아바타) → PNG (명세 7.2)
    kakao: Callable[[], Kakao] = PcKakao  # 카톡 자동 전송 (명세 4.4). 보낼 때만 만든다

    def ledger_path(self, g: str) -> Path:
        return self.root / "data" / g / "ledger.json"

    def rules_path(self, g: str) -> Path:
        return self.root / "data" / g / "rules.md"

    def avatar_path(self, g: str, member_id: str) -> Path:
        return self.root / "data" / g / "avatars" / f"{member_id}.png"

    def share_path(self, g: str) -> Path:
        return self.root / "data" / g / "share" / "latest.png"

    def send_path(self, g: str, month: str) -> Path:
        """카톡으로 보낼 캡처 (서버에서 받은 것)"""
        return self.root / "data" / g / "share" / f"send-{month}.png"

    def category_rules(self) -> dict:
        return load_yaml(self.root / "config" / "category_rules.yml")


# --- 공통 -------------------------------------------------------------------------------------

def check_group_id(g: str) -> str:
    if not ID.match(g):
        raise CommandError(f"그룹 ID 는 영문 소문자·숫자·-_ 로 32자 이내: {g}")
    return g


def _load(ctx: Context, g: str) -> dict:
    path = ctx.ledger_path(check_group_id(g))
    if not path.exists():
        raise CommandError(f"장부가 없습니다: {path} (sage.py group new / group import 로 먼저 만드세요)")
    try:
        ledger = load_ledger(path)
    except ValueError as e:
        raise CommandError(str(e)) from None
    if ledger["group"]["id"] != g:
        raise CommandError(f"장부의 그룹 ID({ledger['group']['id']})가 폴더 이름({g})과 다릅니다: {path}")
    return ledger


def _commit(ctx: Context, g: str, ledger: dict, what: str) -> None:
    """저장 → 업로드. 업로드만 실패하면 저장은 유지하고 알려준다."""
    save_ledger(ledger, ctx.ledger_path(g), now=ctx.now())
    ctx.console.say(f"저장했어요: {what}")
    _upload(ctx, g, ledger)


def _upload(ctx: Context, g: str, ledger: dict, summary_month: Optional[str] = None) -> None:
    if ctx.client is None:
        ctx.console.say("업로드는 건너뛰었어요 (--no-upload).")
        return
    rules = ctx.rules_path(g).read_text(encoding="utf-8") if ctx.rules_path(g).exists() else ""
    avatars = frozenset(m["id"] for m in ledger["members"] if ctx.avatar_path(g, m["id"]).exists())
    bundle = build_bundle(ledger, rules, ctx.now(), avatars=avatars, summary_month=summary_month,
                          site_url=ctx.client.base_url)
    retry = f"sage.py upload {g}" + (f" --summary-month {summary_month}" if summary_month else "")
    try:
        validate_bundle(bundle)
    except ValueError as e:  # 값은 빼고 위치만 (validate_bundle 이 그렇게 만든다)
        raise CommandError(f"{e}\n저장은 끝났어요. 원인을 고친 뒤 `{retry}` 로 다시 올리세요.") from None
    png = _capture(ctx, g, bundle, avatars, retry)
    try:
        if png is not None:
            # 캡처가 먼저: 묶음이 보이면 그에 맞는 캡처도 올라가 있다 (명세 2.3)
            ctx.client.put_capture(g, png)
        ctx.client.put_bundle(g, bundle)
    except UploadError as e:
        ctx.console.say(f"{e}\n저장은 끝났어요. 연결을 확인한 뒤 `{retry}` 로 다시 올리세요.")
        raise CommandError("업로드 실패") from None
    ctx.console.say("웹에 올렸어요.")


def _capture(ctx: Context, g: str, bundle: dict, avatars: frozenset[str], retry: str) -> Optional[bytes]:
    """P7. 실패하면 묶음도 올리지 않는다 (옛 캡처가 새 묶음과 함께 단톡방에 나가지 않게)."""
    if bundle["summary"] is None:  # 반영한 거래내역이 없으면 월말 요약도 없다
        ctx.console.say("월말 요약이 없어 캡처는 건너뛰었어요.")
        return None
    try:
        png = ctx.capture(ctx.client.base_url, bundle,
                          avatar_data_urls({mid: ctx.avatar_path(g, mid) for mid in sorted(avatars)}))
    except CaptureError as e:
        raise CommandError(f"{e}\n저장은 끝났어요. 원인을 고친 뒤 `{retry}` 로 다시 올리세요.") from None
    ctx.share_path(g).parent.mkdir(parents=True, exist_ok=True)
    ctx.share_path(g).write_bytes(png)
    return png


def _member(ledger: dict, who: str) -> dict:
    found = [m for m in ledger["members"] if who in (m["id"], m["name"])]
    if len(found) != 1:
        raise CommandError(f"회원을 찾을 수 없습니다: {who}")
    return found[0]


def _check_ym(value: str, what: str) -> str:
    if not YM.match(value):
        raise CommandError(f"{what}은(는) YYYY-MM 형식이어야 합니다: {value}")
    return value


def _check_new_name(ledger: dict, name: str) -> str:
    """같은 그룹 안에 같은 이름은 안 된다 (탈퇴 회원 포함 — 탈퇴월 전 거래에서 매칭이 모호해짐)."""
    name = name.strip()
    if not name:
        raise CommandError("이름이 비어 있습니다.")
    if any(m["name"] == name for m in ledger["members"]):
        raise CommandError(f"같은 이름의 회원이 이미 있습니다 (탈퇴 회원 포함): {name}")
    return name


def _check_status(ledger: dict, status: str) -> str:
    tiers = ledger["group"]["dues_tiers"][-1]["tiers"]
    if status not in tiers:
        raise CommandError(f"알 수 없는 상태: {status} (가능: {', '.join(tiers)})")
    return status


def _ask_new_password(ctx: Context) -> str:
    pw = ctx.console.secret(f"그룹 비밀번호 ({MIN_GROUP_PASSWORD}자 이상): ")
    if len(pw) < MIN_GROUP_PASSWORD:
        raise CommandError(f"비밀번호는 {MIN_GROUP_PASSWORD}자 이상이어야 합니다.")
    if ctx.console.secret("한 번 더: ") != pw:
        raise CommandError("두 비밀번호가 다릅니다.")
    return pw


# --- 3.1 장부 반영 ----------------------------------------------------------------------------

def latest_kakao_file(ctx: Context, g: str) -> Path:
    files = sorted((ctx.root / "input" / g).glob("카카오뱅크_거래내역*.xlsx"),
                   key=lambda p: p.stat().st_mtime)
    if not files:
        raise CommandError(f"거래내역 파일이 없습니다: {ctx.root / 'input' / g}/카카오뱅크_거래내역*.xlsx")
    return files[-1]


def apply(ctx: Context, g: str, kakao: Optional[Path] = None) -> bool:
    """P1~P8. 반영해서 저장했으면 True."""
    con = ctx.console
    ledger = _load(ctx, g)
    kakao = kakao or latest_kakao_file(ctx, g)
    pw_env = ledger["group"].get("kakao_pw_env") or "KAKAO_PASSWORD"
    txs = ctx.load_transactions(kakao, ctx.env.get(pw_env))  # P1
    con.say(f"{kakao.name}: 거래 {len(txs)}건")

    def ask_owner(tx: KakaoTransaction, members: list[dict], reason: str) -> Optional[str]:
        con.say(f"\n[누구 입금?] {tx.traded_at:%m/%d %H:%M} {tx.amount:,}원 '{tx.description}' — {reason}")
        i = con.choose("이 입금은 누구 것인가요?", [m["name"] for m in members])
        return members[i]["id"] if i is not None else None

    def ask_memo(name: str, tx: KakaoTransaction) -> str:
        con.say(f"\n[회비 아닌 입금] {name} {tx.amount:,}원 (메모 X)")
        return con.ask("세부내역 (빈칸 = 검토로 남김): ")

    categories = ctx.category_rules().get("categories") or []

    def ask_category(tx: KakaoTransaction) -> Optional[tuple[str, str]]:
        if not categories:  # config/category_rules.yml 에 categories 가 없으면 묻지 않고 기본 분류
            return None
        con.say(f"\n[지출 분류] {tx.traded_at:%m/%d} {tx.expense:,}원 '{tx.description}'")
        i = con.choose("무슨 분류인가요? (고른 분류는 이 내용으로 다음부터 자동 분류)", categories)
        if i is None:
            return None
        keyword = con.ask(f"자동 분류에 쓸 키워드 (빈칸 = '{tx.description}'): ").strip() or tx.description
        return categories[i], keyword

    new, res = apply_transactions(  # P2, P3
        ledger, txs, ctx.category_rules(), source_file=kakao.name, now=ctx.now(),
        resolve_memo=ask_memo, resolve_unmatched=ask_owner, resolve_category=ask_category)

    if res.skipped:
        con.say("이미 반영한 파일이에요. 바뀐 것이 없습니다.")
        return False
    if not res.changed:
        con.say("새로 반영할 거래가 없어요. 저장·업로드하지 않습니다.")
        return False

    new_rows = new["cashbook"]["entries"][len(ledger["cashbook"]["entries"]):]  # P4 미리보기
    con.say(f"\n개인 입금 {res.personal_written}칸, 입출금 {res.transaction_written}행을 새로 씁니다.")
    for e in new_rows:
        con.say(f"  {e['date']}  {e['kind']}  {e['category']}  {e['amount']:,}원")
    for n in res.notes:
        con.say(f"  참고: {n}")
    if res.reviews:
        con.say(f"  검토 필요 {len(res.reviews)}건 (웹 대시보드에 개수가 보입니다)")
    con.say(f"반영 후 잔액: 장부 {res.ledger_balance:,}원 / 은행 {res.bank_balance:,}원")

    if not res.balance_ok:  # P5
        diff = res.ledger_balance - res.bank_balance
        raise CommandError(f"잔액이 {diff:+,}원 다릅니다. 저장·업로드를 중단합니다.")
    if not con.confirm("이대로 저장하고 웹에 올릴까요?"):
        con.say("취소했어요. 아무것도 바꾸지 않았습니다.")
        return False
    _commit(ctx, g, new, f"{g} 장부에 {kakao.name} 반영")  # P6~P8
    return True


def undo(ctx: Context, g: str) -> None:
    """3.2 되돌리기: 마지막 저장(반영·회원 변경 등) 직전 스냅샷으로 돌리고 다시 올린다.

    지금 장부는 남지 않는다.
    """
    _load(ctx, g)
    snaps = sorted((ctx.ledger_path(g).parent / "history").glob(f"*_{ctx.ledger_path(g).name}"))
    if not snaps:
        raise CommandError("되돌릴 스냅샷이 없습니다.")
    when = snaps[-1].name[:17]
    if not ctx.console.confirm(f"마지막 저장 직전({when})으로 되돌릴까요? 지금 장부는 남지 않아요."):
        ctx.console.say("취소했어요.")
        return
    restore_latest_snapshot(ctx.ledger_path(g))
    ctx.console.say("되돌렸어요.")
    _upload(ctx, g, _load(ctx, g))


def upload(ctx: Context, g: str, summary_month: Optional[str] = None) -> None:
    """summary_month: 반영 기록이 없는 엑셀 이전 장부의 지난달 요약을 만들어 올린다 (명세 4.4)."""
    ledger = _load(ctx, g)
    if summary_month is not None:
        _check_ym(summary_month, "요약 달")
        if ledger.get("imports"):
            raise CommandError("--summary-month 는 반영 기록이 없는 장부(엑셀에서 옮긴 장부)에서만 씁니다.")
        last_month = ym_from_index(ym_index(ym_of(ctx.now())) - 1)
        if summary_month != last_month:
            raise CommandError(f"요약 달은 지난달({last_month})만 지정할 수 있습니다: {summary_month}")
    _upload(ctx, g, ledger, summary_month)


# --- 4.4 카톡 자동 전송 ------------------------------------------------------------------------

def all_groups(ctx: Context) -> list[str]:
    """장부가 있는 그룹 (data/<그룹>/ledger.json)."""
    return sorted(p.parent.name for p in (ctx.root / "data").glob("*/ledger.json") if ID.match(p.parent.name))


def _share_target(reply: dict, month: Optional[str]) -> tuple[Optional[tuple[str, str, bool]], str]:
    """보낼 (달, 문구, 직전 달인가) 와, 못 보내면 그 이유.

    판단은 서버가 준 공유 상태 그대로다 (웹 공유 화면과 같다).
    """
    s, prev = reply["share"], reply.get("prev")
    m = s["month"]
    if month is None or month == m:
        if s["state"] == "ready" or (s["state"] == "done" and month == m):
            return (m, reply["summary"] or "", False), ""
        if s["state"] == "done":
            why = f"{m} 정산은 이미 보냈어요 (다시 보내려면 --month {m})"
        elif s["state"] == "locked":
            why = f"{m} 정산은 아직 잠겨 있어요 (말일 0시에 열려요)"
        else:
            why = f"PC에서 {m} 말일 이후 거래내역을 반영해야 해요"
        # 웹 대시보드의 직전 달 줄처럼, 아직 안 보낸 직전 달을 알려 준다
        if prev and prev["done_at"] is None:
            why += f". {prev['month']} 정산은 아직 안 보냈어요 (--month {prev['month']})"
        return None, why
    if prev and month == prev["month"]:
        return (month, prev["summary"], True), ""
    can = f"{m}" + (f", {prev['month']}" if prev else "")
    return None, f"{month} 정산은 지금 보낼 수 없어요 (보낼 수 있는 달: {can})"


def _with_password(text: str, password: Optional[str]) -> str:
    """장부 주소 줄(🔗) 바로 아래에 그룹 비밀번호 줄을 넣는다.

    비밀번호는 서버·묶음에 두지 않고 PC 카톡으로 보낼 때만 붙인다.
    """
    if not password:
        return text
    lines = text.split("\n")
    for i, line in enumerate(lines):
        if line.startswith("🔗 "):
            return "\n".join([*lines[:i + 1], f"🔑 비밀번호: {password}", *lines[i + 1:]])
    return text


def _done_matches(reply: dict, month: str, is_prev: bool) -> bool:
    """완료 표시 응답이 보낸 달을 완료로 적었는가 (계획과 전송 사이에 묶음이 바뀌면 다를 수 있다)."""
    if is_prev:
        p = reply.get("prev")
        return bool(p) and p["month"] == month and p["done_at"] is not None
    s = reply.get("share") or {}
    return s.get("month") == month and s.get("state") == "done"


def share(ctx: Context, groups: list[str], month: Optional[str] = None, dry_run: bool = False) -> None:
    """서버에서 정산 문구·캡처를 받아 PC 카톡 단톡방으로 이미지 → 문구 순으로 보내고
    완료로 표시한다 (명세 4.4).

    month: 직전 달 다시 보내기, 또는 이미 보낸 보는 달 다시 보내기. dry_run: 방 열기까지만.
    카톡 단계에서 실패하면 화면 상태를 믿을 수 없어서 멈추고, 남은 그룹을 알려 준다.
    """
    from .config import load_room

    if ctx.client is None:
        raise CommandError("--no-upload 로는 보낼 수 없어요 (서버에서 문구·이미지를 받아야 해요).")
    if month is not None:
        _check_ym(month, "보낼 달")
    say = ctx.console.say
    plan: list[tuple[str, str, str, str, bool, Path]] = []
    for g in dict.fromkeys(groups):  # 같은 그룹을 두 번 적어도 한 번만
        check_group_id(g)
        target, why = _share_target(ctx.client.get_share(g), month)
        if target is None:
            say(f"- {g}: 건너뜀 — {why}")
            continue
        m, text, is_prev = target
        _check_ym(m, "서버가 준 달")
        groups_yml = ctx.root / "config" / "groups.yml"
        try:
            room = load_room(g, groups_yml)
        except KeyError as e:
            say(f"- {g}: 건너뜀 — {e.args[0]}")
            continue
        # 그룹 비밀번호 = 기존 엑셀 장부의 read 비밀번호 (명세 5장). 없으면 비밀번호 줄 없이 보낸다
        pw = ctx.env.get((load_yaml(groups_yml)["groups"][g] or {}).get("read_pw_env", ""))
        if not pw:
            say(f"- {g}: 비밀번호를 .env 에서 찾지 못해 비밀번호 줄 없이 보내요")
        elif "\n🔗 " not in f"\n{text}":
            say(f"- {g}: 문구에 장부 주소 줄이 없어 주소·비밀번호 줄 없이 보내요 "
                f"(넣으려면 `sage.py upload {g}` 로 다시 올려 주세요)")
        text = _with_password(text, pw)
        png = ctx.client.get_capture(g, m if is_prev else None)
        if png is None:
            say(f"- {g}: 건너뜀 — {m} 캡처 이미지가 없어요 (`sage.py upload {g}` 로 다시 올려 주세요)")
            continue
        path = ctx.send_path(g, m)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(png)
        plan.append((g, room, m, text, is_prev, path))

    if not plan:
        say("보낼 모임이 없어요.")
        return
    how = "방 열기까지만" if dry_run else "캡처 이미지 → 정산 문구, 보낸 뒤 웹에 완료 표시"
    say(f"전송 계획 ({how}):")
    for g, room, m, _, is_prev, _ in plan:
        say(f"  - {g}: {m} 정산{' (지난달)' if is_prev else ''} → '{room}'")
    ask = "위 내용을 각 단톡방으로 보낼까요? 보내는 동안 키보드·마우스를 건드리지 마세요."
    if not dry_run and not ctx.console.confirm(ask):
        say("보내지 않았어요.")
        return

    kakao = ctx.kakao()
    kakao.ensure_ready()
    results: list[str] = []
    for i, (g, room, m, text, is_prev, path) in enumerate(plan):
        try:
            hwnd = kakao.open_room(room)
            if not dry_run:
                kakao.send_file(hwnd, path)
                kakao.send_text(hwnd, text)
            kakao.close_room(hwnd)  # 다음 방은 메인 창 하나에서 시작한다
            if dry_run:
                results.append(f"{g}: '{room}' 방을 열었다 닫았어요 (보내지 않음)")
                continue
        except CommandError as e:
            left = [p[0] for p in plan[i + 1:]]
            if dry_run:
                results.append(f"{g}: 방을 열지 못했어요 ({e})")
            else:
                results.append(f"{g}: 카톡으로 보내다 멈췄어요 ({e}). 이 방에 무엇이 갔는지 확인해 주세요")
            if left:
                results.append(f"{'열어 보지' if dry_run else '보내지'} 않은 그룹: {', '.join(left)}")
            _report(say, results, dry_run)
            raise CommandError("카톡 방 열기 실패" if dry_run else "카톡 전송 실패") from None
        try:
            done = ctx.client.mark_done(g, m if is_prev else None)
        except Exception as e:  # 연결·시간 초과·응답 형식 오류 모두: 보낸 건 이미 나갔다
            results.append(f"{g}: '{room}' 에 보냈지만 웹에 완료로 표시하지 못했어요 ({e}). "
                           "관리자 화면에서 [보냈어요]를 눌러 주세요")
            continue
        if not _done_matches(done, m, is_prev):
            results.append(f"{g}: '{room}' 에 {m} 정산을 보냈는데, 그사이 장부가 바뀌어 웹의 완료 표시가 "
                           "보낸 내용과 다를 수 있어요. 관리자 화면에서 확인해 주세요")
            continue
        results.append(f"{g}: {m} 정산을 '{room}' 에 보냈어요")
    _report(say, results, dry_run)


def _report(say: Callable[[str], None], results: list[str], dry_run: bool) -> None:
    say("결과:")
    for r in results:
        say(f"  - {r}")
    if not dry_run:
        say("각 단톡방에 이미지와 문구가 제대로 갔는지 한 번 확인해 주세요.")


# --- 3.3 그룹 관리 ----------------------------------------------------------------------------

def group_new(ctx: Context, g: str, name: str, tiers: dict[str, int], start: str, opening: int,
              kakao_pw_env: str = "KAKAO_PASSWORD") -> None:
    check_group_id(g)
    if ctx.ledger_path(g).exists():
        raise CommandError(f"이미 있는 그룹입니다: {ctx.ledger_path(g)}")
    _check_ym(start, "시작월")
    ledger = {
        "schema_version": SCHEMA_VERSION,
        "group": {"id": g, "name": name, "kakao_pw_env": kakao_pw_env,
                  "dues_tiers": [{"from": start, "tiers": dict(tiers)}], "category_overrides": {}},
        "members": [],
        "dues": {"months": {"first": start, "last": f"{start[:4]}-12"}, "deposits": {}},
        "cashbook": {"opening_balance": opening, "entries": []},
        "reviews": [], "imports": [],
    }
    password = _ask_new_password(ctx)
    try:
        _commit(ctx, g, ledger, f"새 그룹 {g}")
    except CommandError:
        ctx.console.say("비밀번호는 아직 등록되지 않았어요. "
                        f"업로드 뒤 `sage.py group password {g}` 로 등록하세요.")
        raise
    _set_password(ctx, g, password)


def group_import(ctx: Context, g: str, xlsx: Path, force: bool = False) -> None:
    """기존 엑셀 장부 → JSON (최초 이전에만). 웹에는 올리지 않는다 (확인·보정 후 upload)."""
    if ctx.ledger_path(check_group_id(g)).exists() and not force:
        raise CommandError(f"이미 장부가 있습니다: {ctx.ledger_path(g)} (덮어쓰려면 --force)")
    groups_yml = ctx.root / "config" / "groups.yml"
    if g not in (load_yaml(groups_yml).get("groups") or {}):
        raise CommandError(f"config/groups.yml 에 '{g}' 그룹이 없습니다.")
    roster, tiers = roster_and_tiers(groups_yml, g)
    read_pw = ctx.env.get(load_yaml(groups_yml)["groups"][g].get("read_pw_env", ""))
    ledger, check = convert(g, xlsx, read_pw, load_yaml(ctx.root / "config" / "sheet_mapping.yml"),
                            roster, tiers, now=ctx.now())
    save_ledger(ledger, ctx.ledger_path(g), now=ctx.now())
    ctx.console.say(f"변환했어요: {ctx.ledger_path(g)}")
    for k, v in check.items():
        ctx.console.say(f"  {k}: {v}")
    ctx.console.say("가입·탈퇴월, 상태 이력, 미납을 확인·보정한 뒤 `sage.py upload` 로 올리세요 "
                    "(명세 10장 6단계).")


def group_password(ctx: Context, g: str) -> None:
    _load(ctx, g)
    _set_password(ctx, g, _ask_new_password(ctx))


def _set_password(ctx: Context, g: str, password: str) -> None:
    if ctx.client is None:
        ctx.console.say("비밀번호 등록은 업로드가 필요해서 건너뛰었어요. "
                        "나중에 `sage.py group password` 로 등록하세요.")
        return
    try:
        ctx.client.set_password(g, password)
    except UploadError as e:
        raise CommandError(str(e)) from None
    ctx.console.say("그룹 비밀번호를 등록했어요. 기존 접속은 모두 로그아웃됩니다.")
    # 카톡 정산 문구의 비밀번호 줄은 .env 의 read 비밀번호를 쓴다 (명세 4.4)
    ctx.console.say("카톡 정산 문구에도 새 비밀번호가 나가도록 .env 의 이 그룹 read 비밀번호(groups.yml 의 "
                    "read_pw_env)도 같은 값으로 바꿔 주세요.")


def edit_rules(ctx: Context, g: str, open_editor: Callable[[Path], None]) -> None:
    ledger = _load(ctx, g)
    path = ctx.rules_path(g)
    if not path.exists():
        path.write_text(f"# {ledger['group']['name']} 회칙\n\n", encoding="utf-8")
    open_editor(path)
    ctx.console.say(f"회칙을 저장했어요: {path}")
    _upload(ctx, g, ledger)


# --- 3.4 회원 관리 ----------------------------------------------------------------------------

def member_add(ctx: Context, g: str, name: str, status: str, joined: str) -> None:
    ledger = _load(ctx, g)
    _check_ym(joined, "가입월")
    _check_status(ledger, status)
    name = _check_new_name(ledger, name)
    used = {m["id"] for m in ledger["members"]}
    mid = next(f"m{i:02d}" for i in range(1, 1000) if f"m{i:02d}" not in used)
    ledger["members"].append({"id": mid, "name": name, "joined": joined, "left": None,
                              "status_history": [{"from": joined, "status": status}]})
    _commit(ctx, g, ledger, f"회원 추가 {name} ({mid}, {joined}부터 {status})")


def member_status(ctx: Context, g: str, who: str, status: str, from_ym: str) -> None:
    ledger = _load(ctx, g)
    m = _member(ledger, who)
    _check_ym(from_ym, "적용 시작월")
    _check_status(ledger, status)
    history = [h for h in m["status_history"] if h["from"] != from_ym]
    history.append({"from": from_ym, "status": status})
    m["status_history"] = sorted(history, key=lambda h: h["from"])
    _commit(ctx, g, ledger, f"{m['name']} {from_ym}부터 {status}")


def member_leave(ctx: Context, g: str, who: str, month: str) -> None:
    ledger = _load(ctx, g)
    m = _member(ledger, who)
    m["left"] = _check_ym(month, "탈퇴월")
    _commit(ctx, g, ledger, f"{m['name']} {month}부터 탈퇴")
    if ctx.console.confirm("탈퇴한 회원도 그룹 비밀번호를 알고 있어요. 그룹 비밀번호도 바꿀까요?"):
        _set_password(ctx, g, _ask_new_password(ctx))


def member_rename(ctx: Context, g: str, who: str, new_name: str) -> None:
    ledger = _load(ctx, g)
    m = _member(ledger, who)
    old, m["name"] = m["name"], _check_new_name(ledger, new_name)
    _commit(ctx, g, ledger, f"이름 변경 {old} → {new_name}")


def member_avatar(ctx: Context, g: str, who: str, image: Path) -> None:
    from PIL import Image, ImageOps

    ledger = _load(ctx, g)
    m = _member(ledger, who)
    out = ctx.avatar_path(g, m["id"])
    out.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(image) as im:
        ImageOps.fit(ImageOps.exif_transpose(im).convert("RGB"), (256, 256)).save(out, "PNG")
    ctx.console.say(f"아바타를 정사각형으로 잘라 저장했어요: {out}")
    if ctx.client is not None:
        try:
            ctx.client.put_avatar(g, m["id"], out.read_bytes())
        except UploadError as e:
            raise CommandError(str(e)) from None
    _upload(ctx, g, ledger)
