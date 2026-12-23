// API 통합 테스트: 인증, 그룹 차단, 로그인 차단, 업로드, 공유 흐름 (docs/spec.md 4.1, 4.4, 5장, 7.3).
// 가짜 데이터만 쓴다 (contracts/examples/bundle.example.json, group id "test").

import { env, SELF } from "cloudflare:test";
import { afterEach, describe, expect, it, vi } from "vitest";
import example from "../../contracts/examples/bundle.example.json";
import { TEST } from "./constants";

const BASE = "https://example.com";
const PC = { Authorization: `Bearer ${TEST.uploadToken}` };
let ipSeq = 0;
const freshIp = () => `10.0.0.${++ipSeq}`;

function call(path: string, init: RequestInit & { ip?: string; cookie?: string } = {}) {
  const headers = new Headers(init.headers);
  headers.set("CF-Connecting-IP", init.ip ?? freshIp());
  if (init.cookie) headers.set("Cookie", init.cookie);
  if (init.method && init.method !== "GET" && init.cookie && !headers.has("Origin")) headers.set("Origin", BASE);
  return SELF.fetch(`${BASE}${path}`, { ...init, headers });
}

async function login(password: string, ip = freshIp()) {
  const res = await call("/api/login", {
    method: "POST", ip, body: JSON.stringify({ password }), headers: { "Content-Type": "application/json" },
  });
  const cookie = (res.headers.get("Set-Cookie") ?? "").split(";")[0] ?? "";
  return { res, cookie };
}

async function setup() {
  for (const [g, pw] of [["test", "test-group-pw"], ["other", "other-group-pw"]] as const) {
    expect((await call(`/api/pc/groups/${g}/password`, {
      method: "PUT", headers: PC, body: JSON.stringify({ password: pw }),
    })).status).toBe(200);
  }
  expect((await call("/api/pc/groups/test", { method: "PUT", headers: PC, body: JSON.stringify(example) })).status)
    .toBe(200);
}

afterEach(() => {
  vi.useRealTimers();
});

