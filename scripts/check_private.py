"""커밋하려는 파일에 개인정보·비밀값이 들어 있으면 커밋을 막는다 (.githooks/pre-commit 에서 실행).

검사 1. 경로: 실제 데이터·비밀 파일 (data/, input/, output/, .env, 엑셀, groups.yml 등)
검사 2. 내용: 로컬에만 있는 실제 회원 이름(config/groups.yml, data/*/ledger.json, data/game_players.json)과
        .env 비밀값, 게임 회원의 개인 비밀번호가 스테이징된 내용에 들어 있는지

찾은 값 자체는 출력하지 않는다. 표준 라이브러리만 쓴다.
"""
from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path

BLOCKED_PATHS = [
    (re.compile(r"^(data|input|output)/"), "실제 데이터 폴더"),
    (re.compile(r"(^|/)\.env(\.(?!example$)[^/]*)?$"), ".env 비밀값 파일"),
    (re.compile(r"(^|/)\.dev\.vars$"), "Worker 로컬 비밀값 파일"),
    (re.compile(r"\.(xlsx|xlsm|xls)$", re.I), "엑셀 파일 (장부·거래내역)"),
    (re.compile(r"^config/(groups\.yml|members[^/]*)$"), "실제 회원 설정"),
]
MIN_SECRET_LEN = 4
# 개인정보가 아닌데 로컬 파일에 있어 걸리는 값
NOT_NAMES = re.compile(r"상황판|회원\d+")  # 게임 계정 이름. 문서와 가짜 데이터에도 나온다
NOT_SECRETS = {"SAGELEDGER_API_BASE"}  # .env 의 공개 서비스 주소


def git(*args: str) -> bytes:
    return subprocess.run(["git", *args], check=True, capture_output=True).stdout


def candidate_roots() -> list[Path]:
    """이 체크아웃과 원본 체크아웃(워크트리일 때) 둘 다에서 로컬 전용 파일을 찾는다."""
    top = Path(git("rev-parse", "--show-toplevel").decode().strip())
    common = Path(git("rev-parse", "--git-common-dir").decode().strip())
    if not common.is_absolute():
        common = (top / common).resolve()
    roots = [top, common.parent]
    return list(dict.fromkeys(r.resolve() for r in roots))


def game_players(root: Path) -> list[dict]:
    try:
        return json.loads((root / "data" / "game_players.json").read_text(encoding="utf-8"))["players"]
    except (OSError, ValueError, KeyError):
        return []


def load_names(roots: list[Path]) -> set[str]:
    names: set[str] = set()
    for root in roots:
        groups = root / "config" / "groups.yml"
        if groups.exists():
            text = groups.read_text(encoding="utf-8", errors="ignore")
            for m in re.finditer(r"\bname:\s*[\"']?([^,\"'}\n#]+)", text):
                names.add(m.group(1).strip())
        for ledger in (root / "data").glob("*/ledger.json"):
            try:
                data = json.loads(ledger.read_text(encoding="utf-8"))
            except (OSError, ValueError):
                continue
            for member in data.get("members", []):
                if member.get("name"):
                    names.add(str(member["name"]).strip())
        names.update(p["name"] for p in game_players(root))
    return {n for n in names if len(n) >= 2 and not NOT_NAMES.fullmatch(n)}


def load_secrets(roots: list[Path]) -> set[str]:
    secrets: set[str] = set()
    for root in roots:
        secrets.update(p["password"] for p in game_players(root))
        env = root / ".env"
        if not env.exists():
            continue
        for line in env.read_text(encoding="utf-8", errors="ignore").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            value = value.strip().strip("\"'")
            if len(value) >= MIN_SECRET_LEN and key.strip() not in NOT_SECRETS:
                secrets.add(value)
    return secrets


def main() -> int:
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(encoding="utf-8")  # Windows 콘솔 기본(cp949)에서 한글이 깨지지 않게
    names = git("diff", "--cached", "--name-only", "-z", "--diff-filter=ACMR").decode()
    staged = [p for p in names.split("\0") if p]
    if not staged:
        return 0

    problems: list[str] = []
    for path in staged:
        for pattern, reason in BLOCKED_PATHS:
            if pattern.search(path):
                problems.append(f"{path}: {reason}")

    roots = candidate_roots()
    names, secrets = load_names(roots), load_secrets(roots)
    if not names and not secrets:
        print("[개인정보 검사] 로컬 groups.yml·data·.env 가 없어 내용 검사는 건너뜁니다 (경로 검사만 함).")

    for path in staged:
        try:
            text = git("show", f":{path}").decode("utf-8")
        except UnicodeDecodeError:
            continue  # 이미지 등 바이너리는 내용 검사 불가
        hit_names = sum(1 for n in names if n in text)
        hit_secrets = sum(1 for s in secrets if s in text)
        if hit_names:
            problems.append(f"{path}: 실제 회원 이름 {hit_names}개")
        if hit_secrets:
            problems.append(f"{path}: 비밀값 {hit_secrets}개")

    if problems:
        print("[개인정보 검사] 커밋을 막았습니다. 아래 파일을 고친 뒤 다시 커밋하세요.", file=sys.stderr)
        for p in problems:
            print(f"  - {p}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
