"""SageLedger 관리자 PC 명령어 (docs/spec.md 3장). 엑셀 시절 app.py·pipeline.py 와 별개다.

  uv run python sage.py apply fit                      매달: 최신 거래내역 반영 → 저장 → 웹 업로드
  uv run python sage.py undo fit                       마지막 저장(반영·회원 변경) 되돌리기 (확인 후)
  uv run python sage.py upload fit                     지금 장부를 웹에 다시 올리기
  uv run python sage.py upload fit --summary-month 2026-10   엑셀에서 옮긴 장부의 지난달 정산 요약도 올리기
  uv run python sage.py share --all                    정산 캡처·문구를 PC 카톡 단톡방으로 보내고 완료 표시
  uv run python sage.py share fit --month 2026-10      직전 달(또는 이미 보낸 달) 다시 보내기
  uv run python sage.py share --all --dry-run          단톡방 열기까지만 (보내지 않음)
  uv run python sage.py group new fit --name "F. I. T" --start 2026-12 --opening 0
      --tier 취직=20000 --tier 미취직=10000            새 그룹 (비밀번호를 묻고 등록)
  uv run python sage.py group import fit input/fit/장부.xlsx   기존 엑셀 장부 → JSON (이전 때 한 번)
  uv run python sage.py group password fit             그룹 비밀번호 변경 (기존 접속 로그아웃)
  uv run python sage.py group rules fit                회칙 편집 후 업로드
  uv run python sage.py member add fit 홍길동 --status 취직 --joined 2026-12
  uv run python sage.py member status fit 홍길동 미취직 --from 2027-03
  uv run python sage.py member leave fit 홍길동 --month 2027-06
  uv run python sage.py member rename fit 홍길동 홍길순
  uv run python sage.py member avatar fit 홍길동 photo.jpg
  uv run python sage.py game add 홍길동 홍길순          게임 회원 추가 (개인 비밀번호를 만들어 보여줌)
  uv run python sage.py game list                      게임 회원과 개인 비밀번호 보기
  uv run python sage.py game password 홍길동           개인 비밀번호 바꾸기 (비워 두면 새로 만듦)
  uv run python sage.py game remove 홍길동             게임 회원 빼기

모든 명령에 --no-upload 를 붙이면 웹 업로드를 건너뛴다.
"""
from __future__ import annotations

import argparse
import getpass
import os
import subprocess
import sys
from datetime import datetime
from pathlib import Path
from typing import Optional

from dotenv import dotenv_values

from SageLedger import pc_commands as cmd
from SageLedger import pc_game as game
from SageLedger.ledger import ym_of
from SageLedger.pc_api import UploadError, client_from_env


class TerminalConsole:
    def say(self, text: str) -> None:
        print(text)

    def ask(self, prompt: str) -> str:
        return input(prompt)

    def secret(self, prompt: str) -> str:
        return getpass.getpass(prompt)

    def confirm(self, prompt: str) -> bool:
        return input(f"{prompt} [y/N] ").strip().lower() in ("y", "yes", "ㅛ")

    def choose(self, prompt: str, options: list[str]) -> Optional[int]:
        print(prompt)
        for i, o in enumerate(options, start=1):
            print(f"  {i}. {o}")
        raw = input("번호 (빈칸 = 건너뛰기): ").strip()
        return int(raw) - 1 if raw.isdigit() and 1 <= int(raw) <= len(options) else None


def open_editor(path: Path) -> None:
    editor = os.environ.get("EDITOR") or ("notepad" if os.name == "nt" else "nano")
    subprocess.run([editor, str(path)], check=False)


def parse_tiers(values: list[str]) -> dict[str, int]:
    tiers = {}
    for v in values:
        name, _, amount = v.partition("=")
        if not name or not amount.isdigit():
            raise cmd.CommandError(f"--tier 는 상태=금액 형식입니다: {v}")
        tiers[name] = int(amount)
    return tiers