describe("게임 회원 (개인 비밀번호)", () => {
  const setPlayer = (id: string, password: unknown, headers: HeadersInit = PC) =>
    call(`/api/pc/game/players/${id}`, { method: "PUT", headers, body: JSON.stringify({ password }) });
  const decode = (part: string) => JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/"))) as Record<string, unknown>;
  const bytes = (part: string) => Uint8Array.from(atob(part.replace(/-/g, "+").replace(/_/g, "/")), (ch) => ch.charCodeAt(0));

  it("게임 출입증만 받고, 공개키로 확인되며, 장부는 열지 못한다", async () => {
    await setup();
    expect((await setPlayer("m01", "player-one-pw")).status).toBe(200);
    const { res, cookie } = await login("player-one-pw");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, admin: false, group: null, game: true });
    expect(res.headers.get("Set-Cookie")).toMatch(/^sage_pass=.*Max-Age=604800; Path=\/game; HttpOnly; Secure; SameSite=Strict$/i);

    const [head = "", body = "", sig = ""] = cookie.replace("sage_pass=", "").split(".");
    expect(decode(head)).toEqual({ alg: "ES256", typ: "JWT" });
    const { sub, exp } = decode(body) as { sub: string; exp: number };
    expect(sub).toBe("m01");
    expect(Math.abs(exp - Date.now() / 1000 - 604800)).toBeLessThan(60);
    const { kty, crv, x, y } = JSON.parse(env.GAME_SIGN_KEY) as JsonWebKey;
    const publicKey = await crypto.subtle.importKey(
      "jwk", { kty, crv, x, y }, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    expect(await crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" }, publicKey, bytes(sig), new TextEncoder().encode(`${head}.${body}`))).toBe(true);

    expect((await call("/api/groups/test", { cookie })).status).toBe(401);
    expect((await call("/api/groups/test", { cookie: `sl_session=${cookie.replace("sage_pass=", "")}` })).status).toBe(401);
  });

  it("모임·관리자 로그인은 게임 출입증을 받지 않는다", async () => {
    await setup();
    for (const pw of ["test-group-pw", TEST.adminPassword]) {
      const { res } = await login(pw);
      expect(res.headers.get("Set-Cookie")).toMatch(/^sl_session=/);
      expect(await res.json()).toMatchObject({ ok: true, game: false });
    }
  });

  it("비밀번호를 바꾸거나 회원을 빼면 옛 비밀번호가 통하지 않는다", async () => {
    await setPlayer("m02", "player-two-pw");
    expect((await setPlayer("m02", "player-two-new")).status).toBe(200);
    expect((await login("player-two-pw")).res.status).toBe(401);
    expect((await login("player-two-new")).res.status).toBe(200);
    expect((await setPlayer("m02", "player-two-new")).status).toBe(200); // 같은 값으로 다시 등록
    expect((await login("player-two-new")).res.status).toBe(200);
    expect((await call("/api/pc/game/players/m02", { method: "DELETE", headers: PC })).status).toBe(200);
    expect((await login("player-two-new")).res.status).toBe(401);
  });

  it("저장이 중간에 끊겨 해시가 어긋나도 옛 비밀번호는 통하지 않고, 다시 등록하면 맞춰진다", async () => {
    await setPlayer("m05", "player-five-old");
    const hash = (await env.LEDGER.get("auth:game:player:m05")) ?? "";
    // 새 비밀번호의 해시 → 회원 키만 저장되고 회원 → 해시 키는 옛것인 상태
    await setPlayer("m05", "player-five-new");
    await env.LEDGER.put(`auth:game:hash:${hash}`, "m05");
    expect((await login("player-five-old")).res.status).toBe(401);
    await env.LEDGER.put("auth:game:player:m05", hash);
    expect((await login("player-five-new")).res.status).toBe(401);

    expect((await setPlayer("m05", "player-five-new")).status).toBe(200);
    expect((await login("player-five-new")).res.status).toBe(200);
    expect((await login("player-five-old")).res.status).toBe(401);
    await call("/api/pc/game/players/m05", { method: "DELETE", headers: PC });
    expect((await login("player-five-new")).res.status).toBe(401);
  });

  it("장부·다른 회원과 같은 비밀번호, 잘못된 입력, 토큰 없는 요청은 거부", async () => {
    await setup();
    await setPlayer("m03", "player-three-pw");
    for (const pw of ["test-group-pw", TEST.adminPassword, "player-three-pw", "short", 123456]) {
      expect((await setPlayer("m04", pw)).status).toBe(400);
    }
    expect((await setPlayer("BAD ID", "player-four-pw")).status).toBe(400);
    expect((await setPlayer("m04", "player-four-pw", {})).status).toBe(401);
    expect((await login("player-four-pw")).res.status).toBe(401);
    expect((await call("/api/pc/groups/test/password", {
      method: "PUT", headers: PC, body: JSON.stringify({ password: "player-three-pw" }),
    })).status).toBe(400);
  });
});

describe("인증과 그룹 차단", () => {
  it("세션 없이는 401, 모든 API 응답은 no-store", async () => {
    const res = await call("/api/groups/test");
    expect(res.status).toBe(401);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });

  it("그룹 비밀번호는 그 그룹만, 관리자는 전부", async () => {
    await setup();
    const group = await login("test-group-pw");
    expect(group.res.status).toBe(200);
    expect(group.res.headers.get("Set-Cookie")).toMatch(/HttpOnly; Secure; SameSite=Strict/i);
    const own = await call("/api/groups/test", { cookie: group.cookie });
    expect(own.status).toBe(200);
    expect(await own.json()).toEqual(example);
    expect((await call("/api/groups/other", { cookie: group.cookie })).status).toBe(403);
    expect((await call("/api/admin/dashboard", { cookie: group.cookie })).status).toBe(403);

    const admin = await login(TEST.adminPassword);
    expect((await call("/api/groups/test", { cookie: admin.cookie })).status).toBe(200);
    const dash = await (await call("/api/admin/dashboard", { cookie: admin.cookie })).json<{ groups: { id: string }[] }>();
    expect(dash.groups.map((g) => g.id)).toEqual(["other", "test"]);
  });

  it("틀린 비밀번호 401, 변조 쿠키 401", async () => {
    await setup();
    expect((await login("nope-nope")).res.status).toBe(401);
    const { cookie } = await login("test-group-pw");
    const [name, value] = cookie.split("=") as [string, string];
    const [, sig] = value.split(".");
    const forged = `${name}=${btoa(JSON.stringify({ g: "*", exp: 9e9, fp: "x" })).replace(/=+$/, "")}.${sig}`;
    expect((await call("/api/groups/test", { cookie: forged })).status).toBe(401);
  });

  it("그룹 비밀번호를 바꾸면 기존 쿠키는 무효", async () => {
    await setup();
    const { cookie } = await login("test-group-pw");
    await call("/api/pc/groups/test/password", { method: "PUT", headers: PC, body: JSON.stringify({ password: "new-test-pw" }) });
    expect((await call("/api/groups/test", { cookie })).status).toBe(401);
    expect((await login("new-test-pw")).res.status).toBe(200);
  });

  it("같은 IP 에서 5번 틀리면 차단, 차단 중엔 맞는 비밀번호도 429", async () => {
    await setup();
    const ip = freshIp();
    for (let i = 0; i < 5; i++) expect((await login("wrong-pw-" + i, ip)).res.status).toBe(401);
    const blocked = await login("test-group-pw", ip);
    expect(blocked.res.status).toBe(429);
    expect(blocked.res.headers.get("Retry-After")).toBe("900");
  });

  it("쿠키 인증 POST 는 다른 Origin 이면 403", async () => {
    await setup();
    const { cookie } = await login("test-group-pw");
    const res = await call("/api/logout", { method: "POST", cookie, headers: { Origin: "https://evil.example" } });
    expect(res.status).toBe(403);
  });
});

