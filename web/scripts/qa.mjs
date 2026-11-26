// 화면 검수 (design/mockup/scripts/qa.mjs 의 공통 검사를 실제 화면에 맞게 옮긴 것).
//
//   npm run dev                                   (다른 창, npm run dev:seed 까지)
//   npm run qa                                  첫 화면(/)을 설치된 Edge 로 검사
//   npm run qa -- --login=fit deposits ledger   그룹(또는 admin)으로 로그인한 뒤 /deposits, /ledger 검사
//   npm run qa -- --webkit                      WebKit + iPhone 13 에뮬레이션 (처음 한 번 npx playwright install webkit)
// 화면 주소는 앞의 / 없이 쓴다 (Git Bash 가 /로 시작하는 인자를 C:/Program Files/Git/... 로 바꿔 버려서).
//
// 확인 항목 (하나라도 실패하면 종료 코드 1):
//   1) 7개 폭(320~1440)에서 페이지 가로 넘침 없음 (320 = WCAG 리플로)
//   2) 768 미만 폭에서 누르는 요소 44px 이상
//   3) 390·1440 에서 axe-core 전체 규칙(WCAG 2.2 A·AA + 모범 사례) 위반 0
//   4) 390·1440 에서 모든 글자 4.5:1 이상 (큰 글자도 예외 없음, 비활성 요소 제외)
//   5) 390·1440 에서 Tab 으로 가는 모든 요소에 포커스 표시
//   6) 콘솔 오류·페이지 오류 없음 (실패한 요청 — 예: 없는 아바타 404 — 도 콘솔 오류로 잡힌다)
// 화면 값 = 묶음 값 대조, S9 캡처 검사는 그 화면 조각에서 여기에 추가한다 (web-conventions 스킬).

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { chromium, devices, webkit } from "playwright";
import { DEV } from "./dev-constants.mjs";

const require = createRequire(import.meta.url);
const axeSource = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");

const argv = process.argv.slice(2);
const useWebkit = argv.includes("--webkit");
const login = argv.find((a) => a.startsWith("--login="))?.slice("--login=".length);
const paths = argv.filter((a) => !a.startsWith("--")).map((a) => `/${a.replace(/^\/+/, "")}`);
if (paths.length === 0) paths.push("/");
const WIDTHS = [320, 360, 390, 430, 768, 1280, 1440];

const failures = [];
let checks = 0;
const check = (ok, label) => {
  checks++;
  if (!ok) failures.push(label);
};

async function open(context, path, width) {
  const page = await context.newPage();
  page.errors = [];
  page.on("console", (m) => m.type() === "error" && page.errors.push(m.text().slice(0, 80)));
  page.on("pageerror", (e) => page.errors.push(String(e).slice(0, 80)));
  await page.setViewportSize({ width, height: width < 768 ? 844 : 900 });
  await page.goto(DEV.baseUrl + path);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(200);
  return page;
}

const overflowX = (page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

const smallTargets = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('a[href], button, [role="option"], input, select, summary')]
      .map((el) => ({ el, r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.width > 0 && r.height > 0 && (r.width < 44 || r.height < 44))
      .map(({ el, r }) => `${el.tagName.toLowerCase()} "${(el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 12)}" ${Math.round(r.width)}×${Math.round(r.height)}`),
  );

async function a11yViolations(page) {
  await page.addScriptTag({ content: axeSource });
  return page.evaluate(async () => {
    const res = await window.axe.run(document, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] },
    });
    return res.violations.map((v) => `${v.id}(${v.nodes.length}) ${v.nodes[0]?.target.join(" ").slice(0, 60)}`);
  });
}

