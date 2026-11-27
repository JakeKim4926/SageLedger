// 빌드한 화면의 보안 헤더·CSP 확인 (개발 서버는 public/_headers 를 적용하지 않아 npm run qa 로는 못 본다).
//
//   npm run dev                     (다른 창, npm run dev:seed 까지 — 로컬 KV 를 같이 쓴다)
//   npm run build && npm run qa:csp vite preview 를 띄워 S1~S6 을 열고, 헤더가 있는지·콘솔에 CSP 위반이 없는지 본다
//
// 화면을 새로 만들거나(W8 엑셀, S9 캡처) 라이브러리를 더했을 때, develop 에 합치기 전에 돌린다 (deploy 스킬).

import { spawn } from "node:child_process";
import { chromium } from "playwright";
import { DEV } from "./dev-constants.mjs";

const PORT = 4173;
const base = `http://localhost:${PORT}`;
const failures = [];
const check = (ok, msg) => ok || failures.push(msg);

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
  for (const path of ["/", "/g/fit/stats", "/favicon.svg"]) {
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
  const res = await ctx.request.post(`${base}/api/login`, { data: { password: DEV.groups.fit.password }, headers: { Origin: base } });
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
  await browser.close();
} finally {
  preview.kill();
}

console.log(`보안 헤더·CSP 검사, 실패 ${failures.length}개`);
for (const f of failures) console.log(`  ✗ ${f}`);
process.exitCode = failures.length ? 1 : 0;