describe("권한 경계", () => {
  it("그룹 세션으로 다른 그룹 아바타 403, 관리자 공유 API 403", async () => {
    await setup();
    const { cookie } = await login("test-group-pw");
    expect((await call("/api/groups/other/avatars/m01", { cookie })).status).toBe(403);
    expect((await call("/api/admin/groups/test/share", { cookie })).status).toBe(403);
  });

  it("만료된 쿠키는 401 (7일)", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-01T00:00:00Z"));
    await setup();
    const { cookie } = await login("test-group-pw");
    vi.setSystemTime(new Date("2026-11-08T00:00:01Z"));
    expect((await call("/api/groups/test", { cookie })).status).toBe(401);
  });

  it.each([
    ["JSON 이 아닌 로그인", { "Content-Type": "text/plain" }, 415],
    ["다른 출처의 로그인", { "Content-Type": "application/json", Origin: "https://evil.example" }, 403],
  ])("%s 는 차단 횟수를 쓰지 않고 거절", async (_name, headers, status) => {
    await setup();
    const ip = freshIp();
    for (let i = 0; i < 6; i++) {
      const res = await call("/api/login", { method: "POST", ip, headers, body: JSON.stringify({ password: "x" }) });
      expect(res.status).toBe(status);
    }
    expect((await login("test-group-pw", ip)).res.status).toBe(200);
  });
});

describe("로그인 차단 세부", () => {
  it("성공한 로그인은 그 시도분만 되돌린다 (4번 틀림 + 성공 + 1번 틀림 → 아직 401)", async () => {
    await setup();
    const ip = freshIp();
    for (let i = 0; i < 4; i++) expect((await login("wrong-" + i, ip)).res.status).toBe(401);
    expect((await login("test-group-pw", ip)).res.status).toBe(200);
    expect((await login("wrong-5", ip)).res.status).toBe(401);
    expect((await login("wrong-6", ip)).res.status).toBe(429);
  });

  it("동시에 보낸 틀린 요청도 한도(5)를 넘지 못한다", async () => {
    await setup();
    const ip = freshIp();
    const results = await Promise.all(Array.from({ length: 10 }, (_, i) => login("wrong-" + i, ip)));
    const counts = results.reduce((acc, r) => ({ ...acc, [r.res.status]: (acc[r.res.status] ?? 0) + 1 }), {} as Record<number, number>);
    expect(counts).toEqual({ 401: 5, 429: 5 });
  });

  it("같은 IP 에서 여럿이 맞는 비밀번호로 동시에 로그인해도 막히지 않는다", async () => {
    await setup();
    const ip = freshIp();
    const statuses = async (n: number) =>
      (await Promise.all(Array.from({ length: n }, () => login("test-group-pw", ip)))).map((r) => r.res.status);
    expect(await statuses(13)).toEqual(Array(13).fill(200));
    // 이미 4번 틀린 뒤라 한 칸만 남아도 차례로 들어간다. 그 뒤의 한도는 그대로다.
    for (let i = 0; i < 4; i++) expect((await login("wrong-" + i, ip)).res.status).toBe(401);
    expect(await statuses(8)).toEqual(Array(8).fill(200));
    expect((await login("wrong-5", ip)).res.status).toBe(401);
    expect((await login("test-group-pw", ip)).res.status).toBe(429);
  });

  it("맞는 로그인을 섞어 동시에 보내도 틀린 것은 한도(5)를 넘지 못한다", async () => {
    await setup();
    const ip = freshIp();
    const sent = Array.from({ length: 24 }, (_, i) => (i % 3 === 0 ? "test-group-pw" : "wrong-" + i));
    const statuses = (await Promise.all(sent.map((pw) => login(pw, ip)))).map((r) => r.res.status);
    expect(statuses.filter((s) => s === 401)).toHaveLength(5);
    expect(statuses.filter((s, i) => s === 200 && sent[i] !== "test-group-pw")).toEqual([]);
    expect((await login("test-group-pw", ip)).res.status).toBe(429);
  });

  it("결과를 알려 주지 않고 사라진 로그인은 틀린 것으로 남고, 뒤에 온 것을 끝없이 붙잡지 않는다", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const guard = env.LOGIN_GUARD.get(env.LOGIN_GUARD.idFromName("gone"));
    expect((await guard.reserve(1, 900_000, 900_000)).ok).toBe(true);
    const next = guard.reserve(1, 900_000, 900_000);
    await vi.waitFor(() => expect(vi.getTimerCount()).toBeGreaterThan(0));
    await vi.advanceTimersByTimeAsync(10_000);
    expect(await next).toEqual({ ok: false, retryAfter: 900 });
  });

  it("IPv6 는 /64 단위로 센다", async () => {
    await setup();
    for (let i = 1; i <= 5; i++) expect((await login("wrong", `2001:db8:1:2::${i}`)).res.status).toBe(401);
    expect((await login("wrong", "2001:0db8:0001:0002:ffff::1")).res.status).toBe(429);
  });
});