/** 엄격 대비: 글자 크기와 상관없이 4.5:1. 글자가 직접 들어 있는 보이는 요소를 모두 본다 (비활성 제외). */
const strictContrast = (page) =>
  page.evaluate(() => {
    const rgba = (s) => {
      const m = s.match(/rgba?\(([^)]+)\)/);
      if (!m) return null;
      const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
      return [r, g, b, a];
    };
    const lum = ([r, g, b]) => {
      const f = (c) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const over = (top, base) => top.slice(0, 3).map((c, i) => c * top[3] + base[i] * (1 - top[3]));
    const bgOf = (el) => {
      const layers = [];
      for (let e = el; e; e = e.parentElement) {
        const c = rgba(getComputedStyle(e).backgroundColor);
        if (c && c[3] > 0) {
          layers.push(c);
          if (c[3] >= 1) break;
        }
      }
      return layers.reduceRight((acc, c) => over(c, acc), [255, 255, 255]);
    };
    const hidden = (el) => {
      for (let e = el; e; e = e.parentElement) {
        const st = getComputedStyle(e);
        if (st.visibility === "hidden" || st.display === "none" || Number(st.opacity) === 0) return true;
      }
      const r = el.getBoundingClientRect();
      return r.width === 0 || r.height === 0;
    };
    const out = [];
    for (const el of document.body.querySelectorAll("*")) {
      if (["SCRIPT", "STYLE", "OPTION"].includes(el.tagName)) continue;
      const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (!hasText || hidden(el)) continue;
      if (el.closest(':disabled, [aria-disabled="true"]')) continue;
      // 차트 글자(SVG)는 color 가 아니라 fill 로 칠해진다
      const fg = rgba(el instanceof SVGElement ? getComputedStyle(el).fill : getComputedStyle(el).color);
      if (!fg) continue;
      const bg = bgOf(el);
      const [hi, lo] = [lum(over(fg, bg)), lum(bg)].sort((a, b) => b - a);
      const ratio = (hi + 0.05) / (lo + 0.05);
      if (ratio < 4.5) out.push(`"${el.textContent.trim().slice(0, 14)}" ${ratio.toFixed(2)}:1`);
    }
    return out;
  });

/** Tab 으로 끝까지 돌며 포커스 표시(outline 또는 box-shadow)가 없는 요소 */
async function focusGaps(page) {
  const bad = [];
  for (let i = 0; i < 200; i++) {
    await page.keyboard.press("Tab");
    const r = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const again = el.hasAttribute("data-qa-seen");
      el.setAttribute("data-qa-seen", "");
      const st = getComputedStyle(el);
      const vis = (st.outlineStyle !== "none" && parseFloat(st.outlineWidth) > 0) || (st.boxShadow && st.boxShadow !== "none");
      return { again, vis, id: `${el.tagName.toLowerCase()} "${(el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 12)}"` };
    });
    if (!r || r.again) break;
    if (!r.vis) bad.push(r.id);
  }
  return bad;
}

const browser = useWebkit ? await webkit.launch() : await chromium.launch({ channel: "msedge" });
const engine = useWebkit ? "WebKit iPhone" : "Edge";
const context = await browser.newContext(useWebkit ? devices["iPhone 13"] : {});
if (login) {
  const password = login === "admin" ? DEV.adminPassword : DEV.groups[login]?.password;
  if (!password) throw new Error(`모르는 그룹: ${login} (scripts/dev-constants.mjs)`);
  const res = await context.request.post(`${DEV.baseUrl}/api/login`, {
    data: { password },
    headers: { Origin: DEV.baseUrl },
  });
  if (!res.ok()) throw new Error(`로그인 실패 ${res.status()} — npm run dev:seed 를 했는지 확인하세요.`);
}

for (const path of paths) {
  for (const w of WIDTHS) {
    const page = await open(context, path, w);
    const tag = `[${engine} ${w}] ${path}`;
    const ov = await overflowX(page);
    check(ov === 0, `${tag}: 페이지 가로 넘침 ${ov}px`);
    if (w < 768) {
      const small = await smallTargets(page);
      check(small.length === 0, `${tag}: 44px 미만 ${small.join(", ")}`);
    }
    if (w === 390 || w === 1440) {
      const av = await a11yViolations(page);
      check(av.length === 0, `${tag}: 접근성 규칙 위반 — ${av.slice(0, 3).join(" | ")}`);
      const sv = await strictContrast(page);
      check(sv.length === 0, `${tag}: 4.5:1 미만 글자 ${sv.length}곳 — ${sv.slice(0, 4).join(" | ")}`);
      await page.reload();
      await page.evaluate(() => document.fonts.ready);
      const fg = await focusGaps(page);
      check(fg.length === 0, `${tag}: 포커스 표시 없음 ${fg.slice(0, 4).join(" | ")}`);
    }
    check(page.errors.length === 0, `${tag}: 콘솔 오류 ${page.errors.slice(0, 3).join(" | ")}`);
    await page.close();
  }
}
await browser.close();

console.log(`검사 ${checks}개, 실패 ${failures.length}개 (${engine}${login ? `, 로그인 ${login}` : ""})`);
for (const f of failures) console.log(`  ✗ ${f}`);
process.exitCode = failures.length ? 1 : 0;
