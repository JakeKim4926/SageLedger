// 빌드한 화면의 보안 헤더·CSP 확인 (개발 서버는 public/_headers 를 적용하지 않아 npm run qa 로는 못 본다).
//
//   npm run dev                     (다른 창, npm run dev:seed 까지 — 로컬 KV 를 같이 쓴다)
//   npm run build && npm run qa:csp vite preview 를 띄워 S1~S9 를 열고, 헤더가 있는지·콘솔에 CSP 위반이 없는지 본다
//
// 화면을 새로 만들거나(W8 엑셀, S9 캡처) 라이브러리를 더했을 때, develop 에 합치기 전에 돌린다 (deploy 스킬).

import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";
import { DEV } from "./dev-constants.mjs";

const PORT = 4173;
const base = `http://localhost:${PORT}`;
const failures = [];
const check = (ok, msg) => ok || failures.push(msg);
/** 미리보기가 막 뜬 직후에는 Worker 준비가 덜 돼 첫 요청이 500 일 수 있어 몇 번 더 시도한다 */
const loginTo = async (ctx, password) => {
  let res;
  for (let i = 0; i < 5; i++) {
    res = await ctx.request.post(`${base}/api/login`, { data: { password }, headers: { Origin: base } });
    if (res.status() < 500) break;
    await new Promise((r) => setTimeout(r, 1000));
  }
  return res;
};

// 셸 없이 node 로 바로 띄운다 (끝낼 때 미리보기 서버가 남지 않게)
const preview = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", String(PORT), "--strictPort"], { stdio: ["ignore", "pipe", "pipe"] });
await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error("vite preview 가 30초 안에 뜨지 않음 (npm run build 를 먼저)")), 30_000);
  // 출력에 색상 코드가 섞여 "localhost:" 와 포트 번호 사이가 끊기므로 둘 다 나왔는지만 본다
  let out = "";
  preview.stdout.on("data", (d) => {
    out += String(d);
    if (out.includes("localhost:") && out.includes(String(PORT))) {
      clearTimeout(timer);
      resolve();
    }
  });
});