describe("PC 업로드", () => {
  it.each([
    ["대문자 그룹 ID", "/api/pc/groups/FIT/password", { password: "some-password" }],
    ["콜론이 든 그룹 ID", "/api/pc/groups/a:b/capture", null],
    ["잘못된 회원 ID", "/api/pc/groups/test/avatars/BAD", null],
  ])("%s → 400", async (_name, path, body) => {
    const res = await call(path, {
      method: "PUT",
      headers: { ...PC, "Content-Type": body ? "application/json" : "image/png" },
      body: body ? JSON.stringify(body) : new Uint8Array([1]),
    });
    expect(res.status).toBe(400);
  });

  it("토큰이 없거나 틀리면 401", async () => {
    expect((await call("/api/pc/groups/test", { method: "PUT", body: "{}" })).status).toBe(401);
    expect((await call("/api/pc/groups/test", {
      method: "PUT", body: "{}", headers: { Authorization: "Bearer wrong" },
    })).status).toBe(401);
  });

  it.each([
    ["규격 버전이 다름", "test", { ...example, schema_version: 99 }],
    ["그룹 ID 가 경로와 다름", "other", example],
    ["JSON 이 아님", "test", "not json"],
    ["JSON null", "test", "null"],
  ])("%s → 400", async (_name, group, body) => {
    const res = await call(`/api/pc/groups/${group}`, {
      method: "PUT", headers: PC, body: typeof body === "string" ? body : JSON.stringify(body),
    });
    expect(res.status).toBe(400);
  });

  it("다른 그룹·관리자와 같은 비밀번호는 거부", async () => {
    await setup();
    for (const password of ["other-group-pw", TEST.adminPassword, "short"]) {
      const res = await call("/api/pc/groups/test/password", { method: "PUT", headers: PC, body: JSON.stringify({ password }) });
      expect(res.status).toBe(400);
    }
  });

  it("그룹 비밀번호는 6자부터 받는다", async () => {
    await setup();
    const put = (password: string) =>
      call("/api/pc/groups/test/password", { method: "PUT", headers: PC, body: JSON.stringify({ password }) });
    expect((await put("abcde")).status).toBe(400);
    expect((await put("abcdef")).status).toBe(200);
    const { cookie } = await login("abcdef");
    expect((await call("/api/groups/test", { cookie })).status).toBe(200);
  });

  it("아바타 업로드 후 그룹 세션으로 조회", async () => {
    await setup();
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);
    const up = await call("/api/pc/groups/test/avatars/m01", {
      method: "PUT", headers: { ...PC, "Content-Type": "image/png" }, body: png,
    });
    expect(up.status).toBe(200);
    const { cookie } = await login("test-group-pw");
    const res = await call("/api/groups/test/avatars/m01", { cookie });
    expect([res.status, res.headers.get("Content-Type")]).toEqual([200, "image/png"]);
  });
});

