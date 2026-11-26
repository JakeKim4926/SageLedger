"""그룹 장부 JSON(ledger.json)의 공통 규칙과 파일 저장.

장부 JSON 이 엑셀 장부를 대신하는 원본이다 (docs/spec.md 2.2).
- 월 키는 "YYYY-MM" 문자열, 월 계산은 정수 인덱스(연*12 + 월-1)로 한다.
- 잔액은 저장하지 않고 cashbook 에서 계산한다.
"""
from __future__ import annotations

import json
import os
import shutil
import tempfile
from datetime import date, datetime
from pathlib import Path
from typing import Optional

SCHEMA_VERSION = 1


# --- 월 ---------------------------------------------------------------------

def ym_index(ym: str) -> int:
    y, m = ym.split("-")
    return int(y) * 12 + int(m) - 1


def ym_from_index(idx: int) -> str:
    return f"{idx // 12:04d}-{idx % 12 + 1:02d}"


def ym_of(d: date | datetime) -> str:
    return f"{d.year:04d}-{d.month:02d}"


def ym_range(first: str, last: str) -> list[str]:
    return [ym_from_index(i) for i in range(ym_index(first), ym_index(last) + 1)]


# --- 회원 -------------------------------------------------------------------

def _effective(entries: list[dict], ym: str) -> dict:
    """from 이 ym 이하인 마지막 항목. 모두 ym 보다 뒤면 첫 항목."""
    chosen = entries[0]
    for e in entries:
        if ym_index(e["from"]) <= ym_index(ym):
            chosen = e
    return chosen


def status_at(member: dict, ym: str) -> str:
    return _effective(member["status_history"], ym)["status"]


def due_at(ledger: dict, member: dict, ym: str) -> int:
    """그 달 그 회원의 월회비 = 그 달 상태 → 그 달 회비 규칙 금액."""
    tiers = _effective(ledger["group"]["dues_tiers"], ym)["tiers"]
    return int(tiers[status_at(member, ym)])


def is_member_in(member: dict, ym: str) -> bool:
    """가입월 ≤ ym < 탈퇴월 이면 그 달 회원."""
    i = ym_index(ym)
    if member.get("joined") and i < ym_index(member["joined"]):
        return False
    if member.get("left") and i >= ym_index(member["left"]):
        return False
    return True


# --- 입출금 -----------------------------------------------------------------

def signed_amount(entry: dict) -> int:
    amount = entry.get("amount") or 0
    return amount if entry.get("kind") == "수입" else -amount


def running_balances(ledger: dict) -> list[int]:
    """행별 잔액. 엑셀 합계 열 =IF(E="수입",W앞+S,W앞-S) 와 같고, 상수였던 행은 그 값으로 재설정."""
    bal = ledger["cashbook"]["opening_balance"]
    out = []
    for e in ledger["cashbook"]["entries"]:
        bal = e["balance_fixed"] if "balance_fixed" in e else bal + signed_amount(e)
        out.append(bal)
    return out


def ledger_balance(ledger: dict) -> int:
    balances = running_balances(ledger)
    return balances[-1] if balances else ledger["cashbook"]["opening_balance"]


# --- 파일 -------------------------------------------------------------------

def load_ledger(path: str | Path) -> dict:
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    if data.get("schema_version") != SCHEMA_VERSION:
        raise ValueError(f"지원하지 않는 장부 schema_version: {data.get('schema_version')!r} ({path})")
    return data


def save_ledger(ledger: dict, path: str | Path, now: Optional[datetime] = None) -> Optional[Path]:
    """기존 파일을 history/ 에 스냅샷으로 남기고, 새 내용을 원자적으로 쓴다. 스냅샷 경로를 돌려준다."""
    path = Path(path)
    now = now or datetime.now()
    snapshot = None
    if path.exists():
        history = path.parent / "history"
        history.mkdir(parents=True, exist_ok=True)
        snapshot = history / f"{now:%Y-%m-%dT%H%M%S%f}_{path.name}"  # 같은 초에 두 번 저장해도 안 덮임
        shutil.copy2(path, snapshot)

    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=path.parent, suffix=".tmp")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(ledger, f, ensure_ascii=False, indent=1)
        os.replace(tmp, path)
    except BaseException:
        Path(tmp).unlink(missing_ok=True)
        raise
    return snapshot


def restore_latest_snapshot(path: str | Path) -> Path:
    """가장 최근 스냅샷으로 되돌린다 (되돌리기). 쓰인 스냅샷은 지운다."""
    path = Path(path)
    snaps = sorted((path.parent / "history").glob(f"*_{path.name}"))
    if not snaps:
        raise FileNotFoundError(f"되돌릴 스냅샷이 없습니다: {path.parent / 'history'}")
    latest = snaps[-1]
    os.replace(latest, path)
    return latest