def build_parser() -> argparse.ArgumentParser:
    this_month = ym_of(datetime.now())
    p = argparse.ArgumentParser(prog="sage.py", description="SageLedger 관리자 PC 명령어")
    p.add_argument("--no-upload", action="store_true", help="웹 업로드를 건너뛴다")
    sub = p.add_subparsers(dest="command", required=True)

    a = sub.add_parser("apply", help="최신 거래내역 반영")
    a.add_argument("group")
    a.add_argument("--file", type=Path, help="거래내역 파일 (기본: input/<그룹>/ 의 최신 파일)")
    sub.add_parser("undo", help="마지막 저장 되돌리기").add_argument("group")
    u = sub.add_parser("upload", help="지금 장부를 웹에 다시 올리기")
    u.add_argument("group")
    u.add_argument("--summary-month", help="반영 기록이 없는 장부의 정산 요약 달 YYYY-MM (엑셀 이전 장부)")
    s = sub.add_parser("share", help="정산 캡처·문구를 PC 카톡 단톡방으로 보내기")
    s.add_argument("groups", nargs="*", help="그룹 ID (여러 개 가능)")
    s.add_argument("--all", action="store_true", help="장부가 있는 모든 그룹")
    s.add_argument("--month", help="보낼 달 YYYY-MM (직전 달, 또는 이미 보낸 달 다시 보내기)")
    s.add_argument("--dry-run", action="store_true", help="단톡방 열기까지만 (보내지 않음)")

    g = sub.add_parser("group", help="그룹 관리").add_subparsers(dest="action", required=True)
    n = g.add_parser("new", help="새 그룹")
    n.add_argument("group")
    n.add_argument("--name", required=True)
    n.add_argument("--start", default=this_month, help="시작월 YYYY-MM")
    n.add_argument("--opening", type=int, default=0, help="기초잔액")
    n.add_argument("--tier", action="append", required=True, help="상태=월회비 (여러 번)")
    n.add_argument("--kakao-pw-env", default="KAKAO_PASSWORD", help="거래내역 파일 비번이 든 .env 변수명")
    i = g.add_parser("import", help="기존 엑셀 장부 → JSON")
    i.add_argument("group")
    i.add_argument("xlsx", type=Path)
    i.add_argument("--force", action="store_true")
    for name, help_ in (("password", "그룹 비밀번호 변경"), ("rules", "회칙 편집")):
        g.add_parser(name, help=help_).add_argument("group")

    m = sub.add_parser("member", help="회원 관리").add_subparsers(dest="action", required=True)
    ma = m.add_parser("add")
    ma.add_argument("group")
    ma.add_argument("name")
    ma.add_argument("--status", required=True)
    ma.add_argument("--joined", default=this_month)
    ms = m.add_parser("status")
    ms.add_argument("group")
    ms.add_argument("who")
    ms.add_argument("status")
    ms.add_argument("--from", dest="from_ym", default=this_month)
    ml = m.add_parser("leave")
    ml.add_argument("group")
    ml.add_argument("who")
    ml.add_argument("--month", default=this_month)
    mr = m.add_parser("rename")
    mr.add_argument("group")
    mr.add_argument("who")
    mr.add_argument("new_name")
    mv = m.add_parser("avatar")
    mv.add_argument("group")
    mv.add_argument("who")
    mv.add_argument("image", type=Path)

    gm = sub.add_parser("game", help="게임 회원 관리").add_subparsers(dest="action", required=True)
    gm.add_parser("add", help="게임 회원 추가").add_argument("names", nargs="+")
    gm.add_parser("list", help="회원과 개인 비밀번호 보기")
    for name, help_ in (("password", "개인 비밀번호 바꾸기"), ("remove", "게임 회원 빼기")):
        gm.add_parser(name, help=help_).add_argument("name")
    return p


def main(argv: Optional[list[str]] = None) -> int:
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(encoding="utf-8")
    args = build_parser().parse_args(argv)
    root = Path.cwd()
    env = {**dotenv_values(root / ".env"), **os.environ}
    os.environ.update({k: v for k, v in env.items() if v is not None})
    try:
        client = None if args.no_upload or args.command == "group" and args.action == "import" \
            or args.command == "game" and args.action == "list" \
            else client_from_env()
        ctx = cmd.Context(root=root, console=TerminalConsole(), client=client, env=env)
        c = args.command
        if c == "apply":
            cmd.apply(ctx, args.group, args.file)
        elif c == "undo":
            cmd.undo(ctx, args.group)
        elif c == "upload":
            cmd.upload(ctx, args.group, args.summary_month)
        elif c == "share":
            if args.all and args.groups:
                raise cmd.CommandError("--all 과 그룹 이름은 같이 쓸 수 없어요.")
            groups = cmd.all_groups(ctx) if args.all else args.groups
            if not groups:
                raise cmd.CommandError("보낼 그룹을 적거나 --all 을 붙여 주세요.")
            cmd.share(ctx, groups, args.month, args.dry_run)
        elif c == "group":
            {"new": lambda: cmd.group_new(ctx, args.group, args.name, parse_tiers(args.tier), args.start,
                                          args.opening, args.kakao_pw_env),
             "import": lambda: cmd.group_import(ctx, args.group, args.xlsx, args.force),
             "password": lambda: cmd.group_password(ctx, args.group),
             "rules": lambda: cmd.edit_rules(ctx, args.group, open_editor)}[args.action]()
        elif c == "member":
            {"add": lambda: cmd.member_add(ctx, args.group, args.name, args.status, args.joined),
             "status": lambda: cmd.member_status(ctx, args.group, args.who, args.status, args.from_ym),
             "leave": lambda: cmd.member_leave(ctx, args.group, args.who, args.month),
             "rename": lambda: cmd.member_rename(ctx, args.group, args.who, args.new_name),
             "avatar": lambda: cmd.member_avatar(ctx, args.group, args.who, args.image)}[args.action]()
        elif c == "game":
            {"add": lambda: game.add(ctx, args.names),
             "list": lambda: game.show(ctx),
             "password": lambda: game.password(ctx, args.name),
             "remove": lambda: game.remove(ctx, args.name)}[args.action]()
    except (cmd.CommandError, UploadError, FileNotFoundError, ValueError) as e:
        print(f"오류: {e}", file=sys.stderr)
        return 1
    except KeyError as e:
        print(f"오류: 설정에 {e} 항목이 없습니다.", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