describe("공유 흐름 (예시 묶음: 10월 정산, 10/31 23:00 내보냄)", () => {
  async function adminCookie() {
    await setup();
    await call("/api/pc/groups/test/capture", {
      method: "PUT", headers: { ...PC, "Content-Type": "image/png" }, body: new Uint8Array([1, 2, 3]),
    });
    return (await login(TEST.adminPassword)).cookie;
  }

  it("말일 전(10/20): 잠김 — 문구·캡처를 내주지 않고 완료 표시도 거부", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-10-20T12:00:00+09:00"));
    const cookie = await adminCookie();
    const s = await (await call("/api/admin/groups/test/share", { cookie })).json<{ name: unknown; share: { state: string }; summary: unknown }>();
    expect([s.share.state, s.summary]).toEqual(["locked", null]);
    expect(s.name).toBe(example.group.name);
    // 비밀번호만 있고 장부가 없는 모임은 이름 null
    const other = await (await call("/api/admin/groups/other/share", { cookie })).json<{ name: unknown }>();
    expect(other.name).toBeNull();
    expect((await call("/api/admin/groups/test/share/capture", { cookie })).status).toBe(404);
    expect((await call("/api/admin/groups/test/share/done", { method: "POST", cookie })).status).toBe(409);
  });

  it("11/26: 10월 전송 가능 → [보냈어요] → 완료", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-26T09:00:00+09:00"));
    const cookie = await adminCookie();
    const s = await (await call("/api/admin/groups/test/share", { cookie })).json<{ share: { state: string; month: string }; summary: string }>();
    expect([s.share.state, s.share.month]).toEqual(["ready", "2026-10"]);
    expect(s.summary).toContain("10월 장부 정리 완료");
    expect((await call("/api/admin/groups/test/share/capture", { cookie })).status).toBe(200);
    const done = await (await call("/api/admin/groups/test/share/done", { method: "POST", cookie })).json<{ share: { state: string } }>();
    expect(done.share.state).toBe("done");
  });
});

