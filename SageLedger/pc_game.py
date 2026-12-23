"""게임 회원의 개인 비밀번호 관리 (docs/spec.md 3.5).

이름과 비밀번호 원문은 이 PC 의 data/game_players.json 에만 둔다.
웹에는 회원 ID 와 비밀번호만 보내고, 웹은 해시만 저장한다.
"""
from __future__ import annotations

import json
import os
import secrets
import string
from pathlib import Path

from .pc_api import UploadClient, UploadError
from .pc_commands import MIN_GROUP_PASSWORD, CommandError, Context

NAME_LENGTH = range(2, 21)
_ALPHABET = string.ascii_lowercase + string.digits


def _path(ctx: Context) -> Path:
    return ctx.root / "data" / "game_players.json"


def _load(ctx: Context) -> dict:
    path = _path(ctx)
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else {"next": 1, "players": []}


def _save(ctx: Context, book: dict) -> None:
    path = _path(ctx)
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(book, ensure_ascii=False, indent=2), encoding="utf-8")
    os.replace(tmp, path)


def _find(book: dict, name: str) -> dict:
    for p in book["players"]:
        if p["name"] == name:
            return p
    raise CommandError(f"게임 회원이 없습니다: {name}")


def _client(ctx: Context) -> UploadClient:
    if ctx.client is None:
        raise CommandError("게임 회원은 웹에 등록해야 해서 --no-upload 로는 바꿀 수 없습니다.")
    return ctx.client


def _new_password() -> str:
    return "".join(secrets.choice(_ALPHABET) for _ in range(8))


def _register(ctx: Context, player_id: str, password: str) -> None:
    try:
        _client(ctx).set_player(player_id, password)
    except UploadError as e:
        raise CommandError(str(e)) from None


def add(ctx: Context, names: list[str]) -> None:
    book = _load(ctx)
    names = [n.strip() for n in names]
    taken = {p["name"] for p in book["players"]}
    for n in names:  # 하나라도 안 되면 아무도 등록하지 않는다
        if len(n) not in NAME_LENGTH:
            raise CommandError(f"이름은 2~20자여야 합니다: {n}")
        if n in taken:
            raise CommandError(f"같은 이름의 게임 회원이 있습니다: {n}")
        taken.add(n)
    for n in names:
        player = {"id": f"m{book['next']:02d}", "name": n, "password": _new_password()}
        _register(ctx, player["id"], player["password"])
        book["players"].append(player)
        book["next"] += 1  # 뺀 회원의 번호를 다시 쓰지 않는다 (게임 점수가 번호에 붙어 있다)
        _save(ctx, book)
        ctx.console.say(f"{n}: {player['password']}")
    ctx.console.say("등록했어요. 웹에 반영되기까지 1분쯤 걸릴 수 있어요.")


def show(ctx: Context) -> None:
    players = _load(ctx)["players"]
    if not players:
        ctx.console.say("게임 회원이 없어요. `sage.py game add 이름` 으로 추가하세요.")
    for p in players:
        ctx.console.say(f"{p['id']}  {p['name']}: {p['password']}")


def password(ctx: Context, name: str) -> None:
    book = _load(ctx)
    player = _find(book, name)
    typed = ctx.console.secret(f"새 비밀번호 ({MIN_GROUP_PASSWORD}자 이상, 비워 두면 새로 만듦): ")
    new = typed or _new_password()
    if len(new) < MIN_GROUP_PASSWORD:
        raise CommandError(f"비밀번호는 {MIN_GROUP_PASSWORD}자 이상이어야 합니다.")
    _register(ctx, player["id"], new)
    player["password"] = new
    _save(ctx, book)
    if not typed:
        ctx.console.say(f"{name}: {new}")
    ctx.console.say("바꿨어요. 이미 게임에 들어가 있는 기기는 그대로예요.")


def remove(ctx: Context, name: str) -> None:
    book = _load(ctx)
    player = _find(book, name)
    client = _client(ctx)
    if not ctx.console.confirm(f"{name} 을(를) 게임 회원에서 뺄까요?"):
        return
    try:
        client.remove_player(player["id"])
    except UploadError as e:
        raise CommandError(str(e)) from None
    book["players"].remove(player)
    _save(ctx, book)
    ctx.console.say("뺐어요. 이미 받은 출입증은 기한(최대 7일)까지 통해요.")