try {
  // 헤더: 화면·SPA 주소·정적 파일
  for (const path of ["/", "/g/fit/stats", "/capture", "/favicon.svg"]) {
    const h = (await fetch(base + path)).headers;
    const csp = h.get("content-security-policy") ?? "";
    check(csp.includes("frame-ancestors 'none'") && csp.includes("script-src 'self'"), `${path}: Content-Security-Policy 없음 또는 다름 (${csp})`);
    check(h.get("x-content-type-options") === "nosniff", `${path}: X-Content-Type-Options 없음`);
    check(h.get("referrer-policy") === "same-origin", `${path}: Referrer-Policy 없음`);
  }

  // 화면마다 CSP 위반 (콘솔의 "Refused to …" / "Content Security Policy")
  const browser = await chromium.launch({ channel: "msedge" });
  const watch = (page, tag) =>
    page.on("console", (m) => /Content Security Policy|Refused to/i.test(m.text()) && failures.push(`${tag}: ${m.text().slice(0, 160)}`));
  {
    const page = await browser.newPage();
    watch(page, "S1");
    await page.goto(base + "/");
    await page.waitForTimeout(1500);
    await page.close();
  }
  const ctx = await browser.newContext();
  const res = await loginTo(ctx, DEV.groups.fit.password);
  check(res.status() === 200, `로그인 ${res.status()} (npm run dev:seed 를 했는지 확인)`);
  const screens = ["/g/fit", "/g/fit/deposits", "/g/fit/ledger?month=all", "/g/fit/stats?period=all", "/g/fit/rules"];
  for (const w of [390, 1440]) {
    for (const path of screens) {
      const page = await ctx.newPage();
      watch(page, `${w} ${path}`);
      await page.setViewportSize({ width: w, height: w < 768 ? 844 : 900 });
      await page.goto(base + path);
      await page.waitForTimeout(2000);
      check((await page.locator("main").innerText().catch(() => "")).trim() !== "", `${w} ${path}: 화면이 비어 있음`);
      await page.close();
    }
  }
  // W8 엑셀: ExcelJS 를 받아 파일을 만들고 내려받을 때 CSP(script-src 등)에 막히지 않는지
  {
    const page = await ctx.newPage();
    watch(page, "W8 엑셀");
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(base + "/g/fit");
    await page.getByRole("button", { name: "엑셀 내려받기" }).waitFor({ timeout: 10000 });
    const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 15000 }).catch(() => null), page.getByRole("button", { name: "엑셀 내려받기" }).click()]);
    check(dl !== null && dl.suggestedFilename().endsWith(".xlsx"), `W8 엑셀: 파일을 못 받음 (${dl?.suggestedFilename() ?? "없음"})`);
    await page.close();
  }
  {
    // 빌드 결과에서도 라이브러리 받기가 한 번 실패한 뒤 다시 누르면 받아지는지 (실패한 import 가 남지 않는지)
    const page = await ctx.newPage();
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.route(/exceljs/, (r) => r.abort());
    await page.goto(base + "/g/fit");
    const btn = page.getByRole("button", { name: "엑셀 내려받기" });
    await btn.click();
    const failed = await page.getByText("엑셀을 만들지 못했어요. 다시 눌러 주세요.").waitFor({ timeout: 10000 }).then(() => true, () => false);
    await page.unroute(/exceljs/);
    const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 15000 }).catch(() => null), btn.click()]);
    check(failed && dl !== null, `W8 엑셀 실패 뒤 다시: 실패 토스트 ${failed}, 다시 받음 ${dl !== null}`);
    await page.close();
  }
  // 관리자 화면 (S7·S8): S8 은 공유 상태를 '전송 가능'으로 고정해 캡처 미리보기(blob: 그림)가 날짜와 상관없이 CSP img-src 를 거치게 한다
  const admin = await browser.newContext();
  const ares = await loginTo(admin, DEV.adminPassword);
  check(ares.status() === 200, `관리자 로그인 ${ares.status()}`);
  const png = readFileSync(new URL("../public/icon-512.png", import.meta.url));
  for (const path of ["/admin", "/admin/share/fit"]) {
    const page = await admin.newPage();
    watch(page, `1440 ${path}`);
    await page.setViewportSize({ width: 1440, height: 900 });
    const share = path.startsWith("/admin/share/");
    if (share) {
      const ready = { state: "ready", month: "2026-11", opens_at: "2026-11-29T15:00:00.000Z", done_at: null, next_opens_at: null };
      await page.route("**/api/admin/groups/fit/share", (r) => r.fulfill({ json: { name: "검수 모임", share: ready, summary: "검수용 가짜 문구" } }));
      await page.route("**/api/admin/groups/fit/share/capture", (r) => r.fulfill({ status: 200, contentType: "image/png", body: png }));
    }
    await page.goto(base + path);
    await page.waitForTimeout(2000);
    if (share) {
      const shown = await page.locator('img[alt="보낼 이미지"]').evaluate((i) => i.complete && i.naturalWidth > 0).catch(() => false);
      check(shown, `1440 ${path}: 캡처 미리보기(blob:)가 안 보임 (CSP img-src 확인)`);
    }
    await page.close();
  }
  // S9 캡처: 로그인 없이, Playwright 가 넣은 묶음·data: 아바타로 그리고 준비 표시까지 (spec 7.2)
  {
    const page = await browser.newPage();
    watch(page, "S9 /capture");
    const bundle = JSON.parse(readFileSync("../design/mockup/src/fixtures/bundles/capture-1130.json", "utf8"));
    const pic = `data:image/png;base64,${png.toString("base64")}`;
    const avatars = Object.fromEntries(bundle.members.filter((m) => m.has_avatar).map((m) => [m.id, pic]));
    await page.addInitScript((d) => (window.__SAGE_CAPTURE__ = d), { bundle, avatars });
    await page.goto(base + "/capture");
    const ready = await page.locator('main[data-capture-ready="true"]').waitFor({ timeout: 10000 }).then(() => true, () => false);
    const imgs = await page.locator("main img").evaluateAll((l) => l.length > 0 && l.every((i) => i.complete && i.naturalWidth > 0));
    check(ready && imgs, `S9 /capture: 준비 표시 ${ready}, 아바타(data:) 그려짐 ${imgs}`);
    await page.close();
  }
  await browser.close();
} finally {
  preview.kill();
}

console.log(`보안 헤더·CSP 검사, 실패 ${failures.length}개`);
for (const f of failures) console.log(`  ✗ ${f}`);
process.exitCode = failures.length ? 1 : 0;