describe("직전 달 다시 보내기 (docs/spec.md 4.4)", () => {
  type Share = { share: { state: string; month: string }; prev: { month: string; done_at: string | null; summary?: string } | null };
  const png = (n: number) => new Uint8Array([n]);
  const putCapture = (n: number) => call("/api/pc/groups/test/capture", {
    method: "PUT", headers: { ...PC, "Content-Type": "image/png" }, body: png(n),
  });
  const putBundle = (b: unknown) => call("/api/pc/groups/test", { method: "PUT", headers: PC, body: JSON.stringify(b) });
  const bytes = async (res: Response) => [...new Uint8Array(await res.arrayBuffer())];

  // 엑셀 이전 장부: 반영 기록 없이 10월 요약을 지정해 올린 묶음
  const excelOct = { ...structuredClone(example), last_import: null, summary: { ...example.summary, exported_at: null } };
  const noSummary = { ...structuredClone(excelOct), summary: null };
  const nov = {
    ...structuredClone(example),
    summary: { ...example.summary, month: "2026-11", exported_at: "2026-11-30T09:00:00", text: "11월 문구" },
    last_import: { ...example.last_import, exported_at: "2026-11-30T09:00:00", last_tx: "2026-11-29T10:00:00" },
  };

  it("11/30: 엑셀 이전 10월 요약 → 11월 반영 필요 + 10월 보내기 → 11월 반영 뒤에도 10월 다시 보내기", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-30T10:00:00+09:00"));
    await setup();
    expect((await putCapture(10)).status).toBe(200);
    expect((await putBundle(excelOct)).status).toBe(200);
    const cookie = (await login(TEST.adminPassword)).cookie;

    let s = await (await call("/api/admin/groups/test/share", { cookie })).json<Share>();
    expect([s.share.state, s.share.month]).toEqual(["needs_import", "2026-11"]);
    expect(s.prev).toMatchObject({ month: "2026-10", done_at: null });
    expect(s.prev?.summary).toContain("10월 장부 정리 완료");
    expect(await bytes(await call("/api/admin/groups/test/share/capture?month=2026-10", { cookie }))).toEqual([10]);
    expect((await call("/api/admin/groups/test/share/capture", { cookie })).status).toBe(404); // 11월은 아직
    expect((await call("/api/admin/groups/test/share/capture?month=2026-09", { cookie })).status).toBe(404);
    expect((await call("/api/admin/groups/test/share/done?month=2026-09", { method: "POST", cookie })).status).toBe(409);

    const done = await (await call("/api/admin/groups/test/share/done?month=2026-10", { method: "POST", cookie })).json<Share>();
    expect(done.share.state).toBe("needs_import");
    expect(done.prev?.done_at).not.toBeNull();

    // 요약 없는 묶음(회원 변경 등)을 올려도 10월은 남는다
    expect((await putBundle(noSummary)).status).toBe(200);
    s = await (await call("/api/admin/groups/test/share", { cookie })).json<Share>();
    expect(s.prev).toMatchObject({ month: "2026-10", done_at: done.prev?.done_at });

    // 11월 반영: 캡처 → 묶음. 10월 캡처·완료 표시는 직전 달로 남는다
    expect((await putCapture(11)).status).toBe(200);
    expect((await putBundle(nov)).status).toBe(200);
    s = await (await call("/api/admin/groups/test/share", { cookie })).json<Share>();
    expect([s.share.state, s.share.month]).toEqual(["ready", "2026-11"]);
    expect(s.prev).toMatchObject({ month: "2026-10", done_at: done.prev?.done_at });
    expect(await bytes(await call("/api/admin/groups/test/share/capture?month=2026-10", { cookie }))).toEqual([10]);
    expect(await bytes(await call("/api/admin/groups/test/share/capture", { cookie }))).toEqual([11]);
    const dash = await (await call("/api/admin/dashboard", { cookie })).json<{ groups: { id: string; prev: unknown }[] }>();
    expect(dash.groups.find((g) => g.id === "test")?.prev).toMatchObject({ month: "2026-10" });
  });

  it("11월로 바뀔 때 10월 캡처: 캡처 업로드가 덮어쓴 옛 캡처를 옮긴다 (실패한 업로드 뒤 다시 올려도)", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-30T10:00:00+09:00"));
    await setup(); // 예시 묶음: 10월, 10/31 23:00 내보냄
    await putCapture(10);
    await putBundle(example);
    await putCapture(11); // 묶음 업로드가 실패했다고 치고 다시
    await putCapture(12);
    await putBundle(nov);
    const cookie = (await login(TEST.adminPassword)).cookie;
    expect(await bytes(await call("/api/admin/groups/test/share/capture?month=2026-10", { cookie }))).toEqual([10]);
    expect(await bytes(await call("/api/admin/groups/test/share/capture", { cookie }))).toEqual([12]);
  });
});

describe("직전 달 경계 (reviewer 지적)", () => {
  type Share = { share: { state: string; month: string }; prev: { month: string; done_at: string | null } | null };
  const putCapture = (n: number) => call("/api/pc/groups/test/capture", {
    method: "PUT", headers: { ...PC, "Content-Type": "image/png" }, body: new Uint8Array([n]),
  });
  const putBundle = (b: unknown) => call("/api/pc/groups/test", { method: "PUT", headers: PC, body: JSON.stringify(b) });
  const bytes = async (res: Response) => [...new Uint8Array(await res.arrayBuffer())];
  const nov = {
    ...structuredClone(example),
    summary: { ...example.summary, month: "2026-11", exported_at: "2026-11-30T09:00:00", text: "11월 문구" },
    last_import: { ...example.last_import, exported_at: "2026-11-30T09:00:00", last_tx: "2026-11-29T10:00:00" },
  };

  it("캡처만 올라가고 묶음 업로드가 실패하면, 지금 묶음 달의 캡처는 붙잡아 둔 옛 캡처", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-30T10:00:00+09:00"));
    await setup(); // 예시 묶음: 10월
    await putCapture(10);
    await putBundle(example);
    await putCapture(11); // 11월 캡처는 올라갔는데 묶음은 실패했다고 치면
    const cookie = (await login(TEST.adminPassword)).cookie;
    expect(await bytes(await call("/api/admin/groups/test/share/capture?month=2026-10", { cookie }))).toEqual([10]);
  });

  it("되돌리기로 묶음이 10월로 돌아와도 10월 완료 표시가 남는다", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-30T10:00:00+09:00"));
    await setup();
    await putCapture(10);
    await putBundle(example);
    await putCapture(11);
    await putBundle(nov);
    const cookie = (await login(TEST.adminPassword)).cookie;
    const done = await (await call("/api/admin/groups/test/share/done?month=2026-10", { method: "POST", cookie })).json<Share>();
    expect(done.prev?.done_at).not.toBeNull();
    await putCapture(12); // undo: 10월 장부를 다시 찍어 올림
    await putBundle(example);
    const s = await (await call("/api/admin/groups/test/share", { cookie })).json<Share>();
    expect([s.share.state, s.share.month]).toEqual(["needs_import", "2026-11"]);
    expect(s.prev).toMatchObject({ month: "2026-10", done_at: done.prev?.done_at });
  });
});

describe("PC 카톡 자동 전송용 공유 주소 (업로드 토큰)", () => {
  it("토큰 없이는 401, 토큰이면 관리자 공유 화면과 같은 규칙", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-26T09:00:00+09:00")); // 예시 묶음: 10월 전송 가능
    await setup();
    await call("/api/pc/groups/test/capture", {
      method: "PUT", headers: { ...PC, "Content-Type": "image/png" }, body: new Uint8Array([7]),
    });
    await call("/api/pc/groups/test", { method: "PUT", headers: PC, body: JSON.stringify(example) }); // 캡처 → 묶음 (spec 2.3)
    expect((await call("/api/pc/groups/test/share")).status).toBe(401);
    expect((await call("/api/pc/groups/test/share/done", { method: "POST" })).status).toBe(401);
    const { cookie } = await login(TEST.adminPassword);
    expect((await call("/api/pc/groups/test/share", { cookie })).status).toBe(401); // 관리자 쿠키로는 안 열림

    const s = await (await call("/api/pc/groups/test/share", { headers: PC })).json<{ share: { state: string; month: string }; summary: string }>();
    expect([s.share.state, s.share.month]).toEqual(["ready", "2026-10"]);
    expect(s.summary).toContain("10월 장부 정리 완료");
    const cap = await call("/api/pc/groups/test/share/capture", { headers: PC });
    expect([cap.status, [...new Uint8Array(await cap.arrayBuffer())]]).toEqual([200, [7]]);
    const done = await (await call("/api/pc/groups/test/share/done", { method: "POST", headers: PC })).json<{ share: { state: string } }>();
    expect(done.share.state).toBe("done");
  });

  it("말일 전 잠김이면 PC 도 문구·캡처를 받지 못하고 완료 표시도 거부", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-10-20T12:00:00+09:00"));
    await setup();
    const s = await (await call("/api/pc/groups/test/share", { headers: PC })).json<{ share: { state: string }; summary: unknown }>();
    expect([s.share.state, s.summary]).toEqual(["locked", null]);
    expect((await call("/api/pc/groups/test/share/capture", { headers: PC })).status).toBe(404);
    expect((await call("/api/pc/groups/test/share/done", { method: "POST", headers: PC })).status).toBe(409);
  });
});

describe("PC 공유 주소: 직전 달과 잘못된 그룹 ID", () => {
  it("11/30: ?month=<직전 달> 로 10월 캡처를 받고 완료 표시, 형식이 틀린 그룹 ID 는 400", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-30T10:00:00+09:00"));
    await setup();
    await call("/api/pc/groups/test/capture", {
      method: "PUT", headers: { ...PC, "Content-Type": "image/png" }, body: new Uint8Array([10]),
    });
    await call("/api/pc/groups/test", { method: "PUT", headers: PC, body: JSON.stringify(example) });
    const s = await (await call("/api/pc/groups/test/share", { headers: PC })).json<{ share: { state: string }; prev: { month: string } | null }>();
    expect([s.share.state, s.prev?.month]).toEqual(["needs_import", "2026-10"]);
    const cap = await call("/api/pc/groups/test/share/capture?month=2026-10", { headers: PC });
    expect([cap.status, [...new Uint8Array(await cap.arrayBuffer())]]).toEqual([200, [10]]);
    const done = await (await call("/api/pc/groups/test/share/done?month=2026-10", { method: "POST", headers: PC })).json<{ prev: { done_at: string | null } }>();
    expect(done.prev.done_at).not.toBeNull();
    expect((await call("/api/pc/groups/a:b/share", { headers: PC })).status).toBe(400);
  });
});
