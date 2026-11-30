// 화면 검수 (design/mockup/scripts/qa.mjs 의 공통 검사를 실제 화면에 맞게 옮긴 것).
//
//   npm run dev                                   (다른 창, npm run dev:seed 까지)
//   npm run qa                                  첫 화면(/)을 설치된 Edge 로 검사
//   npm run qa -- --login=fit g/fit g/fit/ledger   그룹(또는 admin)으로 로그인한 뒤 /g/fit, /g/fit/ledger 검사 (주소: spec 6장)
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
//   7) S1 (로그인 없이 / 를 검사할 때): 틀림·차단·연결 오류·로그인 풀림 상태에서 1~4, 그리고 실제 로그인 흐름
//      (맞는 비밀번호 → /g/fit, 다시 / 를 열면 /g/fit). 틀림·차단·연결 오류는 /api/login 응답을 가로채 만든다
//      (실제로 5번 틀리면 이 PC 의 IP 가 15분 막힌다).
//   8) S2 (--login=<그룹> 으로 g/<그룹> 을 검사할 때): 화면 값 = 묶음 값(잔액·미납·최근 입출금·반영일·"N월 회비"),
//      빈 데이터 카드(입출금·회칙·통계 없음, 낼 회원 0명), 불러오는 중·불러오기 실패(+다시 시도 기다림·또 실패 토스트)·
//      연결 끊김(+요청 없이 토스트)·장부 없음·403·401·관리자 배지·로그아웃.
//      W8 엑셀: PC 버튼·폰 더보기로 받은 파일의 시트·값 = 묶음 값, 만드는 중(aria-disabled·포커스·문구), 실패 토스트·다시 누를 수 있음.
//   9) S3 (--login=<그룹> 으로 g/<그룹>/deposits 를 검사할 때): 연도별 미납 칸 수 = unpaid[].months, 1440 표 가로 스크롤 0(12명 이하),
//      ?month= 행 골드 선, 내 이름 기억, 회원별 보기 줄 수·빨간 칸·기호 시점 수 = 묶음 timing, 아바타 불러옴,
//      회원 머리 말풍선(키보드·마우스, 지금 미납 여부), 누르면 내 이름(마우스·폰 터치·칸, [되돌리기] 토스트, 폰 미납 한 줄), 불러오는 중,
//      머리·칸 읽기 이름, 토스트 한 번에 하나(엑셀 ↔ 되돌리기), 토스트는 표 바로 뒤 DOM, 키보드·마우스 멈춤 → 벗어나면 4초 (design 35번).
//      S3 표 칸 버튼(머리와 같은 동작, Tab 정지점 아님)은 44px 검사에서 뺀다.
//  10) S4 (--login=<그룹> 으로 g/<그룹>/ledger 를 검사할 때): 기본 달 = 마지막 달, 줄 순번·요약 = 묶음 값, ‹ ›·달 고르기, 한 해(그해 줄·요약·연도 바꾸기),
//      전체 기간(최근 달부터, 달 제목 수), 분류 합계, ?seq= 줄 표시가 화면 안, 날짜·구분 없는 줄, 없는 분류·빈 장부·빈 달·빈 해 문구, 불러오는 중.
//  11) S5 (--login=<그룹> 으로 g/<그룹>/stats 를 검사할 때): 기간 4종의 T1 요약·T4 분류 줄·T8 순서와 링크·T2/T3/T5 링크·표로 보기 = 묶음 값,
//      T6 회원별, 마우스로 차트 누르면 이동·T8 누르면 그 거래 표시, 폰 터치는 이동 없이 링크만, 빈 기록·빈 지출, 불러오는 중, 화면 코드 실패.
//  12) S6 (--login=<그룹> 으로 g/<그룹>/rules 를 검사할 때): 본문(제목·소제목·표 줄·인용) = 마크다운, 위험한 글(스크립트·이벤트·javascript:·틀·style·그림·입력칸)
//      이 남지 않고 실행되지 않음, 다른 사이트 링크 rel, 큰 제목 없으면 숨은 제목, 빈 회칙, 불러오는 중.
//  13) S7 (--login=admin 으로 admin 을 검사할 때): 카드 = 대시보드 응답(잔액·미납·검토·마지막 거래·이름 링크), 공유 버튼 4상태(문구·카운트다운이 흐르는지·
//      누를 수 없음), 장부 없는 모임, [공유하기] → S8 주소, 카운트다운이 다 되면 한 번 다시 받아오기, 401 → S1.
//  14) S8 (--login=admin 으로 admin/share/<그룹> 을 검사할 때): 공유 상태를 가로채 전송 가능(문구·이미지·크게 보기·[문구 복사] → [보냈어요] → 완료 표시),
//      [이미지 저장] 내려받기, 복사 실패, 캡처 없음, 폰 공유(복사+공유창)·파일 공유 불가, 완료·다시 보내기, 잠김·반영 필요, 장부 없음, 401.
//  15) S9 (로그인 없이 capture 를 검사할 때): 가짜 묶음을 페이지에 넣어(spec 7.2) 준비 표시, 폭 1200·높이 1440 이하, 1200px 밖 요소 0,
//      잘린 숫자 0, 요약·미납 줄 = summary, 미납 칸 수 = summary.unpaid[].months (말일 반영 포함), 정산 달 줄, 버튼·링크·API 요청 없음, 접근성·대비,
//      넣은 값이 없거나 규격이 다르면 준비 표시 없음. 1~5(폭별 검사)는 하지 않는다 (고정 크기 화면).

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ExcelJS from "exceljs";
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
      // S3 표 칸 버튼은 예외: 회원 머리 버튼(44px 이상)과 같은 동작(내 이름)을 하는 보조 누름 영역이고 Tab 도 멈추지 않는다
      .filter((el) => !(el.closest('[role="region"][aria-label$="개인 입금 내역"] tbody') && el.getAttribute("tabindex") === "-1"))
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
      const ring = (e) => {
        const st = getComputedStyle(e);
        return (st.outlineStyle !== "none" && parseFloat(st.outlineWidth) > 0) || (st.boxShadow && st.boxShadow !== "none");
      };
      const shown = (e) => {
        for (let x = e; x; x = x.parentElement) if (parseFloat(getComputedStyle(x).opacity) === 0) return false;
        return true;
      };
      // 투명한 요소(겹친 기본 선택창)는 자기 테두리가 안 보인다. 그때는 보이는 바로 위 요소의 테두리를 본다 (시안 qa 와 같게)
      const vis = shown(el) ? ring(el) : !!el.parentElement && shown(el.parentElement) && ring(el.parentElement);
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

/** 1~4 (+ focus 면 5). 포커스 검사는 새로고침하므로 상태를 만든 화면에서는 끈다. */
async function inspect(page, tag, w, { focus }) {
  // 색 전환(예: 버튼이 비활성에서 돌아올 때)이 끝난 뒤 잰다. CSS 전환만: BusyLabel 이 숨겨 둔 스피너는 계속 돌아서 끝나지 않는다
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a instanceof CSSTransition).map((a) => a.finished.catch(() => {}))));  // 취소된 전환은 AbortError 로 끝난다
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
    if (focus) {
      await page.reload();
      await page.evaluate(() => document.fonts.ready);
      const fg = await focusGaps(page);
      check(fg.length === 0, `${tag}: 포커스 표시 없음 ${fg.slice(0, 4).join(" | ")}`);
    }
  }
}

for (const path of paths.filter((p) => p !== "/capture")) {
  for (const w of WIDTHS) {
    const page = await open(context, path, w);
    const tag = `[${engine} ${w}] ${path}`;
    await inspect(page, tag, w, { focus: true });
    check(page.errors.length === 0, `${tag}: 콘솔 오류 ${page.errors.slice(0, 3).join(" | ")}`);
    await page.close();
  }
}

// 7) S1 상태와 로그인 흐름
if (!login && paths.includes("/")) {
  const S1_STATES = {
    wrong: { text: "비밀번호가 맞지 않아요", route: (r) => r.fulfill({ status: 401, json: { error: "wrong password" } }) },
    blocked: { text: "잠시 입력을 막았어요", route: (r) => r.fulfill({ status: 429, json: { error: "too many attempts", retry_after: 900 } }) },
    neterror: { text: "지금은 확인할 수 없어요", route: (r) => r.abort() },
    checking: { text: "확인하고 있어요", route: () => new Promise(() => {}) }, // 응답을 안 줘서 확인 중에 머문다
  };
  for (const [name, st] of Object.entries(S1_STATES)) {
    for (const w of [320, 390, 1440]) {
      const page = await open(context, "/", w);
      let asked = 0;
      await page.route("**/api/login", (r) => {
        asked++;
        return st.route(r);
      });
      await page.getByLabel("비밀번호", { exact: true }).fill("qa-password");
      await page.keyboard.press("Enter");
      const tag = `[${engine} ${w}] S1 ${name}`;
      const shown = await page.getByText(st.text).waitFor({ timeout: 3000 }).then(() => true, () => false);
      check(shown, `${tag}: "${st.text}" 가 안 보임`);
      if (name === "checking") {
        // 확인 중 버튼: aria-disabled(누름 무시)이고 disabled 가 아니며, 버튼에서 Enter 를 눌러도 포커스가 남고 요청이 더 가지 않는다
        // (useLogin 에도 같은 막음이 있어 요청 수만으로는 Button busy 를 따로 검증하지 못한다 — 그래서 속성·포커스를 같이 본다)
        const btn = page.getByRole("button", { name: "확인하고 있어요" });
        await btn.focus();
        await page.keyboard.press("Enter");
        const s = await btn.evaluate((el) => ({ aria: el.getAttribute("aria-disabled"), disabled: el.hasAttribute("disabled"), focused: document.activeElement === el }));
        await page.getByLabel("비밀번호", { exact: true }).press("Enter");
        await page.waitForTimeout(200);
        check(s.aria === "true" && !s.disabled && s.focused && asked === 1, `${tag}: 버튼 ${JSON.stringify(s)}, 로그인 요청 ${asked}번 (aria-disabled·포커스 유지·요청 1번이어야 함)`);
      }
      await inspect(page, tag, w, { focus: false });
      // 가로챈 401·429·연결 실패는 브라우저가 "Failed to load resource" 로 남긴다 (의도한 응답이라 뺀다)
      const errors = page.errors.filter((e) => !e.includes("Failed to load resource"));
      check(errors.length === 0, `${tag}: 콘솔 오류 ${errors.slice(0, 3).join(" | ")}`);
      await page.close();
    }
  }
  // 401 로 돌아온 S1: 전에 로그인한 기기면 "다시 로그인해 주세요", 처음 연 기기면 안내 없음 (spec 6장 화면 주소)
  for (const before of [true, false]) {
    for (const w of before ? [320, 390, 1440] : [390]) {
      const ctx = await browser.newContext(useWebkit ? devices["iPhone 13"] : {}); // localStorage 를 다른 검사와 나눈다
      const page = await open(ctx, "/", w);
      if (before) await page.evaluate(() => window.localStorage.setItem("sageledger.lastPlace", "fit"));
      // 그룹 화면이 401 을 받고 보내는 것과 같은 라우터 state (src/client/lib/session.ts EXPIRED_STATE).
      // { usr, key, idx } 는 React Router 가 history.state 에 두는 내부 모양이라 라우터를 올리면 확인한다.
      await page.evaluate(() => window.history.replaceState({ usr: { expired: true }, key: "qa", idx: 0 }, ""));
      await page.reload();
      await page.getByLabel("비밀번호", { exact: true }).waitFor();
      const tag = `[${engine} ${w}] S1 expired ${before ? "(전에 로그인)" : "(처음 연 기기)"}`;
      const shown = await page.getByText("다시 로그인해 주세요").isVisible();
      check(shown === before, `${tag}: "다시 로그인해 주세요" ${shown ? "보임" : "안 보임"}`);
      check(new URL(page.url()).pathname === "/", `${tag}: S1 에 머물지 않고 ${page.url()} 로 감`);
      if (before) await inspect(page, tag, w, { focus: false });
      check(page.errors.length === 0, `${tag}: 콘솔 오류 ${page.errors.slice(0, 3).join(" | ")}`);
      await ctx.close();
    }
  }

  // 실제 로그인 흐름 (새 기기처럼 빈 상태에서)
  const fresh = await browser.newContext(useWebkit ? devices["iPhone 13"] : {});
  const page = await open(fresh, "/", 390);
  await page.getByLabel("비밀번호", { exact: true }).fill(DEV.groups.fit.password);
  await page.keyboard.press("Enter");
  const moved = await page.waitForURL("**/g/fit", { timeout: 5000 }).then(() => true, () => false);
  check(moved, `[${engine}] S1 흐름: 맞는 비밀번호인데 /g/fit 로 가지 않음 (${page.url()}) — npm run dev:seed 를 했는지 확인`);
  await page.goto(DEV.baseUrl + "/");
  const back = await page.waitForURL("**/g/fit", { timeout: 5000 }).then(() => true, () => false);
  check(back, `[${engine}] S1 흐름: 다시 / 를 열었는데 /g/fit 로 가지 않음`);
  check(page.errors.length === 0, `[${engine}] S1 흐름: 콘솔 오류 ${page.errors.slice(0, 3).join(" | ")}`);
  await fresh.close();
}

// 8) S2 그룹 홈 (--login=<그룹> 으로 g/<그룹> 을 검사할 때)
if (login && login !== "admin" && paths.includes(`/g/${login}`)) {
  const home = `/g/${login}`;
  const bundle = JSON.parse(readFileSync(new URL(DEV.groups[login].bundle, import.meta.url.replace(/scripts\/qa\.mjs$/, ""))));
  const nf = new Intl.NumberFormat("ko-KR");
  const tagOf = (w, what) => `[${engine} ${w}] S2 ${what}`;
  const text = (page) => page.locator("main").innerText();

  // 화면 값 = 묶음 값
  {
    const page = await open(context, home, 1440);
    await page.getByText("지금 모임 잔액").waitFor();
    const main = await text(page);
    const bal = nf.format(bundle.cashbook.at(-1).balance);
    check(main.includes(bal), `${tagOf(1440, "값")}: 잔액 ${bal} 이 없음`);
    const unpaidTitle = bundle.unpaid.length ? `미납 ${bundle.unpaid.length}명이 있어요` : "미납 없음";
    check(main.includes(unpaidTitle), `${tagOf(1440, "값")}: "${unpaidTitle}" 없음`);
    for (const u of bundle.unpaid) check(main.includes(`${u.name} ${u.months.length}개월`), `${tagOf(1440, "값")}: 미납 ${u.name} 없음`);
    for (const r of bundle.cashbook.slice(-3)) check(main.includes(r.detail), `${tagOf(1440, "값")}: 최근 입출금 "${r.detail}" 없음`);
    const ga = bundle.generated_at;
    const reflected = `${Number(ga.slice(5, 7))}/${Number(ga.slice(8, 10))} 반영`;
    check((await page.locator("header").innerText()).includes(reflected), `${tagOf(1440, "값")}: "${reflected}" 없음`);
    const duesTitle = `${Number(ga.slice(5, 7))}월 회비`; // 회비 카드 제목은 generated_at 의 달 이름 (states.md 15번)
    check(main.includes(duesTitle), `${tagOf(1440, "값")}: 회비 카드 제목 "${duesTitle}" 없음`);
    check(page.errors.length === 0, `${tagOf(1440, "값")}: 콘솔 오류 ${page.errors.slice(0, 3).join(" | ")}`);
    await page.close();
  }

  // 빈 데이터 카드 (design/states.md 13~15번): 실제 묶음을 받아 일부만 바꿔 돌려준다
  const genMonth = bundle.generated_at.slice(0, 7);
  const EMPTY = {
    fresh: {
      edit: (b) => ({ ...b, cashbook: [], rules: "", stats: { ...b.stats, monthly: [] } }),
      texts: ["아직 입출금 내역이 없어요", "아직 회칙이 없어요", "아직 회비 기록이 없어요"],
      hidden: ["전체 보기", "회칙 보기"],
    },
    nodue: {
      edit: (b) => ({
        ...b,
        stats: { ...b.stats, monthly: b.stats.monthly.map((s) => (s.month === genMonth ? { ...s, members_due: 0, members_paid: 0 } : s)) },
      }),
      texts: ["이번 달은 회비를 낼 회원이 없어요"],
      hidden: [],
    },
  };
  for (const [name, v] of Object.entries(EMPTY)) {
    for (const w of [390, 1440]) {
      const page = await context.newPage();
      page.errors = [];
      page.on("console", (m) => m.type() === "error" && page.errors.push(m.text().slice(0, 80)));
      page.on("pageerror", (e) => page.errors.push(String(e).slice(0, 80)));
      await page.route(`**/api/groups/${login}`, async (r) => {
        const res = await r.fetch();
        await r.fulfill({ response: res, json: v.edit(await res.json()) });
      });
      await page.setViewportSize({ width: w, height: w < 768 ? 844 : 900 });
      await page.goto(DEV.baseUrl + home);
      await page.getByText("지금 모임 잔액").waitFor();
      const main = await text(page);
      for (const t of v.texts) check(main.includes(t), `${tagOf(w, name)}: "${t}" 없음`);
      for (const t of v.hidden) check((await page.getByRole("link", { name: t }).count()) === 0, `${tagOf(w, name)}: "${t}" 링크가 보임`);
      check((await page.getByRole("progressbar").count()) === 0, `${tagOf(w, name)}: 회비 막대가 보임`);
      await inspect(page, tagOf(w, name), w, { focus: false });
      check(page.errors.length === 0, `${tagOf(w, name)}: 콘솔 오류 ${page.errors.slice(0, 3).join(" | ")}`);
      await page.close();
    }
  }

  // 화면 전체 상태: 묶음 응답을 가로채 만든다 (403 은 실제 다른 그룹으로)
  const api = `**/api/groups/${login}`;
  const STATES = {
    loading: { text: "장부를 불러오고 있어요", route: () => new Promise(() => {}) }, // 응답을 안 줘서 불러오는 중에 머문다
    error: { text: "장부를 불러오지 못했어요", route: (r) => r.fulfill({ status: 500, json: { error: "x" } }) },
    offline: { text: "인터넷에 연결되어 있지 않아요", route: (r) => r.abort(), offline: true },
    nodata: { text: "아직 올라온 장부가 없어요", route: (r) => r.fulfill({ status: 404, json: { error: "no data yet" } }) },
  };
  for (const [name, st] of Object.entries(STATES)) {
    for (const w of [320, 390, 1440]) {
      const page = await context.newPage();
      page.errors = [];
      page.on("console", (m) => m.type() === "error" && page.errors.push(m.text().slice(0, 80)));
      page.on("pageerror", (e) => page.errors.push(String(e).slice(0, 80)));
      if (st.offline) await page.addInitScript(() => Object.defineProperty(window.navigator, "onLine", { get: () => false }));
      await page.route(api, st.route);
      await page.setViewportSize({ width: w, height: w < 768 ? 844 : 900 });
      await page.goto(DEV.baseUrl + home);
      const target = page.getByText(st.text);
      const shown = await target.first().waitFor({ timeout: 3000 }).then(() => true, () => false);
      check(shown, `${tagOf(w, name)}: 상태 화면이 안 보임`);
      await page.evaluate(() => document.fonts.ready);
      await inspect(page, tagOf(w, name), w, { focus: false });
      const errors = page.errors.filter((e) => !e.includes("Failed to load resource"));
      check(errors.length === 0, `${tagOf(w, name)}: 콘솔 오류 ${errors.slice(0, 3).join(" | ")}`);
      if (name === "loading" && w === 390) {
        // 3초: 문구가 바뀐다 → 10초: 요청을 끊고 실패 화면 (design/states.md 1번)
        const slow = await page.getByText("조금 더 걸리고 있어요").waitFor({ timeout: 4000 }).then(() => true, () => false);
        check(slow, `${tagOf(w, "loading")}: 3초 뒤 "조금 더 걸리고 있어요" 가 안 보임`);
        const failed = await page.getByText("장부를 불러오지 못했어요").first().waitFor({ timeout: 9000 }).then(() => true, () => false);
        check(failed, `${tagOf(w, "loading")}: 10초 뒤 실패 화면으로 가지 않음`);
      }
      if (name === "error" && w === 390) {
        // 다시 시도 (states.md 16번): 기다리는 동안 실패 화면 그대로 + 버튼만 기다림(폭 그대로) → 또 실패하면 토스트 → 성공하면 홈
        let release = () => {};
        let retries = 0;
        await page.unroute(api);
        await page.route(api, async (r) => {
          retries++;
          await new Promise((res) => (release = res));
          await r.fulfill({ status: 500, json: { error: "x" } });
        });
        const btn = page.getByRole("button", { name: "다시 시도" });
        const before = (await btn.boundingBox())?.width;
        // 키보드로 누른다 (엔진에 따라 마우스 클릭은 버튼에 포커스를 주지 않아 포커스 유지 확인이 흔들린다)
        await btn.focus();
        await page.keyboard.press("Enter");
        const busy = page.getByRole("button", { name: "다시 불러오고 있어요" });
        const waiting = await busy.waitFor({ timeout: 2000 }).then(() => true, () => false);
        // 기다리는 동안: aria-disabled(누름 무시) + 포커스는 그 버튼에 그대로 (disabled 면 포커스를 잃는다)
        const state = waiting
          ? await busy.evaluate((el) => ({ aria: el.getAttribute("aria-disabled"), disabled: el.hasAttribute("disabled"), focused: document.activeElement === el }))
          : null;
        check(state?.aria === "true" && !state.disabled && state.focused, `${tagOf(w, "다시 시도")}: 기다리는 동안 ${JSON.stringify(state)} (aria-disabled·포커스 유지여야 함)`);
        // 기다리는 중에 다시 눌러도 요청은 1번 (GroupLayout 에도 같은 막음이 있어 Button busy 만 따로 검증하지는 못한다 — 속성·포커스는 위에서 본다)
        await page.keyboard.press("Enter");
        await page.waitForTimeout(200);
        check(retries === 1, `${tagOf(w, "다시 시도")}: 기다리는 중에 다시 누르니 요청 ${retries}번`);
        check(waiting && (await busy.boundingBox())?.width === before, `${tagOf(w, "다시 시도")}: 기다리는 동안 버튼 폭이 바뀜`);
        check(await page.getByText("장부를 불러오지 못했어요").first().isVisible(), `${tagOf(w, "다시 시도")}: 기다리는 동안 실패 화면이 사라짐`);
        if (waiting) await inspect(page, tagOf(w, "다시 시도 기다림"), w, { focus: false });
        release();
        const toast = page.getByText("아직 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.");
        const toasted = await toast.waitFor({ timeout: 3000 }).then(() => true, () => false);
        check(toasted, `${tagOf(w, "다시 시도")}: 또 실패했는데 토스트가 안 보임`);
        check(await btn.waitFor({ timeout: 3000 }).then(() => btn.isEnabled(), () => false), `${tagOf(w, "다시 시도")}: 또 실패한 뒤 버튼이 돌아오지 않음`);
        if (toasted) await inspect(page, tagOf(w, "다시 시도 토스트"), w, { focus: false });
        const gone = await toast.waitFor({ state: "detached", timeout: 4000 }).then(() => true, () => false);
        check(gone, `${tagOf(w, "다시 시도")}: 토스트가 사라지지 않음`);
        await page.unroute(api);
        await btn.click();
        const ok = await page.getByText("지금 모임 잔액").waitFor({ timeout: 5000 }).then(() => true, () => false);
        check(ok, `${tagOf(w, "다시 시도")}: 눌러도 홈이 안 나옴`);
      }
      if (name === "offline" && w === 390) {
        // 연결이 없으면 요청 없이 바로 토스트
        let asked = 0;
        page.on("request", (q) => q.url().includes(`/api/groups/${login}`) && asked++);
        await page.getByRole("button", { name: "다시 시도" }).click();
        const toasted = await page.getByText("아직 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.").waitFor({ timeout: 2000 }).then(() => true, () => false);
        check(toasted && asked === 0, `${tagOf(w, "연결 끊김 다시 시도")}: 토스트 ${toasted ? "보임" : "안 보임"}, 요청 ${asked}건`);
      }
      await page.close();
    }
  }
  const other = Object.keys(DEV.groups).find((g) => g !== login);
  for (const w of [320, 390, 1440]) {
    const page = await open(context, `/g/${other}`, w);
    const shown = await page.getByText("이 모임 장부는 볼 수 없어요").first().waitFor({ timeout: 3000 }).then(() => true, () => false);
    check(shown, `${tagOf(w, "403")}: /g/${other} 에서 안내가 안 보임`);
    await inspect(page, tagOf(w, "403"), w, { focus: false });
    const errors = page.errors.filter((e) => !e.includes("Failed to load resource"));
    check(errors.length === 0, `${tagOf(w, "403")}: 콘솔 오류 ${errors.slice(0, 3).join(" | ")}`);
    await page.close();
  }
  {
    // 401: 전에 로그인한 기기면 S1 + "다시 로그인해 주세요"
    const page = await open(context, "/", 390);
    await page.evaluate((g) => window.localStorage.setItem("sageledger.lastPlace", g), login);
    await page.route(api, (r) => r.fulfill({ status: 401, json: { error: "x" } }));
    await page.goto(DEV.baseUrl + home);
    const ok = await page.getByText("다시 로그인해 주세요").waitFor({ timeout: 3000 }).then(() => true, () => false);
    check(ok && new URL(page.url()).pathname === "/", `${tagOf(390, "401")}: S1 안내로 가지 않음 (${page.url()})`);
    await page.evaluate(() => window.localStorage.removeItem("sageledger.lastPlace"));
    await page.close();
  }
  {
    // 관리자로 보면 배지 + 대시보드 링크
    const adminCtx = await browser.newContext(useWebkit ? devices["iPhone 13"] : {});
    await adminCtx.request.post(`${DEV.baseUrl}/api/login`, { data: { password: DEV.adminPassword }, headers: { Origin: DEV.baseUrl } });
    await adminCtx.addInitScript(() => window.localStorage.setItem("sageledger.lastPlace", "admin"));
    const page = await open(adminCtx, home, 1440);
    await page.getByText("지금 모임 잔액").waitFor();
    const header = await page.locator("header").innerText();
    check(header.includes("관리자") && header.includes("관리자 대시보드"), `${tagOf(1440, "관리자")}: 배지·대시보드 링크 없음`);
    await inspect(page, tagOf(1440, "관리자"), 1440, { focus: false });
    await adminCtx.close();
  }
  {
    // 로그아웃: 쿠키·마지막으로 간 곳을 지우고 S1 (따로 로그인한 기기로)
    const outCtx = await browser.newContext(useWebkit ? devices["iPhone 13"] : {});
    await outCtx.request.post(`${DEV.baseUrl}/api/login`, { data: { password: DEV.groups[login].password }, headers: { Origin: DEV.baseUrl } });
    await outCtx.addInitScript((g) => {
      if (!window.sessionStorage.getItem("qa-seeded")) {
        window.localStorage.setItem("sageledger.lastPlace", g);
        window.sessionStorage.setItem("qa-seeded", "1");
      }
    }, login);
    const page = await open(outCtx, home, 390);
    await page.getByRole("button", { name: "메뉴" }).click();
    await page.getByRole("button", { name: "로그아웃" }).click();
    const atLogin = await page.waitForURL((u) => new URL(u).pathname === "/", { timeout: 5000 }).then(() => true, () => false);
    const last = await page.evaluate(() => window.localStorage.getItem("sageledger.lastPlace"));
    const after = await outCtx.request.get(`${DEV.baseUrl}/api/groups/${login}`);
    check(atLogin && last === null && after.status() === 401, `${tagOf(390, "로그아웃")}: S1 ${atLogin}, 기억 ${last}, 그 뒤 묶음 ${after.status()}`);
    await outCtx.close();
  }

  // W8 엑셀 내려받기: 받은 파일 = 묶음 값
  const readXlsx = async (dl) => {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.readFile(await dl.path());
    return wb;
  };
  const checkWorkbook = async (dl, w) => {
    const tag = tagOf(w, "엑셀 파일");
    const name = dl.suggestedFilename();
    check(name === `${bundle.group.name.replace(/[\\/:*?"<>|]/g, "_").trim()}_장부_${bundle.generated_at.slice(0, 10)}.xlsx`, `${tag}: 파일 이름 ${name}`);
    const wb = await readXlsx(dl);
    check(JSON.stringify(wb.worksheets.map((s) => s.name)) === JSON.stringify(["개인 입금 내역", "입출금 내역"]), `${tag}: 시트 ${wb.worksheets.map((s) => s.name)}`);
    const dep = wb.getWorksheet("개인 입금 내역");
    const head = dep.getRow(1).values.slice(1);
    check(JSON.stringify(head) === JSON.stringify(["월", ...bundle.members.map((m) => m.name), "합계"]), `${tag}: 입금 머리 ${head.join(",")}`);
    let unpaid = 0;
    let paid = 0;
    dep.eachRow((row, n) => {
      if (n === 1 || n === dep.rowCount) return;
      row.eachCell((c, col) => {
        if (col === 1 || col === head.length) return;
        if (c.value === "미납") unpaid++;
        if (typeof c.value === "number") paid += c.value;
      });
    });
    const want = bundle.unpaid.reduce((a, u) => a + u.months.length, 0);
    const wantPaid = Object.values(bundle.dues.deposits).flatMap((d) => Object.values(d)).reduce((a, d) => a + (d.amount ?? 0), 0);
    check(unpaid === want, `${tag}: 미납 칸 ${unpaid}개, unpaid[].months ${want}개`);
    check(paid === wantPaid && dep.getRow(dep.rowCount).getCell(head.length).value === wantPaid, `${tag}: 낸 금액 합 ${paid}, 총계 ${dep.getRow(dep.rowCount).getCell(head.length).value}, 묶음 ${wantPaid}`);
    const cash = wb.getWorksheet("입출금 내역");
    const bals = [];
    cash.eachRow((row, n) => n > 1 && bals.push(row.getCell(7).value));
    check(JSON.stringify(bals) === JSON.stringify(bundle.cashbook.map((r) => r.balance)), `${tag}: 입출금 ${bals.length}줄·잔액이 묶음과 다름 (묶음 ${bundle.cashbook.length}줄)`);
  };
  {
    // PC: 상단 버튼 → 만드는 중(라이브러리 받기를 붙잡아 둠) → 파일
    const page = await open(context, home, 1440);
    let release = () => {};
    await page.route(/exceljs/, async (r) => {
      await new Promise((res) => (release = res));
      await r.continue();
    });
    const btn = page.getByRole("button", { name: "엑셀 내려받기" });
    await btn.focus();
    const downloading = page.waitForEvent("download", { timeout: 20000 }).catch(() => null);
    await page.keyboard.press("Enter");
    const busy = page.getByRole("button", { name: "엑셀 만드는 중…" });
    const s = await busy.waitFor({ timeout: 3000 }).then(() => busy.evaluate((el) => ({ aria: el.getAttribute("aria-disabled"), focused: document.activeElement === el })), () => null);
    check(s?.aria === "true" && s.focused, `${tagOf(1440, "엑셀 만드는 중")}: ${JSON.stringify(s)}`);
    await inspect(page, tagOf(1440, "엑셀 만드는 중"), 1440, { focus: false });
    release();
    const dl = await downloading;
    check(dl !== null, `${tagOf(1440, "엑셀")}: 파일을 못 받음`);
    if (dl) await checkWorkbook(dl, 1440);
    const toast = await page.getByText("엑셀 파일을 받았어요").waitFor({ timeout: 3000 }).then(() => true, () => false);
    check(toast && (await btn.isEnabled()), `${tagOf(1440, "엑셀 다 만듦")}: 토스트 ${toast}`);
    check(page.errors.length === 0, `${tagOf(1440, "엑셀")}: 콘솔 오류 ${page.errors.slice(0, 3).join(" | ")}`);
    await page.close();
  }
  {
    // 실패: 라이브러리를 못 받으면 오류 토스트, 버튼은 다시 누를 수 있고 실제로 다시 받아진다
    const page = await open(context, home, 1440);
    await page.route(/exceljs/, (r) => r.abort());
    await page.getByRole("button", { name: "엑셀 내려받기" }).click();
    const toast = await page.getByText("엑셀을 만들지 못했어요. 다시 눌러 주세요.").waitFor({ timeout: 5000 }).then(() => true, () => false);
    check(toast && (await page.getByRole("button", { name: "엑셀 내려받기" }).isEnabled()), `${tagOf(1440, "엑셀 실패")}: 토스트 ${toast}`);
    // 연결이 돌아오면 다시 눌러 받을 수 있어야 한다 (실패한 라이브러리 받기가 남아 있으면 안 됨)
    await page.unroute(/exceljs/);
    const [again] = await Promise.all([page.waitForEvent("download", { timeout: 20000 }).catch(() => null), page.getByRole("button", { name: "엑셀 내려받기" }).click()]);
    check(again !== null, `${tagOf(1440, "엑셀 실패 뒤 다시")}: 다시 눌러도 파일을 못 받음`);
    await page.close();
  }
  {
    // 폰: 더보기 시트의 엑셀 줄
    const page = await open(context, home, 390);
    await page.getByRole("button", { name: "메뉴" }).click();
    const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 20000 }).catch(() => null), page.getByRole("button", { name: "엑셀 내려받기" }).click()]);
    check(dl !== null, `${tagOf(390, "엑셀")}: 더보기 시트에서 파일을 못 받음`);
    if (dl) await checkWorkbook(dl, 390);
    await page.close();
  }
}

// 9) S3 개인 입금 내역
if (login && login !== "admin" && paths.includes(`/g/${login}/deposits`)) {
  const page0 = `/g/${login}/deposits`;
  const bundle = JSON.parse(readFileSync(new URL(DEV.groups[login].bundle, import.meta.url.replace(/scripts\/qa\.mjs$/, ""))));
  const tagOf = (w, what) => `[${engine} ${w}] S3 ${what}`;
  // 내 이름인지는 머리 버튼 읽기 이름 끝 ", 내 이름" (35번 ③: 켜고 끄는 버튼이 아니다)
  const isMeHead = async (loc) => ((await loc.getAttribute("aria-label")) ?? "").endsWith(", 내 이름");
  const thisMonth = bundle.generated_at.slice(0, 7);
  const firstY = Number(bundle.dues.months.first.slice(0, 4));
  const lastY = Number(bundle.dues.months.last.slice(0, 4));
  const years = Array.from({ length: lastY - firstY + 1 }, (_, i) => firstY + i);
  const isMember = (m, mo) => (m.joined === null || mo >= m.joined) && (m.left === null || mo < m.left);
  const membersOf = (y) =>
    bundle.members.filter((m) => Array.from({ length: 12 }, (_, i) => `${y}-${String(i + 1).padStart(2, "0")}`).some((mo) => isMember(m, mo)));

  for (const y of years) {
    const page = await open(context, `${page0}?year=${y}`, 1440);
    await page.getByRole("region").waitFor();
    const cells = await page.locator("td.bg-warn-tint").count();
    const expected = bundle.unpaid.reduce((n, u) => n + u.months.filter((m) => m.startsWith(String(y))).length, 0);
    check(cells === expected, `${tagOf(1440, y)}: 미납 칸 ${cells} ≠ 묶음 ${expected}`);
    const ms = membersOf(y);
    if (ms.length <= 12) {
      const scroll = await page.evaluate(() => {
        const r = document.querySelector('[role="region"]');
        return r ? r.scrollWidth - r.clientWidth : -1;
      });
      check(scroll === 0, `${tagOf(1440, y)}: 표 가로 스크롤 ${scroll}px`);
    }
    const withAvatar = ms.filter((m) => m.has_avatar).length;
    await page // 사진을 다 받을 때까지 (못 받으면 아래 검사가 실패로 잡는다)
      .waitForFunction((n) => [...document.querySelectorAll("thead img")].filter((i) => i.complete && i.naturalWidth > 0).length >= n, withAvatar, { timeout: 5000 })
      .catch(() => {});
    const loaded = await page.evaluate(() => [...document.querySelectorAll("thead img")].filter((i) => i.complete && i.naturalWidth > 0).length);
    check(loaded === withAvatar, `${tagOf(1440, y)}: 아바타 ${loaded} / 사진 있는 회원 ${withAvatar}`);
    check(page.errors.length === 0, `${tagOf(1440, y)}: 콘솔 오류 ${page.errors.slice(0, 3).join(" | ")}`);
    await page.close();
  }
  {
    // 통계에서 고른 달: 그 행에 골드 선 (이번 달이 아닌, 장부 기간 안의 달)
    const mo = bundle.dues.months.first === thisMonth ? bundle.dues.months.last : bundle.dues.months.first;
    const page = await open(context, `${page0}?year=${mo.slice(0, 4)}&month=${mo}`, 1440);
    await page.getByRole("region").waitFor();
    const row = page.locator(`th[data-month="${mo}"]`);
    const shadow = await row.evaluate((el) => getComputedStyle(el).boxShadow);
    const marked = (await page.locator(`th[data-month="${mo}"][aria-current]`).count()) === 1;
    check(marked && shadow.includes("inset"), `${tagOf(1440, "month")}: ${mo} 행 골드 선 없음 (${shadow})`);
    await page.close();
  }
  for (const w of [390, 1440]) {
    // 내 이름: 고르면 강조되고 새로고침해도 남는다 (이 기기에만)
    const ctx = await browser.newContext(useWebkit ? devices["iPhone 13"] : {});
    await ctx.request.post(`${DEV.baseUrl}/api/login`, { data: { password: DEV.groups[login].password }, headers: { Origin: DEV.baseUrl } });
    const page = await open(ctx, page0, w);
    const name = membersOf(Number(thisMonth.slice(0, 4)))[0]?.name;
    await page.getByRole("button", { name: "내 이름 선택" }).click();
    await page.getByRole("option", { name, exact: true }).click();
    await page.reload();
    await page.getByRole("region").waitFor();
    const kept = (await page.getByRole("button", { name: new RegExp(`내 이름\\s*${name}`) }).count()) === 1;
    const tinted = await page.locator("td.bg-gold-tint, th.bg-gold-tint").count();
    check(kept && tinted > 0, `${tagOf(w, "내 이름")}: 기억 ${kept}, 강조 칸 ${tinted}`);
    await inspect(page, tagOf(w, "내 이름"), w, { focus: false });
    await ctx.close();
  }
  {
    // 회원별 보기: 줄 수 = 그해 회원 수, 빨간 칸 = unpaid[].months 중 그해 달, 기호의 납부 시점 수 = 묶음 timing (연도마다)
    const feeOf = (m, mo) => m.dues.filter((d) => d.from <= mo).at(-1)?.amount ?? null;
    const timingName = { on_time: "정상", early: "선납", late: "지연" };
    for (const y of years) {
      const page = await open(context, `${page0}?year=${y}&view=members`, 390);
      await page.locator("li[data-member]").first().waitFor({ timeout: 5000 }).catch(() => {}); // 묶음을 받기 전에 세지 않게
      const rows = await page.locator("li[data-member]").count();
      check(rows === membersOf(y).length, `${tagOf(390, `회원별 ${y}`)}: 줄 ${rows} ≠ 회원 ${membersOf(y).length}`);
      const red = await page.locator('main ol li[aria-label$=", 미납"]').count();
      const unpaid = bundle.unpaid.reduce((n, u) => n + u.months.filter((mo) => mo.startsWith(String(y))).length, 0);
      const want = { 정상: 0, 선납: 0, 지연: 0, "납부 시점 모름": 0 };
      for (const m of membersOf(y))
        for (const [mo, d] of Object.entries(bundle.dues.deposits[m.id] ?? {}))
          if (mo.startsWith(String(y)) && isMember(m, mo) && (d.date !== null || d.amount !== null) && (d.amount === null || feeOf(m, mo) === null || d.amount === feeOf(m, mo)))
            want[timingName[d.timing] ?? "납부 시점 모름"]++;
      const got = {};
      for (const k of Object.keys(want)) got[k] = await page.locator(`main ol li[aria-label$=", ${k}"]`).count();
      check(red === unpaid && JSON.stringify(got) === JSON.stringify(want), `${tagOf(390, `회원별 ${y}`)}: 미납 칸 ${red}/${unpaid}, 시점 ${JSON.stringify(got)} ≠ ${JSON.stringify(want)}`);
      await page.close();
    }
  }
  {
    // 회원 머리 말풍선: 키보드로 열리고 지금 미납 여부(지금까지 전체)를 보여 준다
    const ctx = await browser.newContext(useWebkit ? devices["iPhone 13"] : {});
    await ctx.request.post(`${DEV.baseUrl}/api/login`, { data: { password: DEV.groups[login].password }, headers: { Origin: DEV.baseUrl } });
    const page = await open(ctx, page0, 1440);
    await page.locator("thead th button").first().focus();
    const tip = await page.getByRole("tooltip").innerText().catch(() => "");
    const first = membersOf(Number(thisMonth.slice(0, 4)))[0];
    const n0 = bundle.unpaid.find((u) => u.member_id === first?.id)?.months.length ?? 0;
    check(tip.startsWith(`${first?.name} · ${n0 ? `미납 ${n0}개월` : "미납 없음"}`), `${tagOf(1440, "툴팁")}: 미납 말풍선 "${tip}"`);
    // Esc 로 닫힌다
    await page.keyboard.press("Escape");
    check((await page.getByRole("tooltip").count()) === 0, `${tagOf(1440, "툴팁")}: Esc 로 안 닫힘`);
    // 한 번에 하나만: 키보드로 연 채 다른 머리에 마우스를 올리면 앞의 것이 닫힌다 (바깥 누르기가 없는 경로)
    await page.locator("thead th button").first().focus();
    await page.locator("thead th button").nth(2).hover();
    const tips = await page.getByRole("tooltip").count();
    check(tips === 1, `${tagOf(1440, "툴팁 하나만")}: 키보드로 연 채 다른 머리에 올리니 ${tips}개`);
    await page.mouse.move(0, 0);
    await page.evaluate(() => document.activeElement?.blur());
    // 마우스: 올리면 열리고, 누르면 내 이름 (말풍선은 그대로) + [되돌리기] 토스트, PC 에는 선택기 밑 미납 줄이 없다
    await page.evaluate(() => document.activeElement?.blur());
    const head = page.locator("thead th button").nth(1);
    const name1 = membersOf(Number(thisMonth.slice(0, 4)))[1]?.name ?? "";
    await head.hover();
    const hovered = await page.getByRole("tooltip").count();
    await head.click();
    const afterClick = await page.getByRole("tooltip").count();
    const pressed = await isMeHead(head);
    const toast = await page.getByRole("status").filter({ hasText: `내 이름을 ${name1}` }).count();
    const pcLine = await page.locator("main p").filter({ hasText: `${name1} · ` }).count();
    const otherSay = (await page.locator("thead th button").nth(2).getAttribute("aria-label")) ?? "";
    check(
      hovered === 1 && afterClick === 1 && pressed && otherSay.endsWith(", 내 이름으로 정하기") && toast === 1 && pcLine === 0,
      `${tagOf(1440, "누르면 내 이름")}: 올린 뒤 ${hovered}개, 클릭한 뒤 ${afterClick}개, 내 이름 ${pressed}, 남의 머리 "${otherSay}", 토스트 ${toast}, PC 미납 줄 ${pcLine}`,
    );
    // 35번 ①: 토스트는 한 번에 하나 (엑셀 토스트가 [되돌리기]를 대신하고, 다시 바꾸면 그 반대)
    const undoToast = page.getByRole("status").filter({ hasText: "바꿨어요" });
    const excelToast = page.getByRole("status").filter({ hasText: "엑셀 파일을 받았어요" });
    await page.mouse.move(0, 0);
    await page.getByRole("button", { name: "엑셀 내려받기" }).first().click();
    await excelToast.waitFor({ timeout: 5000 }).catch(() => {});
    const undoAfterExcel = await undoToast.count();
    // 35번 ②: 키보드(Enter)로 바꾸면 포커스가 머리 줄에 있는 동안, 마우스·포커스가 토스트에 있는 동안 멈추고, 벗어나면 4초
    await page.locator("thead th button").nth(3).focus();
    await page.keyboard.press("Enter");
    await undoToast.waitFor({ timeout: 2000 }).catch(() => {});
    const excelAfterUndo = await excelToast.count();
    const afterTable = await page.evaluate(() => {
      const table = document.querySelector('[role="region"][aria-label$="개인 입금 내역"]');
      const toast = [...document.querySelectorAll('[role="status"]')].find((x) => x.textContent?.includes("바꿨어요"));
      const legend = document.querySelector('main [aria-label="범례"]');
      const follows = (a, b) => (a.compareDocumentPosition(b) & a.DOCUMENT_POSITION_FOLLOWING) > 0;
      return !!table && !!toast && !!legend && follows(table, toast) && follows(toast, legend);
    });
    await page.waitForTimeout(4500);
    const kbdHeld = await undoToast.count();
    // 토스트로 갔다가 머리 줄로 돌아와도(Shift+Tab) 계속 멈춤: 머리 줄·토스트를 모두 떠나야 센다
    await page.getByRole("button", { name: "되돌리기" }).focus();
    await page.locator("thead th button").first().focus();
    await page.waitForTimeout(4500);
    const backHeld = await undoToast.count();
    await undoToast.locator("> div").hover(); // 알림 영역 자체는 크기 0, 보이는 상자는 그 안
    await page.locator("button[aria-haspopup]").first().focus();
    await page.waitForTimeout(4500);
    const hoverHeld = await undoToast.count();
    await page.mouse.move(0, 0);
    await page.waitForTimeout(4400);
    const gone = await undoToast.count();
    check(
      undoAfterExcel === 0 && excelAfterUndo === 0 && afterTable && kbdHeld === 1 && backHeld === 1 && hoverHeld === 1 && gone === 0,
      `${tagOf(1440, "S3 토스트")}: 엑셀 뒤 되돌리기 ${undoAfterExcel}, 되돌리기 뒤 엑셀 ${excelAfterUndo}, 표 바로 뒤 ${afterTable}, 키보드 멈춤 ${kbdHeld}, 머리 줄로 돌아옴 ${backHeld}, 마우스 멈춤 ${hoverHeld}, 벗어나고 4초 뒤 ${gone}`,
    );
    await ctx.close();
  }
  {
    // 폰: 누르면 고르기만 (말풍선 없음) → 토스트 [되돌리기], 칸을 눌러도 그 사람, 선택기 밑 미납 한 줄 = 지금까지 전체 unpaid
    const touch = await browser.newContext(useWebkit ? devices["iPhone 13"] : devices["Pixel 7"]);
    await touch.request.post(`${DEV.baseUrl}/api/login`, { data: { password: DEV.groups[login].password }, headers: { Origin: DEV.baseUrl } });
    const page = await touch.newPage();
    await page.goto(DEV.baseUrl + page0);
    await page.getByRole("region").waitFor();
    const ms = membersOf(Number(thisMonth.slice(0, 4)));
    const lineOf = (m) => {
      const n = bundle.unpaid.find((u) => u.member_id === m.id)?.months.length ?? 0;
      return n ? `${m.name} · 미납 ${n}개월 · ` : `${m.name} · 미납 없음`;
    };
    const head = page.locator("thead th button").nth(1);
    await head.tap();
    const tips = await page.getByRole("tooltip").count();
    const pressed = await isMeHead(head);
    const toast = await page.getByRole("status").filter({ hasText: "바꿨어요" }).count();
    const line = (await page.locator("main p").filter({ hasText: `${ms[1]?.name} · ` }).first().innerText().catch(() => "")).trim();
    // 토스트가 표의 고정 월 열(z-10)보다 위에 그려진다: 상자 왼쪽·가운데 점의 맨 위 요소가 토스트 안
    const onTop = await page.evaluate(() => {
      const box = [...document.querySelectorAll('[role="status"] > div')].find((x) => x.textContent?.includes("바꿨어요"));
      const r = box?.getBoundingClientRect();
      if (!box || !r) return false;
      const y = r.top + r.height / 2;
      return [r.left + 12, r.left + r.width / 2].every((x) => box.contains(document.elementFromPoint(x, y)));
    });
    check(
      tips === 0 && pressed && toast === 1 && onTop && line.startsWith(lineOf(ms[1])),
      `[${engine} 폰] S3 머리 누름: 말풍선 ${tips}, 내 이름 ${pressed}, 토스트 ${toast}, 토스트가 맨 위 ${onTop}, 미납 줄 "${line}"`,
    );
    await page.getByRole("button", { name: "되돌리기" }).tap();
    const undone = !(await isMeHead(head));
    // 칸(Tab 이 멈추지 않는 버튼)을 눌러도 그 사람이 내 이름
    const target = ms[2];
    await page.locator(`tbody button[aria-label^="${target?.name} "]`).first().tap();
    const head3 = await isMeHead(page.locator("thead th button").nth(2));
    // 표 칸 읽기 (35번 ④): 남의 칸 끝에만 "누르면 내 이름으로"
    const mySay = (await page.locator(`tbody button[aria-label^="${target?.name} "]`).first().getAttribute("aria-label")) ?? "";
    const otherSay = (await page.locator(`tbody button[aria-label^="${ms[1]?.name} "]`).first().getAttribute("aria-label")) ?? "";
    check(
      undone && head3 && !mySay.includes("누르면") && otherSay.endsWith(", 누르면 내 이름으로"),
      `[${engine} 폰] S3 되돌리기 ${undone}, 칸 누름 → ${target?.name} ${head3}, 내 칸 "${mySay}", 남의 칸 "${otherSay}"`,
    );
    await touch.close();
  }
  for (const w of [390, 1440]) {
    const page = await context.newPage();
    page.errors = [];
    page.on("pageerror", (e) => page.errors.push(String(e).slice(0, 80)));
    await page.route(`**/api/groups/${login}`, () => new Promise(() => {}));
    await page.setViewportSize({ width: w, height: w < 768 ? 844 : 900 });
    await page.goto(DEV.baseUrl + page0);
    const shown = await page.getByText("장부를 불러오고 있어요").waitFor({ timeout: 3000 }).then(() => true, () => false);
    check(shown, `${tagOf(w, "loading")}: 로더가 안 보임`);
    await inspect(page, tagOf(w, "loading"), w, { focus: false });
    check(page.errors.length === 0, `${tagOf(w, "loading")}: 페이지 오류 ${page.errors.join(" | ")}`);
    await page.close();
  }
}
// 10) S4 입출금 내역
if (login && login !== "admin" && paths.includes(`/g/${login}/ledger`)) {
  const page0 = `/g/${login}/ledger`;
  const bundle = JSON.parse(readFileSync(new URL(DEV.groups[login].bundle, import.meta.url.replace(/scripts\/qa\.mjs$/, ""))));
  const tagOf = (w, what) => `[${engine} ${w}] S4 ${what}`;
  const nf = new Intl.NumberFormat("ko-KR");
  const months = bundle.stats.monthly.map((m) => m.month);
  const latest = months.at(-1);
  const rowsOf = (mo) => bundle.cashbook.filter((r) => r.date?.startsWith(mo));
  const seqsOf = (rows) => rows.filter((r) => r.seq !== null).map((r) => String(r.seq));
  const shownSeqs = (page) => page.locator("[data-seq]").evaluateAll((els) => els.map((e) => e.getAttribute("data-seq")));
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  // 주소를 바꾸면 라우터가 전환(transition)으로 그려서 조금 뒤에 바뀐다: 기대한 줄이 나올 때까지 3초 기다린다
  const seqsBecome = async (page, want) => {
    for (const end = Date.now() + 3000; Date.now() < end; await page.waitForTimeout(100)) if (same(await shownSeqs(page), want)) return true;
    return false;
  };
  const month = (page) => new URL(page.url()).searchParams.get("month");
  const summary = (page) => page.locator("main dl").first().innerText();

  for (const w of [390, 1440]) {
    // 기본 = 마지막 달(반영한 달): 줄 순번·요약 = 묶음 값
    const page = await open(context, page0, w);
    await page.getByRole("heading", { name: "입출금 내역", level: 1 }).waitFor();
    // 불러오는 중에도 같은 이름의 숨은 제목이 있어서, 묶음을 받은 뒤에만 있는 요약(dl)을 기다린다
    await page.locator("main dl").first().waitFor({ timeout: 5000 }).catch(() => {});
    check(await seqsBecome(page, seqsOf(rowsOf(latest))), `${tagOf(w, "달")}: ${latest} 줄이 묶음과 다름`);
    const lastRow = rowsOf(latest).filter((r) => r.seq !== null).at(-1);
    if (lastRow) {
      // 줄의 금액·잔액 = 묶음 값 (그 달 마지막 줄)
      const t = await page.locator(`[data-seq="${lastRow.seq}"]`).innerText();
      check(t.includes(nf.format(lastRow.balance)) && (lastRow.amount === null || t.includes(nf.format(lastRow.amount))),
        `${tagOf(w, "줄 값")}: #${lastRow.seq} 금액 ${lastRow.amount}·잔액 ${lastRow.balance} 가 화면에 없음 (${t.replace(/s+/g, " ")})`);
    }
    const st = bundle.stats.monthly.at(-1);
    const sum = await summary(page);
    for (const v of [st.income, st.expense, st.balance_end]) check(sum.includes(nf.format(v)), `${tagOf(w, "요약")}: ${nf.format(v)} 없음 (${sum})`);
    check((await page.getByLabel("달 고르기").inputValue()) === latest, `${tagOf(w, "달")}: 기본 달이 ${latest} 가 아님`);
    check(await page.getByRole("button", { name: "다음 달" }).isDisabled(), `${tagOf(w, "달")}: 마지막 달인데 "다음 달" 이 눌림`);
    await inspect(page, tagOf(w, "달"), w, { focus: false });

    // ‹ › 와 기본 선택창: 주소에 남고 그 달 줄이 나온다
    if (months.length > 1) {
      await page.getByRole("button", { name: "이전 달" }).click();
      const prev = months.at(-2);
      check((await seqsBecome(page, seqsOf(rowsOf(prev)))) && month(page) === prev, `${tagOf(w, "이전 달")}: 주소 ${month(page)}, 줄이 ${prev} 와 다름`);
      await page.getByLabel("달 고르기").selectOption(months[0]);
      check((await seqsBecome(page, seqsOf(rowsOf(months[0])))) && month(page) === months[0], `${tagOf(w, "달 고르기")}: ${months[0]} 로 안 바뀜`);
      check(await page.getByRole("button", { name: "이전 달" }).isDisabled(), `${tagOf(w, "달 고르기")}: 첫 달인데 "이전 달" 이 눌림`);
    }

    // 한 해·전체: 달별로 나눠 최근 달이 위, 날짜 없는 줄은 맨 아래 묶음
    const grouped = (rows) => [
      ...[...new Set(rows.filter((r) => r.date).map((r) => r.date.slice(0, 7)))].reverse().flatMap((m) => seqsOf(rows.filter((r) => r.date?.startsWith(m)))),
      ...seqsOf(rows.filter((r) => !r.date)),
    ];
    const scope = (name) => page.getByRole("group", { name: "보기 범위" }).getByRole("button", { name, exact: true });
    // 누른 뒤 그 버튼이 눌린 상태가 될 때까지 (줄이 같은 묶음이면 줄 비교만으로는 화면이 바뀌기 전에 통과한다)
    const choose = async (name) => {
      await scope(name).click();
      await page.locator('[role="group"][aria-label="보기 범위"] button[aria-pressed="true"]', { hasText: name }).waitFor({ timeout: 3000 }).catch(() => {});
    };

    // 한 해: 보던 달의 해, 그해 줄, 요약 = 그해 월별 통계 합 + 마지막 달 말 잔액
    const yr = (month(page) ?? latest).slice(0, 4);
    await choose("한 해");
    const yearRows = bundle.cashbook.filter((r) => r.date?.startsWith(yr));
    check((await seqsBecome(page, grouped(yearRows))) && new URL(page.url()).searchParams.get("year") === yr, `${tagOf(w, "한 해")}: ${yr} 줄이 묶음과 다름 (${page.url()})`);
    const ys = bundle.stats.monthly.filter((s) => s.month.startsWith(yr));
    // 요약: 항목(dt)마다 값(dd)을 정확히 비교 (다른 숫자 안에 든 숫자로 통과하지 않게)
    const ysum = await page
      .locator("main dl")
      .first()
      .locator(":scope > div")
      .evaluateAll((els) => els.map((e) => [e.querySelector("dt")?.textContent?.trim(), e.querySelector("dd")?.textContent?.trim()]));
    const yin = ys.reduce((s, m) => s + m.income, 0);
    const yout = ys.reduce((s, m) => s + m.expense, 0);
    const yWant = [
      ["들어온 돈", yin === 0 ? "0원" : `+${nf.format(yin)}원`],
      ["나간 돈", yout === 0 ? "0원" : `−${nf.format(yout)}원`],
      [`${Number(ys.at(-1).month.slice(5))}월 말 잔액`, `${nf.format(ys.at(-1).balance_end)}원`],
    ];
    check(JSON.stringify(ysum) === JSON.stringify(yWant), `${tagOf(w, "한 해")}: 요약 ${JSON.stringify(ysum)} ≠ ${JSON.stringify(yWant)}`);
    const otherYear = [...new Set(months.map((m) => m.slice(0, 4)))].find((y) => y !== yr);
    if (otherYear) {
      await page.getByRole("group", { name: "연도" }).getByRole("button", { name: otherYear, exact: true }).click();
      check(await seqsBecome(page, grouped(bundle.cashbook.filter((r) => r.date?.startsWith(otherYear)))), `${tagOf(w, "한 해")}: ${otherYear} 로 안 바뀜`);
    }
    await inspect(page, tagOf(w, "한 해"), w, { focus: false });

    // 전체 기간: 모든 줄, 달 제목 수 = 날짜 있는 달 수 (+ 날짜 없음 묶음), 최근 달이 위
    await choose("전체");
    check(await seqsBecome(page, grouped(bundle.cashbook)), `${tagOf(w, "전체 기간")}: 줄 순서가 최근 달부터가 아님`);
    check(month(page) === "all", `${tagOf(w, "전체 기간")}: 주소 ${month(page)}`);
    const heads = w < 1024 ? await page.locator("main h2").count() : await page.locator('main th[scope="rowgroup"]').count();
    const datedMonths = new Set(bundle.cashbook.filter((r) => r.date).map((r) => r.date.slice(0, 7))).size + (bundle.cashbook.some((r) => !r.date) ? 1 : 0);
    check(heads === datedMonths, `${tagOf(w, "전체 기간")}: 달 제목 ${heads}개 ≠ ${datedMonths}개`);
    check((await summary(page)).includes(`${bundle.cashbook.length}건`), `${tagOf(w, "전체 기간")}: "${bundle.cashbook.length}건" 없음`);
    await inspect(page, tagOf(w, "전체 기간"), w, { focus: false });
    check(page.errors.length === 0, `${tagOf(w, "달")}: 콘솔 오류 ${page.errors.slice(0, 3).join(" | ")}`);
    await page.close();
  }

  {
    // 분류: 고른 달에서 가장 많은 분류 → 그 줄만, "분류 N건 합계" = 표시용 합계
    const rows = rowsOf(latest);
    const counts = rows.reduce((m, r) => (r.category ? m.set(r.category, (m.get(r.category) ?? 0) + 1) : m), new Map());
    const cat = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
    if (cat) {
      const page = await open(context, page0, 1440);
      await page.getByRole("group", { name: "분류" }).getByRole("button", { name: cat, exact: true }).click();
      const picked = rows.filter((r) => r.category === cat);
      const total = picked.reduce((s, r) => s + (r.kind === "수입" ? 1 : -1) * (r.amount ?? 0), 0);
      check(new URL(page.url()).searchParams.get("cat") === cat, `${tagOf(1440, "분류")}: 주소에 cat 없음`);
      check(await seqsBecome(page, seqsOf(picked)), `${tagOf(1440, "분류")}: ${cat} 줄이 묶음과 다름`);
      const sum = await summary(page);
      check(sum.includes(`${cat} ${picked.length}건 합계`) && sum.includes(nf.format(Math.abs(total))), `${tagOf(1440, "분류")}: 합계 다름 (${sum})`);
      await page.close();
    }
    const page = await open(context, `${page0}?cat=${encodeURIComponent("없는분류")}`, 390);
    const empty = await page.getByText("이 기간에는 없는분류 내역이 없어요").waitFor({ timeout: 3000 }).then(() => true, () => false);
    check(empty && (await page.getByRole("button", { name: "없는분류" }).getAttribute("aria-pressed")) === "true", `${tagOf(390, "분류")}: 없는 분류 안내·칩 없음`);
    await page.close();
  }

  {
    // ?seq=: 통계에서 고른 거래 → 그 줄에 골드 선, 화면 안으로 옮겨짐 (전체 기간 맨 아래 쪽인 첫 달의 첫 거래: 스크롤해야 보이는 줄)
    const r = rowsOf(months[0]).find((x) => x.seq !== null);
    if (r) {
      for (const w of [390, 1440]) {
        const page = await open(context, `${page0}?month=all&seq=${encodeURIComponent(r.seq)}`, w);
        const row = page.locator(`[data-seq="${r.seq}"][aria-current]`);
        await row.waitFor({ timeout: 5000 }).catch(() => {});
        await page.waitForTimeout(200);
        const marked = (await row.count()) === 1;
        const box = marked ? await row.boundingBox() : null;
        const vh = w < 768 ? 844 : 900;
        check(marked && box && box.y >= 0 && box.y + box.height <= vh, `${tagOf(w, "seq")}: #${r.seq} 표시 ${marked}, 위치 ${box?.y}`);
        await page.close();
      }
    }
  }

  // 빈 장부·빈 달 (묶음을 바꿔 돌려준다)
  const EMPTY = {
    fresh: { edit: (b) => ({ ...b, cashbook: [], stats: { ...b.stats, monthly: [] } }), text: "아직 입출금 내역이 없어요" },
    emptyMonth: { edit: (b) => ({ ...b, cashbook: b.cashbook.filter((r) => !r.date?.startsWith(latest)) }), text: "이 달에는 입출금이 없어요" },
  };
  for (const [name, v] of Object.entries(EMPTY)) {
    for (const w of [390, 1440]) {
      const page = await context.newPage();
      page.errors = [];
      page.on("console", (m) => m.type() === "error" && page.errors.push(m.text().slice(0, 80)));
      await page.route(`**/api/groups/${login}`, async (r) => {
        const res = await r.fetch();
        await r.fulfill({ response: res, json: v.edit(await res.json()) });
      });
      await page.setViewportSize({ width: w, height: w < 768 ? 844 : 900 });
      await page.goto(DEV.baseUrl + page0);
      const shown = await page.getByText(v.text).waitFor({ timeout: 3000 }).then(() => true, () => false);
      check(shown, `${tagOf(w, name)}: "${v.text}" 없음`);
      await inspect(page, tagOf(w, name), w, { focus: false });
      check(page.errors.length === 0, `${tagOf(w, name)}: 콘솔 오류 ${page.errors.slice(0, 3).join(" | ")}`);
      await page.close();
    }
  }

  for (const w of [390, 1440]) {
    const page = await context.newPage();
    page.errors = [];
    page.on("pageerror", (e) => page.errors.push(String(e).slice(0, 80)));
    await page.route(`**/api/groups/${login}`, () => new Promise(() => {}));
    await page.setViewportSize({ width: w, height: w < 768 ? 844 : 900 });
    await page.goto(DEV.baseUrl + page0);
    const shown = await page.getByText("장부를 불러오고 있어요").waitFor({ timeout: 3000 }).then(() => true, () => false);
    check(shown, `${tagOf(w, "loading")}: 로더가 안 보임`);
    await inspect(page, tagOf(w, "loading"), w, { focus: false });
    check(page.errors.length === 0, `${tagOf(w, "loading")}: 페이지 오류 ${page.errors.join(" | ")}`);
    await page.close();
  }
  {
    // 날짜·구분이 빈 줄 (design/states.md 18·19번): 묶음 끝에 한 줄 덧붙여 돌려준다
    const odd = { seq: "QA1", date: null, kind: null, category: null, detail: "날짜·구분·분류 없는 검수 줄", amount: 1000, balance: bundle.cashbook.at(-1)?.balance ?? 0 };
    const undatedN = bundle.cashbook.filter((r) => !r.date).length + 1; // 묶음에 원래 있던 날짜 없는 줄 + 검수 줄
    for (const w of [390, 1440]) {
      const page = await context.newPage();
      page.errors = [];
      page.on("console", (m) => m.type() === "error" && page.errors.push(m.text().slice(0, 80)));
      await page.route(`**/api/groups/${login}`, async (r) => {
        const res = await r.fetch();
        const b = await res.json();
        await r.fulfill({ response: res, json: { ...b, cashbook: [...b.cashbook, odd] } });
      });
      await page.setViewportSize({ width: w, height: w < 768 ? 844 : 900 });
      await page.goto(DEV.baseUrl + page0);
      const note = await page.getByText(`날짜가 없는 거래 ${undatedN}건은 전체 기간에서 볼 수 있어요`).waitFor({ timeout: 5000 }).then(() => true, () => false);
      check(note, `${tagOf(w, "날짜 없음")}: 한 달 보기에 안내가 없음`);
      // 달 고르기: 투명한 선택창에 키보드 포커스가 가면 보이는 겉 영역(label)에 골드 테두리
      await page.getByLabel("달 고르기").focus();
      const ring = await page.getByLabel("달 고르기").evaluate((el) => {
        const s = getComputedStyle(el.closest("label"));
        return { style: s.outlineStyle, width: s.outlineWidth };
      });
      check(ring.style !== "none" && ring.width !== "0px", `${tagOf(w, "달 고르기 포커스")}: 겉 영역 테두리 ${JSON.stringify(ring)}`);
      await page.goto(DEV.baseUrl + `${page0}?month=all`);
      const row = page.locator('[data-seq="QA1"]');
      await row.waitFor({ timeout: 5000 }).catch(() => {});
      const t = (await row.innerText({ timeout: 2000 }).catch(() => "")).replace(/\s+/g, " ");
      // 맨 아래 "날짜 없음 · 1건" 묶음, 날짜 "–", 금액은 지출처럼 −, PC 표 구분 칸 "–"
      const lastHead = (await page.locator(w < 1024 ? "main h2" : 'main th[scope="rowgroup"]').last().innerText().catch(() => "")).trim();
      check(lastHead === `날짜 없음 · ${undatedN}건`, `${tagOf(w, "날짜 없음")}: 마지막 묶음 제목 "${lastHead}"`);
      check(t.includes("–") && t.includes("−1,000"), `${tagOf(w, "구분 없음")}: 줄 "${t}" 에 "–" 또는 "−1,000" 없음`);
      if (w >= 1024) {
        const kindCell = (await row.locator("td").nth(2).innerText().catch(() => "")).trim();
        const catCell = (await row.locator("td").nth(3).innerText().catch(() => "")).trim();
        check(kindCell === "–" && catCell === "–", `${tagOf(w, "구분·분류 없음")}: 구분 칸 "${kindCell}", 분류 칸 "${catCell}"`);
      }
      // 분류가 빈 줄은 칩·합계에서 "기타"로 묶인다 (PC 와 같게)
      await page.getByRole("group", { name: "분류" }).getByRole("button", { name: "기타", exact: true }).click();
      const inEtc = await row.waitFor({ timeout: 3000 }).then(() => true, () => false);
      check(inEtc, `${tagOf(w, "분류 없음")}: "기타" 칩에 분류 없는 줄이 없음`);
      // "기타" 합계에 분류 없는 줄도 들어간다 (수입 아니면 −, PC 와 같게)
      const etc = [...bundle.cashbook, odd].filter((r) => (r.category || "기타") === "기타");
      const etcSum = etc.reduce((s, r) => s + (r.kind === "수입" ? 1 : -1) * (r.amount ?? 0), 0);
      const etcWant = [`기타 ${etc.length}건 합계`, etcSum === 0 ? "0원" : `${etcSum > 0 ? "+" : "−"}${nf.format(Math.abs(etcSum))}원`];
      // 그 줄은 칩을 누르기 전에도 보일 수 있어서, 칩이 눌린 상태가 된 뒤에 합계를 읽는다
      await page.locator('[role="group"][aria-label="분류"] button[aria-pressed="true"]', { hasText: "기타" }).waitFor({ timeout: 3000 }).catch(() => {});
      await page.locator("main dl dt", { hasText: "건 합계" }).waitFor({ timeout: 3000 }).catch(() => {});
      const etcGot = await page.locator("main dl").first().locator(":scope > div").first().evaluate((e) => [e.querySelector("dt")?.textContent?.trim(), e.querySelector("dd")?.textContent?.trim()]);
      check(JSON.stringify(etcGot) === JSON.stringify(etcWant), `${tagOf(w, "분류 없음")}: "기타" 합계 ${JSON.stringify(etcGot)} ≠ ${JSON.stringify(etcWant)}`);
      await inspect(page, tagOf(w, "날짜·구분 없음"), w, { focus: false });
      check(page.errors.length === 0, `${tagOf(w, "날짜 없음")}: 콘솔 오류 ${page.errors.slice(0, 3).join(" | ")}`);
      await page.close();
    }
    const firstYear = months[0]?.slice(0, 4);
    if (firstYear && firstYear !== latest?.slice(0, 4)) {
      // 그해 줄이 0건인 한 해 보기 (예시 데이터로는 안 생겨서 줄을 지워 만든다)
      const page = await context.newPage();
      await page.route(`**/api/groups/${login}`, async (r) => {
        const res = await r.fetch();
        const b = await res.json();
        await r.fulfill({ response: res, json: { ...b, cashbook: b.cashbook.filter((x) => !x.date?.startsWith(firstYear)) } });
      });
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(DEV.baseUrl + `${page0}?year=${firstYear}`);
      const empty = await page.getByText(`${firstYear}년에는 입출금이 없어요`).waitFor({ timeout: 5000 }).then(() => true, () => false);
      check(empty, `${tagOf(390, "빈 해")}: "${firstYear}년에는 입출금이 없어요" 없음`);
      await page.close();
    }
  }
}
// 11) S5 통계
if (login && login !== "admin" && paths.includes(`/g/${login}/stats`)) {
  const page0 = `/g/${login}/stats`;
  const bundle = JSON.parse(readFileSync(new URL(DEV.groups[login].bundle, import.meta.url.replace(/scripts\/qa\.mjs$/, ""))));
  const tagOf = (w, what) => `[${engine} ${w}] S5 ${what}`;
  const nf = new Intl.NumberFormat("ko-KR");
  const thisMonth = bundle.generated_at.slice(0, 7);
  const thisYear = Number(thisMonth.slice(0, 4));
  const monthly = bundle.stats.monthly;
  const months = monthly.map((s) => s.month);
  const pctOf = (r) => `${Math.round(r * 100)}%`;
  const figure = (page, title) => page.locator("figure").filter({ has: page.locator("figcaption", { hasText: title }) });
  const hrefOf = (tab, q) => `/g/${login}/${tab}?${new URLSearchParams(q)}`; // 코드(screenHref)와 같은 인코딩
  const ready = (page) => page.locator("main dl, main p.text-card").first().waitFor({ timeout: 10000 }).catch(() => {}); // 따로 불러오는 화면 + 묶음
  // 기대값: 시안 lib/stats.ts 와 같은 규칙으로 따로 계산해 화면과 대조한다
  const PERIODS = {
    this: { q: "", rows: monthly.filter((s) => s.month.startsWith(String(thisYear))) },
    last: { q: "?period=last", rows: monthly.filter((s) => s.month.startsWith(String(thisYear - 1))) },
    all: { q: "?period=all", rows: monthly },
    custom: { q: `?period=custom&from=${months[1] ?? months[0]}&to=${months[Math.min(4, months.length - 1)]}`, rows: monthly.slice(months[1] ? 1 : 0, Math.min(4, months.length - 1) + 1) },
  };
  for (const [name, pd] of Object.entries(PERIODS)) {
    for (const w of name === "this" ? [390, 1440] : [1440]) {
      const page = await open(context, page0 + pd.q, w);
      await ready(page);
      const tag = tagOf(w, name);
      if (pd.rows.length === 0) {
        const empty = await page.getByText("이 기간에는 기록이 없어요").waitFor({ timeout: 10000 }).then(() => true, () => false);
        check(empty, `${tag}: 기록 없는 기간인데 안내가 없음`);
        await page.close();
        continue;
      }
      // T1 요약 (표시용 합계·평균, 납부율은 지난달까지)
      const income = pd.rows.reduce((s, r) => s + r.income, 0);
      const expense = pd.rows.reduce((s, r) => s + r.expense, 0);
      const done = pd.rows.filter((r) => r.month < thisMonth);
      const due = done.reduce((s, r) => s + r.members_due, 0);
      const paid = done.reduce((s, r) => s + r.members_paid, 0);
      // 카드마다 제목(dt)·값(dd)을 따로 비교 (다른 숫자 안에 든 숫자로 통과하지 않게). evaluateAll 은 기다리지 않아서 카드를 먼저 기다린다
      await page.locator("main dl > div").nth(4).waitFor({ timeout: 10000 }).catch(() => {});
      await figure(page, "지출 분류").waitFor({ timeout: 10000 }).catch(() => {});
      const tiles = await page
        .locator("main dl")
        .first()
        .locator(":scope > div")
        .evaluateAll((els) => els.map((e) => ({ dt: (e.querySelector("dt")?.textContent ?? "").replace(/\s+/g, " ").trim(), dd: (e.querySelector("dd")?.textContent ?? "").trim() })));
      const net = income - expense;
      const signed = (n, plus) => (n === 0 ? "0원" : `${plus ? "+" : "−"}${nf.format(Math.abs(n))}원`);
      const want = [
        ["들어온 돈", signed(income, true)],
        ["나간 돈", signed(expense, false)],
        [net >= 0 ? "늘어난 돈" : "줄어든 돈", signed(net, net >= 0)],
        [`한 달 평균 지출 · ${pd.rows.length}개월`, `${nf.format(Math.round(expense / pd.rows.length))}원`],
        ["평균 납부율 · 지난달까지", due ? pctOf(paid / due) : "–"],
      ];
      want.forEach(([dt, dd], i) => {
        const t = tiles[i];
        check(t?.dt === dt && t?.dd === dd, `${tag} T1 ${i + 1}번 카드: ${JSON.stringify(t)} ≠ ${dt} / ${dd}`);
      });
      // T4 분류: 상위 6개 + 그 밖 (8개 이상일 때)
      const sums = new Map();
      for (const r of pd.rows) for (const [k, v] of Object.entries(r.expense_by_category)) sums.set(k, (sums.get(k) ?? 0) + v);
      const cats = [...sums].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
      const catRows = await figure(page, "지출 분류").locator("ul a").count();
      check(catRows === (cats.length > 7 ? 7 : cats.length), `${tag} T4: 줄 ${catRows}개, 분류 ${cats.length}개`);
      if (cats[0]) {
        const href = await figure(page, "지출 분류").locator("ul a").first().getAttribute("href");
        // 올해·작년이면 그해 보기, 그 밖은 전체 기간 (design/states.md 17번)
        const range = name === "this" ? { year: String(thisYear) } : name === "last" ? { year: String(thisYear - 1) } : { month: "all" };
        check(href === hrefOf("ledger", { ...range, cat: cats[0][0] }), `${tag} T4: 첫 줄 링크 ${href}`);
      }
      // T8 큰 지출: 기간 안 지출 금액순
      const set = new Set(pd.rows.map((r) => r.month));
      const top = bundle.cashbook.filter((r) => r.kind !== "수입" && r.amount !== null && r.date && set.has(r.date.slice(0, 7))).sort((a, b) => b.amount - a.amount).slice(0, 5);
      const topLinks = figure(page, "큰 지출 TOP 5").locator("ol a");
      const hrefs = await topLinks.evaluateAll((els) => els.map((e) => e.getAttribute("href")));
      const wantHrefs = top.map((r) => hrefOf("ledger", { month: r.date.slice(0, 7), seq: String(r.seq) }));
      check(JSON.stringify(hrefs) === JSON.stringify(wantHrefs), `${tag} T8: 순서·링크가 묶음과 다름`);
      // T2·T3 아래 링크 = 기간 마지막 달, 표로 보기 줄 수 = 기간 달 수
      const last = pd.rows.at(-1).month;
      for (const t of ["잔액 추이", "월별 수입·지출"]) {
        const href = await figure(page, t).getByRole("link", { name: /입출금 보기/ }).getAttribute("href");
        check(href === hrefOf("ledger", { month: last }), `${tag} ${t}: 링크 ${href}`);
      }
      const t5 = await figure(page, "납부율 추이").getByRole("link", { name: /입금 표 보기/ }).getAttribute("href");
      check(t5 === hrefOf("deposits", { year: last.slice(0, 4), view: "table", month: last }), `${tag} T5: 링크 ${t5}`);
      await figure(page, "잔액 추이").getByText("표로 보기").click();
      const tableRows = await figure(page, "잔액 추이").locator("tbody tr").count();
      check(tableRows === pd.rows.length, `${tag} T2 표로 보기: ${tableRows}줄 ≠ ${pd.rows.length}달`);
      if (name === "this") {
        // T6 회원별 (기간과 상관없음): 줄 수·낸 달
        const ids = new Set(bundle.members.map((m) => m.id));
        const list = bundle.stats.members.filter((s) => ids.has(s.member_id));
        const t6 = figure(page, "회원별 납부").locator("ul a");
        check((await t6.count()) === list.length, `${tag} T6: 줄 ${await t6.count()} ≠ ${list.length}`);
        const firstHref = await t6.first().getAttribute("href");
        check(firstHref === hrefOf("deposits", { view: "members", year: String(thisYear), member: list[0]?.member_id ?? "" }), `${tag} T6: 링크 ${firstHref}`);
        // 줄마다 낸 달·낸 금액·미납 비교
        const t6rows = await t6.evaluateAll((els) => els.map((e) => e.textContent ?? ""));
        list.forEach((s, i) => {
          const t = t6rows[i] ?? "";
          const ok = t.includes(`${s.paid_months}개월`) && t.includes(`${nf.format(s.total_paid)}원`) && (s.unpaid_months > 0) === t.includes(`미납 ${s.unpaid_months}개월`);
          check(ok, `${tag} T6 ${i + 1}번 줄: "${t}" ≠ ${s.paid_months}개월·${s.total_paid}·미납 ${s.unpaid_months}`);
        });
      }
      const tabStops = await page.locator("main svg[tabindex]").count();
      check(tabStops === 0, `${tag}: 차트 그림에 이름 없는 Tab 정지점 ${tabStops}개 (accessibilityLayer)`);
      await inspect(page, tag, w, { focus: false });
      check(page.errors.length === 0, `${tag}: 콘솔 오류 ${page.errors.slice(0, 3).join(" | ")}`);
      await page.close();
    }
  }
  {
    // 직접 지정의 달 고르기: 투명한 선택창에 키보드 포커스가 가면 보이는 겉 영역(label)에 골드 테두리
    const page = await open(context, `${page0}?period=custom`, 1440);
    await ready(page);
    const sel = page.getByLabel("시작 달");
    await sel.focus();
    const ring = await sel.evaluate((el) => {
      const s = getComputedStyle(el.closest("label"));
      return { style: s.outlineStyle, width: s.outlineWidth };
    });
    check(ring.style !== "none" && ring.width !== "0px", `${tagOf(1440, "달 고르기 포커스")}: 겉 영역 테두리 ${JSON.stringify(ring)}`);
    await page.close();
  }
  for (const w of WIDTHS) {
    // 공통 검사를 차트가 다 그려진 뒤 7개 폭에서 (앞의 공통 반복은 따로 불러오는 화면이 그려지기 전에 잴 수 있다)
    const page = await open(context, `${page0}?period=all`, w);
    await ready(page);
    await page.waitForTimeout(300);
    await inspect(page, tagOf(w, "그린 뒤"), w, { focus: w === 390 || w === 1440 });
    await page.close();
  }
  {
    // 마우스로 잔액 추이를 누르면 그 달 입출금으로, T8 을 누르면 그 거래가 표시된 입출금
    const page = await open(context, `${page0}?period=all`, 1440);
    await ready(page);
    const chart = figure(page, "잔액 추이").locator(".recharts-wrapper").first();
    const box = await chart.boundingBox();
    await page.mouse.click(box.x + box.width * 0.6, box.y + box.height / 2);
    await page.waitForURL(`**/g/${login}/ledger?month=*`, { timeout: 3000 }).catch(() => {});
    const m = new URL(page.url()).searchParams.get("month");
    check(new URL(page.url()).pathname.endsWith("/ledger") && months.includes(m), `${tagOf(1440, "차트 누르기")}: ${page.url()}`);
    await page.goto(DEV.baseUrl + `${page0}?period=all`);
    await ready(page);
    await figure(page, "큰 지출 TOP 5").locator("ol a").first().click();
    const marked = await page.locator("[data-seq][aria-current]").first().waitFor({ timeout: 5000 }).then(() => true, () => false);
    check(marked, `${tagOf(1440, "T8 누르기")}: 입출금에서 그 거래가 표시되지 않음 (${page.url()})`);
    // T5 아래 링크 → 입금 표 그 달 행 골드 선, T6 첫 줄 → 회원별 보기에서 그 회원 표시
    await page.goto(DEV.baseUrl + `${page0}?period=all`);
    await ready(page);
    await figure(page, "납부율 추이").getByRole("link", { name: /입금 표 보기/ }).click();
    // 그 달 행에 골드 선 (이번 달 행은 늘 골드 선이라 aria-current 는 다른 달에만 붙는다)
    await page.waitForURL("**/deposits?*", { timeout: 3000 }).catch(() => {});
    const target = new URL(page.url()).searchParams.get("month");
    const row = page.locator(`th[data-month="${target}"]`);
    const rowShown = await row.waitFor({ timeout: 5000 }).then(() => true, () => false);
    const shadow = rowShown ? await row.evaluate((el) => getComputedStyle(el).boxShadow) : "";
    check(shadow.includes("inset"), `${tagOf(1440, "T5 누르기")}: 입금 표에서 ${target} 행에 골드 선이 없음 (${page.url()})`);
    await page.goto(DEV.baseUrl + `${page0}?period=all`);
    await ready(page);
    await figure(page, "회원별 납부").locator("ul a").first().click();
    const memberRow = await page.locator("li[data-member][aria-current]").first().waitFor({ timeout: 5000 }).then(() => true, () => false);
    check(memberRow, `${tagOf(1440, "T6 누르기")}: 회원별 보기에서 그 회원이 표시되지 않음 (${page.url()})`);
    await page.close();
  }
  {
    // 폰 터치: 누르면 이동하지 않고 아래 링크의 달만 바뀐다 (첫 달 쪽을 누름)
    const touch = await browser.newContext(useWebkit ? devices["iPhone 13"] : devices["Pixel 7"]);
    await touch.request.post(`${DEV.baseUrl}/api/login`, { data: { password: DEV.groups[login].password }, headers: { Origin: DEV.baseUrl } });
    const page = await touch.newPage();
    await page.goto(`${DEV.baseUrl}${page0}?period=all`);
    await ready(page);
    const fig = figure(page, "잔액 추이");
    const chart = fig.locator(".recharts-wrapper").first();
    await chart.scrollIntoViewIfNeeded();
    const box = await chart.boundingBox();
    await page.touchscreen.tap(box.x + box.width * 0.2, box.y + box.height / 2);
    await page.waitForTimeout(300);
    const stayed = new URL(page.url()).pathname === page0;
    const href = await fig.getByRole("link", { name: /입출금 보기/ }).getAttribute("href");
    check(stayed && href !== `/g/${login}/ledger?month=${months.at(-1)}`, `[${engine} 폰] S5 차트 터치: 이동 ${!stayed}, 링크 ${href}`);
    await touch.close();
  }
  {
    // T8: 구분·분류가 빈 줄도 지출로 들어가고 분류 자리는 "–" (가장 큰 금액으로 덧붙여 1위로)
    const page = await context.newPage();
    const big = { seq: "QA8", date: `${thisMonth}-02`, kind: null, category: null, detail: "구분 없는 큰 지출", amount: 99_999_999, balance: 0 };
    await page.route(`**/api/groups/${login}`, async (r) => {
      const res = await r.fetch();
      const b = await res.json();
      await r.fulfill({ response: res, json: { ...b, cashbook: [...b.cashbook, big] } });
    });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(DEV.baseUrl + page0);
    await ready(page);
    const first = figure(page, "큰 지출 TOP 5").locator("ol a").first();
    const t = (await first.innerText({ timeout: 5000 }).catch(() => "")).replace(/\s+/g, " ");
    check(t.includes("구분 없는 큰 지출") && t.trim().endsWith("99,999,999") && t.includes("· –"), `${tagOf(1440, "T8 구분·분류 없음")}: 1위 "${t}"`);
    await page.close();
  }
  // 빈 기록·빈 지출 (묶음을 바꿔 돌려준다)
  const EMPTY = {
    nostats: { edit: (b) => ({ ...b, stats: { ...b.stats, monthly: [] } }), texts: ["이 기간에는 기록이 없어요"] },
    noexpense: {
      edit: (b) => ({
        ...b,
        cashbook: b.cashbook.filter((r) => r.kind !== "지출"),
        stats: { ...b.stats, monthly: b.stats.monthly.map((s) => ({ ...s, expense_by_category: {} })) },
      }),
      texts: ["이 기간에는 지출이 없어요"],
    },
  };
  for (const [name, v] of Object.entries(EMPTY)) {
    for (const w of [390, 1440]) {
      const page = await context.newPage();
      page.errors = [];
      page.on("console", (m) => m.type() === "error" && page.errors.push(m.text().slice(0, 80)));
      await page.route(`**/api/groups/${login}`, async (r) => {
        const res = await r.fetch();
        await r.fulfill({ response: res, json: v.edit(await res.json()) });
      });
      await page.setViewportSize({ width: w, height: w < 768 ? 844 : 900 });
      await page.goto(DEV.baseUrl + page0);
      for (const t of v.texts) {
        const shown = await page.getByText(t).first().waitFor({ timeout: 10000 }).then(() => true, () => false);
        check(shown, `${tagOf(w, name)}: "${t}" 없음`);
      }
      await inspect(page, tagOf(w, name), w, { focus: false });
      check(page.errors.length === 0, `${tagOf(w, name)}: 콘솔 오류 ${page.errors.slice(0, 3).join(" | ")}`);
      await page.close();
    }
  }
  for (const w of [390, 1440]) {
    // 불러오는 중 (묶음), 화면 코드를 받는 중(골격), 화면 코드를 못 받음(실패 안내)
    const page = await context.newPage();
    page.errors = [];
    page.on("pageerror", (e) => page.errors.push(String(e).slice(0, 80)));
    await page.route(`**/api/groups/${login}`, () => new Promise(() => {}));
    await page.setViewportSize({ width: w, height: w < 768 ? 844 : 900 });
    await page.goto(DEV.baseUrl + page0);
    const shown = await page.getByText("장부를 불러오고 있어요").waitFor({ timeout: 3000 }).then(() => true, () => false);
    check(shown, `${tagOf(w, "loading")}: 로더가 안 보임`);
    await inspect(page, tagOf(w, "loading"), w, { focus: false });
    check(page.errors.length === 0, `${tagOf(w, "loading")}: 페이지 오류 ${page.errors.join(" | ")}`);
    await page.close();
  }
  {
    const page = await context.newPage();
    await page.route("**/pages/StatsPage.tsx*", (r) => r.abort());
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(DEV.baseUrl + page0);
    const failed = await page.getByText("장부를 불러오지 못했어요").first().waitFor({ timeout: 10000 }).then(() => true, () => false);
    check(failed, `${tagOf(390, "화면 코드 실패")}: 실패 안내가 안 보임 (개발 서버 경로가 다르면 이 검사를 고친다)`);
    const retry = page.getByRole("button", { name: "다시 시도" });
    check((await retry.count()) === 1, `${tagOf(390, "화면 코드 실패")}: [다시 시도] 없음`);
    if (failed) await inspect(page, tagOf(390, "화면 코드 실패"), 390, { focus: false });
    // 연결이 끊긴 채 누르면 새로 불러오지 않고 토스트 (브라우저 오프라인 화면으로 나가지 않게)
    await page.evaluate(() => Object.defineProperty(window.navigator, "onLine", { get: () => false, configurable: true }));
    let navigated = false;
    page.on("framenavigated", (f) => f === page.mainFrame() && (navigated = true));
    await retry.click();
    const toasted = await page.getByText("아직 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.").waitFor({ timeout: 2000 }).then(() => true, () => false);
    check(toasted && !navigated, `${tagOf(390, "화면 코드 실패")}: 연결 없음 다시 시도 — 토스트 ${toasted}, 새로 불러옴 ${navigated}`);
    await page.close();
  }
}

// 12) S6 회칙·공지
if (login && login !== "admin" && paths.includes(`/g/${login}/rules`)) {
  const page0 = `/g/${login}/rules`;
  const bundle = JSON.parse(readFileSync(new URL(DEV.groups[login].bundle, import.meta.url.replace(/scripts\/qa\.mjs$/, ""))));
  const tagOf = (w, what) => `[${engine} ${w}] S6 ${what}`;
  const md = bundle.rules;
  const lines = md.split("\n");
  // 마크다운에서 센 기대값 (코드 블록이 없는 개발 회칙 기준)
  const want = {
    h1: lines.filter((l) => /^# /.test(l)).length,
    h2: lines.filter((l) => /^## /.test(l)).length,
    tableRows: lines.filter((l) => /^\|/.test(l) && !/^\|[-| :]+\|$/.test(l)).length,
    quotes: md.split(/\n{2,}/).filter((b) => b.startsWith(">")).length,
  };
  const withRules = async (w, rules) => {
    const page = await context.newPage();
    page.errors = [];
    page.dialogs = 0;
    page.on("console", (m) => m.type() === "error" && page.errors.push(m.text().slice(0, 80)));
    page.on("pageerror", (e) => page.errors.push(String(e).slice(0, 80)));
    page.on("dialog", (d) => {
      page.dialogs++;
      void d.dismiss();
    });
    if (rules !== undefined)
      await page.route(`**/api/groups/${login}`, async (r) => {
        const res = await r.fetch();
        await r.fulfill({ response: res, json: { ...(await res.json()), rules } });
      });
    await page.setViewportSize({ width: w, height: w < 768 ? 844 : 900 });
    await page.goto(DEV.baseUrl + page0);
    // 본문 또는 빈 상태 (불러오는 중 카드도 같은 글자 스타일이라 문구로 기다린다)
    await page.locator("main article").or(page.getByText("아직 회칙이 없어요")).first().waitFor({ timeout: 10000 }).catch(() => {});
    return page;
  };
  for (const w of [390, 1440]) {
    // 회칙 본문 = 묶음 마크다운 (제목·소제목·표 줄·인용)
    const page = await withRules(w);
    const art = page.locator("main article");
    const got = {
      h1: await art.locator("h1").count(),
      h2: await art.locator("h2").count(),
      tableRows: await art.locator("tr").count(),
      quotes: await art.locator("blockquote").count(),
    };
    check(JSON.stringify(got) === JSON.stringify(want), `${tagOf(w, "본문")}: ${JSON.stringify(got)} ≠ 마크다운 ${JSON.stringify(want)}`);
    if (want.h1 > 0) check((await page.locator("h1.sr-only").count()) === 0, `${tagOf(w, "본문")}: 회칙에 큰 제목이 있는데 숨은 제목도 있음`);
    await inspect(page, tagOf(w, "본문"), w, { focus: false });
    check(page.errors.length === 0, `${tagOf(w, "본문")}: 콘솔 오류 ${page.errors.slice(0, 3).join(" | ")}`);
    await page.close();
  }
  {
    // 위험한 글: 스크립트·이벤트·javascript: 링크·틀·style·그림·입력칸이 남지 않고 실행되지 않는다. 다른 사이트 링크는 rel
    // 항목마다 빈 줄로 나눈다 (원시 HTML 줄 바로 뒤의 마크다운은 HTML 덩어리로 묶여 마크다운으로 바뀌지 않는다)
    const evil = [
      "## 공지",
      "<script>alert(1)</script>",
      '<img src="x" onerror="alert(2)">',
      "![외부 그림](https://example.com/a.png)",
      "[위험한 링크](javascript:alert(3)) [대문자](JaVaScRiPt:alert(5))",
      '<iframe src="https://example.com"></iframe>',
      '<p style="color:red" onclick="alert(4)" aria-hidden="true" data-seq="1">글자</p>',
      '<form action="https://example.com"><input name="pw"><button>보내기</button></form>',
      "```\n코드 블록\n```",
      "#### 작은 제목",
      "[다른 사이트](https://example.com/rules) · [우리 화면](/g/test)",
    ].join("\n\n");
    const page = await withRules(390, evil);
    const art = page.locator("main article");
    const bad = await art.evaluate((el) => [
      ...["script", "img", "iframe", "form", "input", "button", "pre", "code", "h4", "[style]", "[onclick]", "[onerror]", "[aria-hidden]", "[data-seq]"].filter((s) => el.querySelector(s)),
      ...[...el.querySelectorAll("a")].filter((a) => a.protocol === "javascript:").map(() => "javascript: 링크"),
    ]);
    check(bad.length === 0, `${tagOf(390, "위험한 글")}: 남은 요소 ${bad.join(", ")}`);
    // 마크다운 그림·링크가 실제로 마크다운으로 바뀌었는지 (글자 그대로 남았으면 위 검사가 빈 검사가 된다)
    const raw = await art.innerText();
    check(!raw.includes("![") && !raw.includes("](javascript") && raw.includes("위험한 링크") && raw.includes("코드 블록"),
      `${tagOf(390, "위험한 글")}: 마크다운이 그대로 남음 또는 글자가 사라짐 (${raw.replace(/\s+/g, " ").slice(0, 120)})`);
    await page.waitForTimeout(300);
    check(page.dialogs === 0, `${tagOf(390, "위험한 글")}: 대화상자 ${page.dialogs}번 뜸 (스크립트 실행)`);
    const ext = await art.locator('a[href="https://example.com/rules"]').getAttribute("rel");
    const own = await art.locator('a[href="/g/test"]').getAttribute("rel");
    check(ext === "noopener noreferrer" && own === null, `${tagOf(390, "링크")}: 다른 사이트 rel "${ext}", 우리 화면 rel "${own}"`);
    check((await page.locator("h1.sr-only", { hasText: "회칙·공지" }).count()) === 1, `${tagOf(390, "숨은 제목")}: 큰 제목 없는 회칙인데 숨은 제목이 없음`);
    await page.close();
  }
  for (const w of [390, 1440]) {
    // 빈 회칙
    const page = await withRules(w, "  \n");
    const empty = await page.getByText("아직 회칙이 없어요").waitFor({ timeout: 5000 }).then(() => true, () => false);
    check(empty && (await page.getByText("총무가 PC에서 회칙을 올리면 여기에 보여요.").isVisible()), `${tagOf(w, "빈 회칙")}: 빈 상태가 안 보임`);
    await inspect(page, tagOf(w, "빈 회칙"), w, { focus: false });
    await page.close();
  }
  for (const w of [390, 1440]) {
    const page = await context.newPage();
    page.errors = [];
    page.on("pageerror", (e) => page.errors.push(String(e).slice(0, 80)));
    await page.route(`**/api/groups/${login}`, () => new Promise(() => {}));
    await page.setViewportSize({ width: w, height: w < 768 ? 844 : 900 });
    await page.goto(DEV.baseUrl + page0);
    const shown = await page.getByText("장부를 불러오고 있어요").waitFor({ timeout: 3000 }).then(() => true, () => false);
    check(shown, `${tagOf(w, "loading")}: 로더가 안 보임`);
    await inspect(page, tagOf(w, "loading"), w, { focus: false });
    check(page.errors.length === 0, `${tagOf(w, "loading")}: 페이지 오류 ${page.errors.join(" | ")}`);
    await page.close();
  }
}

// 13) S7 관리자 대시보드
if (login === "admin" && paths.includes("/admin")) {
  const tagOf = (w, what) => `[${engine} ${w}] S7 ${what}`;
  const nf = (n) => new Intl.NumberFormat("ko-KR").format(n);
  const real = await (await context.request.get(`${DEV.baseUrl}/api/admin/dashboard`)).json();
  const cards = (page) => page.locator("main ul > li");
  const ready = (page) => page.locator("main ul > li").first().waitFor({ timeout: 10000 }).catch(() => {});
  {
    // 실제 응답 그대로: 카드 수·잔액·미납·검토 배지·반영 시각 = 대시보드 응답
    const page = await open(context, "/admin", 1440);
    await ready(page);
    check((await cards(page).count()) === real.groups.length, `${tagOf(1440, "카드")}: ${await cards(page).count()}장 ≠ 응답 ${real.groups.length}곳`);
    for (const [i, g] of real.groups.entries()) {
      const t = (await cards(page).nth(i).innerText()).replace(/\s+/g, " ");
      if (g.name === null) {
        check(t.includes("아직 올린 장부가 없어요"), `${tagOf(1440, g.id)}: 장부 없는 카드 문구 없음`);
        continue;
      }
      const want = [g.name, `${g.balance === null ? "–" : `${nf(g.balance)}원`}`, `${g.unpaid_members}명`];
      if (g.review_count > 0) want.push(`검토 대기 ${g.review_count}건`);
      const md = (x) => `${Number(x.slice(5, 7))}/${Number(x.slice(8, 10))}`;
      if (g.last_import) want.push(`마지막 거래 ${md(g.last_import.last_tx)}`);
      if (g.last_import?.exported_at) want.push(`${md(g.last_import.exported_at)} ${g.last_import.exported_at.slice(11, 16)} 반영`);
      // 실제 응답의 공유 상태 = 그 카드의 버튼 문구
      const m = `${Number(g.share.month.slice(5, 7))}월`;
      want.push({ locked: `${m} 정산까지`, needs_import: `PC에서 ${m} 거래내역 반영 필요`, ready: `${m} 정산 공유하기`, done: "전송 완료" }[g.share.state]);
      for (const v of want) check(t.includes(v), `${tagOf(1440, g.id)}: "${v}" 없음 (${t.slice(0, 120)})`);
      if (g.review_count === 0) check(!t.includes("검토 대기"), `${tagOf(1440, g.id)}: 검토 0건인데 배지가 있음`);
      const href = await cards(page).nth(i).getByRole("link").first().getAttribute("href");
      check(href === `/g/${encodeURIComponent(g.id)}`, `${tagOf(1440, g.id)}: 이름 링크 ${href}`);
    }
    await page.close();
  }
  // 공유 버튼 4상태 + 장부 없는 모임 (응답을 바꿔 만든다)
  const soonMs = (s) => new Date(Date.now() + s * 1000).toISOString();
  const SHARE = {
    ready: { state: "ready", month: "2026-11", opens_at: "2026-11-29T15:00:00.000Z", done_at: null, next_opens_at: null },
    done: { state: "done", month: "2026-11", opens_at: "2026-11-29T15:00:00.000Z", done_at: "2026-11-30T12:04:00.000Z", next_opens_at: soonMs(30 * 86400) },
    needs_import: { state: "needs_import", month: "2026-11", opens_at: "2026-11-29T15:00:00.000Z", done_at: null, next_opens_at: null },
    locked: { state: "locked", month: "2026-11", opens_at: soonMs(3 * 86400), done_at: null, next_opens_at: null },
  };
  const named = real.groups.filter((g) => g.name !== null);
  check(named.length > 0, `${tagOf(1440, "가짜 응답")}: 장부가 있는 모임이 없음 (npm run dev:seed 를 했는지 확인) — 아래 4상태 검사를 건너뜀`);
  const fake = (shares) => ({
    groups: [
      ...Object.values(shares).map((s, i) => ({ ...named[i % named.length], id: `${named[i % named.length].id}-${i}`, share: s })),
      { id: "hiking", name: null, last_import: null, balance: null, unpaid_members: 0, review_count: 0, share: SHARE.needs_import },
    ],
  });
  if (named.length > 0) {
  for (const w of [390, 1440]) {
    const page = await context.newPage();
    page.errors = [];
    page.on("console", (m) => m.type() === "error" && page.errors.push(m.text().slice(0, 80)));
    await page.route("**/api/admin/dashboard", (r) => r.fulfill({ json: fake(SHARE) }));
    await page.setViewportSize({ width: w, height: w < 768 ? 844 : 900 });
    await page.goto(DEV.baseUrl + "/admin");
    await ready(page);
    const t = (i) => cards(page).nth(i).innerText().then((x) => x.replace(/\s+/g, " "));
    check((await t(0)).includes("11월 정산 공유하기"), `${tagOf(w, "전송 가능")}: 버튼 문구 없음`);
    const done = await t(1);
    check(done.includes("11/30 21:04 전송 완료") && done.includes("다시 보내기") && /12월 정산까지 D-\d+ \d\d:\d\d:\d\d/.test(done), `${tagOf(w, "완료")}: "${done.slice(-80)}"`);
    check((await t(2)).includes("PC에서 11월 거래내역 반영 필요"), `${tagOf(w, "반영 필요")}: 버튼 문구 없음`);
    const locked = await t(3);
    check(/11월 정산까지 D-[23] \d\d:\d\d:\d\d/.test(locked), `${tagOf(w, "잠김")}: 카운트다운 "${locked.slice(-40)}"`);
    const a = /D-\d+ (\d\d:\d\d:\d\d)/.exec(locked)?.[1];
    await page.waitForTimeout(1300);
    const b = /D-\d+ (\d\d:\d\d:\d\d)/.exec(await t(3))?.[1];
    check(a && b && a !== b, `${tagOf(w, "잠김")}: 1초가 지나도 남은 시간이 그대로 (${a} → ${b})`);
    check((await t(4)).includes("아직 올린 장부가 없어요"), `${tagOf(w, "장부 없음")}: 문구 없음`);
    // 잠김·반영 필요 버튼은 누를 수 없음 표시
    const disabled = await page.locator("main ul > li button[aria-disabled='true']").count();
    check(disabled === 2, `${tagOf(w, "공유 버튼")}: 누를 수 없는 버튼 ${disabled}개 (잠김·반영 필요 2개여야 함)`);
    await inspect(page, tagOf(w, "4상태"), w, { focus: w === 1440 });
    check(page.errors.length === 0, `${tagOf(w, "4상태")}: 콘솔 오류 ${page.errors.slice(0, 3).join(" | ")}`);
    if (w === 1440) {
      // [공유하기] → S8 주소
      await cards(page).nth(0).getByRole("button", { name: "11월 정산 공유하기" }).click();
      await page.waitForURL("**/admin/share/**", { timeout: 3000 }).catch(() => {});
      check(new URL(page.url()).pathname === `/admin/share/${encodeURIComponent(`${named[0].id}-0`)}`, `${tagOf(w, "공유하기")}: ${page.url()}`);
    }
    await page.close();
  }
  {
    // 카운트다운이 다 되면 상태를 한 번 다시 받아온다 (매초 묻지 않는다). 열리는 시각은 첫 요청 기준 2초 뒤 (화면이 늦게 떠도 흔들리지 않게)
    const page = await context.newPage();
    let asked = 0;
    let opens = null;
    await page.route("**/api/admin/dashboard", (r) => {
      asked++;
      opens ??= soonMs(2);
      return r.fulfill({ json: fake({ locked: { ...SHARE.locked, opens_at: opens } }) });
    });
    await page.goto(DEV.baseUrl + "/admin");
    await ready(page);
    await page.waitForTimeout(1500);
    const before = asked;
    await page.waitForTimeout(3000);
    const after = asked;
    await page.waitForTimeout(2000);
    // 개발 서버는 StrictMode 라 처음 요청이 두 번일 수 있다: 열린 뒤 딱 한 번 더, 그 뒤로는 묻지 않는지 본다
    check(after === before + 1 && asked === after, `${tagOf(1440, "다시 받아오기")}: 열리기 전 ${before}번, 열린 뒤 ${after}번, 2초 더 지나 ${asked}번`);
    await page.close();
  }
  }
  {
    // 401: S1 로 보내고 "다시 로그인해 주세요" (전에 관리자로 들어온 기기)
    const page = await open(context, "/", 390);
    await page.evaluate(() => window.localStorage.setItem("sageledger.lastPlace", "admin"));
    await page.route("**/api/admin/dashboard", (r) => r.fulfill({ status: 401, json: { error: "x" } }));
    await page.goto(DEV.baseUrl + "/admin");
    const ok = await page.getByText("다시 로그인해 주세요").waitFor({ timeout: 3000 }).then(() => true, () => false);
    check(ok && new URL(page.url()).pathname === "/", `${tagOf(390, "401")}: S1 안내로 가지 않음 (${page.url()})`);
    await page.evaluate(() => window.localStorage.removeItem("sageledger.lastPlace"));
    await page.close();
  }
  // 화면 전체 상태 (design/states.md 21~24): 불러오는 중·실패(+다시 시도)·끊김·모임 없음·403
  {
    const page = await context.newPage();
    page.errors = [];
    page.on("pageerror", (e) => page.errors.push(String(e).slice(0, 80)));
    let release = () => {};
    await page.route("**/api/admin/dashboard", async (r) => {
      await new Promise((res) => (release = res));
      await r.fulfill({ status: 500, json: { error: "x" } });
    });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(DEV.baseUrl + "/admin");
    const loading = await page.getByText("대시보드를 불러오고 있어요", { exact: true }).locator("visible=true").first().waitFor({ timeout: 3000 }).then(() => true, () => false);
    check(loading, `${tagOf(1440, "불러오는 중")}: 로더 문구가 안 보임`);
    await inspect(page, tagOf(1440, "불러오는 중"), 1440, { focus: false });
    release();
    const failed = await page.getByText("대시보드를 불러오지 못했어요").first().waitFor({ timeout: 5000 }).then(() => true, () => false);
    check(failed, `${tagOf(1440, "실패")}: 실패 안내가 안 보임`);
    await inspect(page, tagOf(1440, "실패"), 1440, { focus: false });
    // [다시 시도] → 성공하면 카드
    await page.unroute("**/api/admin/dashboard");
    await page.getByRole("button", { name: "다시 시도" }).click();
    const back = await cards(page).first().waitFor({ timeout: 5000 }).then(() => true, () => false);
    check(back, `${tagOf(1440, "다시 시도")}: 눌러도 대시보드가 안 나옴`);
    check(page.errors.length === 0, `${tagOf(1440, "실패")}: 페이지 오류 ${page.errors.join(" | ")}`);
    await page.close();
  }
  {
    // 인터넷 끊김: 같은 실패 화면, 제목만 끊김 문구
    const page = await context.newPage();
    await page.addInitScript(() => Object.defineProperty(window.navigator, "onLine", { get: () => false }));
    await page.route("**/api/admin/dashboard", (r) => r.abort());
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(DEV.baseUrl + "/admin");
    const shown = await page.getByText("인터넷에 연결되어 있지 않아요").first().waitFor({ timeout: 5000 }).then(() => true, () => false);
    check(shown, `${tagOf(390, "끊김")}: 끊김 안내가 안 보임`);
    await page.close();
  }
  for (const w of [390, 1440]) {
    // 모임 없음: 모임 수 숨김 + 빈 상태
    const page = await context.newPage();
    await page.route("**/api/admin/dashboard", (r) => r.fulfill({ json: { groups: [] } }));
    await page.setViewportSize({ width: w, height: w < 768 ? 844 : 900 });
    await page.goto(DEV.baseUrl + "/admin");
    const shown = await page.getByText("아직 등록된 모임이 없어요").waitFor({ timeout: 5000 }).then(() => true, () => false);
    const t = await page.locator("main").innerText();
    check(shown && t.includes("PC 프로그램에서 모임을 추가하면 여기에 보여요.") && !t.includes("모임 0곳"), `${tagOf(w, "모임 없음")}: "${t.slice(0, 80)}"`);
    await inspect(page, tagOf(w, "모임 없음"), w, { focus: false });
    await page.close();
  }
  {
    // 403 (그룹 비밀번호로 /admin): 관리자 배지 없는 틀 + [다른 비밀번호로 들어가기]
    const page = await context.newPage();
    await page.route("**/api/admin/dashboard", (r) => r.fulfill({ status: 403, json: { error: "forbidden" } }));
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(DEV.baseUrl + "/admin");
    const shown = await page.getByText("관리자 화면은 볼 수 없어요").first().waitFor({ timeout: 5000 }).then(() => true, () => false);
    const t = await page.locator("body").innerText();
    check(shown && t.includes("지금 로그인한 비밀번호로는 모임 장부만 볼 수 있어요.") && !t.includes("관리자\n") && (await page.getByRole("button", { name: "다른 비밀번호로 들어가기" }).count()) === 1,
      `${tagOf(390, "403")}: 안내·버튼`);
    await inspect(page, tagOf(390, "403"), 390, { focus: false });
    await page.close();
  }
  if (named.length > 0) {
    // 다시 받기가 실패해도 보이던 카드는 그대로
    const page = await context.newPage();
    let n = 0;
    let opens = null;
    await page.route("**/api/admin/dashboard", (r) => {
      n++;
      opens ??= soonMs(2);
      // 열리기 전에는 정상, 열린 뒤 다시 받기는 실패 (개발 서버 StrictMode 는 첫 요청이 두 번이라 횟수 대신 시각으로 나눈다)
      return Date.now() < Date.parse(opens) ? r.fulfill({ json: fake({ locked: { ...SHARE.locked, opens_at: opens } }) }) : r.fulfill({ status: 500, json: { error: "x" } });
    });
    await page.goto(DEV.baseUrl + "/admin");
    await ready(page);
    const first = n;
    await page.waitForTimeout(4500);
    const still = await cards(page).count();
    check(n >= first + 1 && still > 0, `${tagOf(1440, "다시 받기 실패")}: 처음 ${first}번, 뒤 ${n}번, 카드 ${still}장 (다시 받고도 카드가 남아야 함)`);
    await page.close();
  }
  if (named.length > 0) {
    // 시계가 빨라 열린 뒤에도 잠김이면 5초 뒤 한 번 더 묻는다 (최대 3번, spec 4.4)
    const page = await context.newPage();
    let n = 0;
    const past = new Date(Date.now() - 1000).toISOString();
    await page.route("**/api/admin/dashboard", (r) => {
      n++;
      return r.fulfill({ json: fake({ locked: { ...SHARE.locked, opens_at: past } }) });
    });
    await page.goto(DEV.baseUrl + "/admin");
    await ready(page);
    const first = n;
    await page.waitForTimeout(6500);
    check(n === first + 1, `${tagOf(1440, "시계 차이")}: 처음 ${first}번, 6.5초 뒤 ${n}번 (한 번 더 물어야 함)`);
    await page.close();
  }
  if (named.length > 0) {
    // 지난달 전송 가능도 이번 달이 열리는 시각(next_opens_at)에 한 번 다시 받는다
    const page = await context.newPage();
    let n = 0;
    let next = null;
    await page.route("**/api/admin/dashboard", (r) => {
      n++;
      next ??= soonMs(2);
      return r.fulfill({ json: fake({ ready: { ...SHARE.ready, month: "2026-10", next_opens_at: next } }) });
    });
    await page.goto(DEV.baseUrl + "/admin");
    await ready(page);
    await page.waitForTimeout(1200);
    const before = n;
    await page.waitForTimeout(3000);
    check(n === before + 1, `${tagOf(1440, "다음 달 열림")}: 열리기 전 ${before}번, 열린 뒤 ${n}번`);
    await page.close();
  }
}

// 14) S8 공유 미리보기
if (login === "admin" && paths.some((p) => p.startsWith("/admin/share/"))) {
  const gid = paths.find((p) => p.startsWith("/admin/share/")).split("/").pop();
  const page0 = `/admin/share/${gid}`;
  const tagOf = (w, what) => `[${engine} ${w}] S8 ${what}`;
  const png = readFileSync(new URL("../public/icon-512.png", import.meta.url));
  const SUMMARY = "11월 정산 요약 (검수용 가짜 문구)\n회원1 · 회원2 미납";
  const SH = {
    ready: { state: "ready", month: "2026-11", opens_at: "2026-11-29T15:00:00.000Z", done_at: null, next_opens_at: null },
    done: { state: "done", month: "2026-11", opens_at: "2026-11-29T15:00:00.000Z", done_at: "2026-11-30T12:04:00.000Z", next_opens_at: null },
    locked: { state: "locked", month: "2026-11", opens_at: new Date(Date.now() + 3 * 86400 * 1000).toISOString(), done_at: null, next_opens_at: null },
    needs_import: { state: "needs_import", month: "2026-11", opens_at: "2026-11-29T15:00:00.000Z", done_at: null, next_opens_at: null },
  };
  /** 공유 상태·캡처·완료 표시를 가로채 연다. init: 페이지에 미리 넣을 흉내 (클립보드·공유창) */
  const openShare = async (ctx, w, { share = SH.ready, name = "검수 모임", capture = "png", init, done } = {}) => {
    const page = await ctx.newPage();
    page.errors = [];
    page.posts = 0;
    page.captures = 0;
    page.on("console", (m) => m.type() === "error" && !m.text().includes("Failed to load resource") && page.errors.push(m.text().slice(0, 80)));
    page.on("pageerror", (e) => page.errors.push(String(e).slice(0, 80)));
    if (init) await page.addInitScript(init);
    await page.route(`**/api/admin/groups/${gid}/share`, (r) =>
      r.fulfill({ json: { name, share, summary: share.state === "ready" || share.state === "done" ? SUMMARY : null } }),
    );
    await page.route(`**/api/admin/groups/${gid}/share/capture`, (r) => {
      page.captures++;
      return capture === "png" ? r.fulfill({ status: 200, contentType: "image/png", body: png }) : r.fulfill({ status: 404, json: { error: "not available" } });
    });
    await page.route(`**/api/admin/groups/${gid}/share/done`, (r) => {
      page.posts++;
      return r.fulfill(done ?? { json: { share: { ...SH.done, done_at: "2026-11-30T13:15:00.000Z" } } });
    });
    if (!ctx._mobile) await page.setViewportSize({ width: w, height: w < 768 ? 844 : 900 });
    await page.goto(DEV.baseUrl + page0);
    await page.locator("main h1").first().waitFor({ timeout: 10000 }).catch(() => {});
    await page.locator("main h1:not(.sr-only), main p.text-card").first().waitFor({ timeout: 10000 }).catch(() => {});
    return page;
  };
  const okClipboard = () => {
    window.__copied = null;
    Object.defineProperty(navigator, "clipboard", { value: { writeText: (t) => ((window.__copied = t), Promise.resolve()) }, configurable: true });
  };
  const toastText = (page) => page.locator('[role="status"]').last().innerText().catch(() => "");
  const confirmBtn = (page) => page.getByRole("button", { name: "보냈어요" });

  for (const w of [390, 1440]) {
    // PC(마우스 기기) 전송 가능: 문구 = 요약, 이미지·크게 보기, [보냈어요]는 행동 전 꺼짐 → [문구 복사] → 켜짐 → 완료 표시
    const page = await openShare(context, w, { init: okClipboard });
    const main = (await page.locator("main").innerText()).replace(/\s+/g, " ");
    check(main.includes("검수 모임") && main.includes("11월 정산 공유") && main.includes("11월 정산 요약 (검수용 가짜 문구)"), `${tagOf(w, "전송 가능")}: 이름·제목·문구 (${main.slice(0, 120)})`);
    const img = await page.locator('main img[alt="보낼 이미지"]').evaluate((i) => i.complete && i.naturalWidth > 0).catch(() => false);
    check(img, `${tagOf(w, "전송 가능")}: 캡처 이미지가 안 보임`);
    check((await page.getByRole("link", { name: "크게 보기" }).getAttribute("href")) === `/api/admin/groups/${gid}/share/capture`, `${tagOf(w, "크게 보기")}: 주소`);
    check(await confirmBtn(page).isDisabled(), `${tagOf(w, "보냈어요")}: 아무것도 안 했는데 켜져 있음`);
    await inspect(page, tagOf(w, "전송 가능"), w, { focus: w === 1440 });
    await page.getByRole("button", { name: "문구 복사" }).click();
    const copied = await page.evaluate(() => window.__copied);
    check(copied === SUMMARY && (await toastText(page)).includes("문구를 복사했어요"), `${tagOf(w, "문구 복사")}: 복사 ${JSON.stringify(copied)}, 토스트`);
    check(await confirmBtn(page).isEnabled(), `${tagOf(w, "보냈어요")}: 문구를 복사했는데 꺼져 있음`);
    await confirmBtn(page).click();
    const done = await page.getByText("11/30 22:15 전송 완료").waitFor({ timeout: 3000 }).then(() => true, () => false);
    check(done && page.posts === 1 && (await toastText(page)).includes("전송 완료로 표시했어요"), `${tagOf(w, "보냈어요")}: 완료 화면 ${done}, 요청 ${page.posts}번`);
    check(page.errors.length === 0, `${tagOf(w, "전송 가능")}: 콘솔 오류 ${page.errors.slice(0, 3).join(" | ")}`);
    await page.close();
  }
  {
    // [이미지 저장]: 캡처를 파일로 내려받는다
    const page = await openShare(context, 1440);
    const dl = page.waitForEvent("download", { timeout: 5000 }).catch(() => null);
    await page.getByRole("button", { name: "이미지 저장" }).click();
    const d = await dl;
    check(d?.suggestedFilename() === `${gid}-2026-11.png` && (await confirmBtn(page).isEnabled()), `${tagOf(1440, "이미지 저장")}: 내려받기 ${d?.suggestedFilename()}`);
    await page.close();
  }
  {
    // 복사 실패 (states.md 11번): 문구 상자 전체 선택 + 오류 토스트, [보냈어요]는 켜지지 않는다
    const page = await openShare(context, 1440, {
      init: () => Object.defineProperty(navigator, "clipboard", { value: { writeText: () => Promise.reject(new Error("x")) }, configurable: true }),
    });
    await page.getByRole("button", { name: "문구 복사" }).click();
    const sel = await page.evaluate(() => String(window.getSelection()));
    check(sel.includes("검수용 가짜 문구") && (await toastText(page)).includes("복사하지 못했어요") && (await confirmBtn(page).isDisabled()),
      `${tagOf(1440, "복사 실패")}: 선택 "${sel.slice(0, 20)}", 보냈어요 꺼짐이어야 함`);
    await page.close();
  }
  {
    // 캡처 없음 (states.md 9번): 점선 자리 + 버튼 모두 꺼짐
    const page = await openShare(context, 1440, { capture: "404" });
    const shown = await page.getByText("아직 캡처 이미지가 없어요").waitFor({ timeout: 5000 }).then(() => true, () => false);
    const off = await Promise.all(["이미지 저장", "문구 복사", "보냈어요"].map((n) => page.getByRole("button", { name: n }).isDisabled()));
    check(shown && off.every(Boolean), `${tagOf(1440, "캡처 없음")}: 안내 ${shown}, 꺼짐 ${off}`);
    await inspect(page, tagOf(1440, "캡처 없음"), 1440, { focus: false });
    await page.close();
  }
  {
    // 폰(터치): [문구 복사하고 이미지 공유하기] 하나 → 복사 + 공유창 → [보냈어요] 켜짐. 파일 공유가 안 되면 PC 순서 + 폰 안내 (10번)
    const touch = await browser.newContext(useWebkit ? devices["iPhone 13"] : devices["Pixel 7"]);
    touch._mobile = true;
    await touch.request.post(`${DEV.baseUrl}/api/login`, { data: { password: DEV.adminPassword }, headers: { Origin: DEV.baseUrl } });
    const shareOk = () => {
      window.__copied = null;
      window.__shared = 0;
      Object.defineProperty(navigator, "clipboard", { value: { writeText: (t) => ((window.__copied = t), Promise.resolve()) }, configurable: true });
      navigator.canShare = () => true;
      navigator.share = () => ((window.__shared += 1), Promise.resolve());
    };
    let page = await openShare(touch, 390, { init: shareOk });
    await page.getByRole("button", { name: "문구 복사하고 이미지 공유하기" }).click();
    const r = await page.evaluate(() => ({ copied: window.__copied, shared: window.__shared }));
    check(r.copied === SUMMARY && r.shared === 1 && (await confirmBtn(page).isEnabled()) && (await toastText(page)).includes("공유창을 열었어요"),
      `[${engine} 폰] S8 공유: ${JSON.stringify(r)}, 보냈어요 켜짐이어야 함`);
    await inspect(page, `[${engine} 폰] S8 공유`, 390, { focus: false });
    await page.close();
    page = await openShare(touch, 390, { init: () => (navigator.canShare = () => false) });
    // 파일을 받은 뒤에야 공유 가능 여부를 알 수 있어서 순서가 바뀐다
    await page.getByRole("button", { name: "이미지 저장" }).waitFor({ timeout: 5000 }).catch(() => {});
    const t = (await page.locator("main").innerText()).replace(/\s+/g, " ");
    check(t.includes("이미지 저장") && t.includes("카톡 단톡방에서 사진으로 보내고") && !t.includes("문구 복사하고 이미지 공유하기"), `[${engine} 폰] S8 파일 공유 안 됨: PC 순서·폰 안내가 아님`);
    await page.close();
    await touch.close();
  }
  for (const w of [390, 1440]) {
    // 완료: 완료 버튼 + 안내, [다시 보내기] → 순서가 다시 나온다
    const page = await openShare(context, w, { share: SH.done });
    const t = (await page.locator("main").innerText()).replace(/\s+/g, " ");
    check(t.includes("11/30 21:04 전송 완료") && t.includes("다시 보내면 완료 시각이 새로 바뀌어요") && !t.includes("보내는 순서"), `${tagOf(w, "완료")}: "${t.slice(0, 120)}"`);
    await inspect(page, tagOf(w, "완료"), w, { focus: false });
    await page.getByRole("button", { name: "다시 보내기" }).click();
    check(await page.getByText("보내는 순서").isVisible(), `${tagOf(w, "다시 보내기")}: 순서가 다시 안 나옴`);
    await page.close();
  }
  for (const [name, share, want] of [
    ["잠김", SH.locked, "아직 공유할 수 없어요"],
    ["반영 필요", SH.needs_import, "PC에서 반영이 필요해요"],
  ]) {
    // 잠김·반영 필요: 안내만 (문구·이미지 없음), 잠김은 카운트다운
    const page = await openShare(context, 390, { share });
    const t = (await page.locator("main").innerText()).replace(/\s+/g, " ");
    const lockedOk = name !== "잠김" || /11월 정산까지 D-\d+ \d\d:\d\d:\d\d/.test(t);
    check(t.includes(want) && !t.includes("보낼 문구") && lockedOk, `${tagOf(390, name)}: "${t.slice(0, 120)}"`);
    // 서버가 내주지 않는 상태에서는 캡처를 요청하지도 않는다
    check(page.captures === 0, `${tagOf(390, name)}: 캡처를 ${page.captures}번 요청함`);
    await inspect(page, tagOf(390, name), 390, { focus: false });
    await page.close();
  }
  {
    // 장부 없는 모임: 빈 상태 + 대시보드로
    const page = await openShare(context, 390, { name: null, share: SH.locked });
    const shown = await page.getByText("아직 올린 장부가 없어요").waitFor({ timeout: 5000 }).then(() => true, () => false);
    await page.getByRole("button", { name: "관리자 대시보드" }).click();
    await page.waitForURL("**/admin", { timeout: 3000 }).catch(() => {});
    check(shown && new URL(page.url()).pathname === "/admin" && page.captures === 0, `${tagOf(390, "장부 없음")}: 안내 ${shown}, ${page.url()}, 캡처 요청 ${page.captures}번`);
    await page.close();
  }
  {
    // 401: S1 로
    const page = await open(context, "/", 390);
    await page.evaluate(() => window.localStorage.setItem("sageledger.lastPlace", "admin"));
    await page.route(`**/api/admin/groups/${gid}/share`, (r) => r.fulfill({ status: 401, json: { error: "x" } }));
    await page.goto(DEV.baseUrl + page0);
    const ok = await page.getByText("다시 로그인해 주세요").waitFor({ timeout: 3000 }).then(() => true, () => false);
    check(ok && new URL(page.url()).pathname === "/", `${tagOf(390, "401")}: S1 안내로 가지 않음 (${page.url()})`);
    await page.evaluate(() => window.localStorage.removeItem("sageledger.lastPlace"));
    await page.close();
  }
  // 화면 전체 상태 (25·26·24번): 불러오는 중·실패(+다시 시도)·403
  {
    const page = await context.newPage();
    let release = () => {};
    await page.route(`**/api/admin/groups/${gid}/share`, async (r) => {
      await new Promise((res) => (release = res));
      await r.fulfill({ status: 500, json: { error: "x" } });
    });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(DEV.baseUrl + page0);
    const loading = await page.getByText("공유 화면을 불러오고 있어요", { exact: true }).locator("visible=true").first().waitFor({ timeout: 3000 }).then(() => true, () => false);
    check(loading, `${tagOf(1440, "불러오는 중")}: 로더 문구가 안 보임`);
    await inspect(page, tagOf(1440, "불러오는 중"), 1440, { focus: false });
    release();
    const failed = await page.getByText("공유 화면을 불러오지 못했어요").first().waitFor({ timeout: 5000 }).then(() => true, () => false);
    check(failed, `${tagOf(1440, "실패")}: 실패 안내가 안 보임`);
    await page.unroute(`**/api/admin/groups/${gid}/share`);
    await page.route(`**/api/admin/groups/${gid}/share`, (r) => r.fulfill({ json: { name: "검수 모임", share: SH.locked, summary: null } }));
    await page.getByRole("button", { name: "다시 시도" }).click();
    const back = await page.getByText("아직 공유할 수 없어요").waitFor({ timeout: 5000 }).then(() => true, () => false);
    check(back, `${tagOf(1440, "다시 시도")}: 눌러도 공유 화면이 안 나옴`);
    await page.close();
  }
  {
    const page = await context.newPage();
    await page.route(`**/api/admin/groups/${gid}/share`, (r) => r.fulfill({ status: 403, json: { error: "forbidden" } }));
    await page.goto(DEV.baseUrl + page0);
    const shown = await page.getByText("관리자 화면은 볼 수 없어요").first().waitFor({ timeout: 5000 }).then(() => true, () => false);
    check(shown, `${tagOf(1440, "403")}: 안내가 안 보임`);
    await page.close();
  }
  {
    // 캡처 받는 중: 이미지 자리만 기다림, [문구 복사]는 바로, [이미지 저장]은 꺼짐 → 받기 실패 → [다시 불러오기] → 이미지 (25번)
    const page = await context.newPage();
    let mode = "hold";
    let release = () => {};
    await page.addInitScript(okClipboard);
    await page.route(`**/api/admin/groups/${gid}/share`, (r) => r.fulfill({ json: { name: "검수 모임", share: SH.ready, summary: SUMMARY } }));
    await page.route(`**/api/admin/groups/${gid}/share/capture`, async (r) => {
      if (mode === "hold") {
        await new Promise((res) => (release = res));
        return r.fulfill({ status: 500, json: { error: "x" } });
      }
      return r.fulfill({ status: 200, contentType: "image/png", body: png });
    });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(DEV.baseUrl + page0);
    const waiting = await page.getByText("이미지를 불러오고 있어요").waitFor({ timeout: 5000 }).then(() => true, () => false);
    const saveOff = await page.getByRole("button", { name: "이미지 저장" }).isDisabled();
    const copyOn = await page.getByRole("button", { name: "문구 복사" }).isEnabled();
    check(waiting && saveOff && copyOn, `${tagOf(1440, "캡처 받는 중")}: 기다림 ${waiting}, 저장 꺼짐 ${saveOff}, 복사 켜짐 ${copyOn}`);
    await inspect(page, tagOf(1440, "캡처 받는 중"), 1440, { focus: false });
    release();
    const failed = await page.getByText("이미지를 불러오지 못했어요").waitFor({ timeout: 5000 }).then(() => true, () => false);
    check(failed, `${tagOf(1440, "캡처 실패")}: 안내가 안 보임`);
    mode = "ok";
    await page.getByRole("button", { name: "다시 불러오기" }).click();
    const img = await page.locator('main img[alt="보낼 이미지"]').waitFor({ timeout: 5000 }).then(() => true, () => false);
    check(img, `${tagOf(1440, "다시 불러오기")}: 이미지가 안 나옴`);
    await page.close();
  }
  {
    // [보냈어요] 저장 중: 버튼만 기다림(aria-disabled·포커스 유지) → 5xx 토스트 + 버튼 돌아옴·행동 표시 유지 (27번)
    let release = () => {};
    const page = await openShare(context, 1440, {
      init: okClipboard,
      done: undefined,
    });
    await page.unroute(`**/api/admin/groups/${gid}/share/done`);
    await page.route(`**/api/admin/groups/${gid}/share/done`, async (r) => {
      await new Promise((res) => (release = res));
      await r.fulfill({ status: 500, json: { error: "x" } });
    });
    await page.getByRole("button", { name: "문구 복사" }).click();
    const btn = confirmBtn(page);
    await btn.focus();
    await page.keyboard.press("Enter");
    const busy = page.getByRole("button", { name: "완료로 표시하고 있어요" });
    const s = await busy.waitFor({ timeout: 2000 }).then(() => busy.evaluate((el) => ({ aria: el.getAttribute("aria-disabled"), focused: document.activeElement === el })), () => null);
    check(s?.aria === "true" && s.focused, `${tagOf(1440, "보냈어요 기다림")}: ${JSON.stringify(s)}`);
    release();
    const toast = await page.getByText("완료로 표시하지 못했어요. 다시 눌러 주세요.").waitFor({ timeout: 3000 }).then(() => true, () => false);
    check(toast && (await btn.isEnabled()), `${tagOf(1440, "보냈어요 실패")}: 토스트 ${toast}, 버튼 돌아옴·켜짐이어야 함`);
    await page.close();
  }
  {
    // 409: 상태를 다시 받아 그 화면으로 + 토스트
    const page = await openShare(context, 1440, { init: okClipboard, done: { status: 409, json: { error: "share not open" } } });
    await page.getByRole("button", { name: "문구 복사" }).click();
    await page.unroute(`**/api/admin/groups/${gid}/share`);
    await page.route(`**/api/admin/groups/${gid}/share`, (r) => r.fulfill({ json: { name: "검수 모임", share: SH.needs_import, summary: null } }));
    await confirmBtn(page).click();
    const changed = await page.getByText("PC에서 반영이 필요해요").waitFor({ timeout: 5000 }).then(() => true, () => false);
    check(changed && (await toastText(page)).includes("공유 상태가 바뀌었어요"), `${tagOf(1440, "보냈어요 409")}: 다시 받은 화면 ${changed}`);
    await page.close();
  }
  {
    // 403: 관리자 아님 화면
    const page = await openShare(context, 1440, { init: okClipboard, done: { status: 403, json: { error: "forbidden" } } });
    await page.getByRole("button", { name: "문구 복사" }).click();
    await confirmBtn(page).click();
    const shown = await page.getByText("관리자 화면은 볼 수 없어요").first().waitFor({ timeout: 5000 }).then(() => true, () => false);
    check(shown, `${tagOf(1440, "보냈어요 403")}: 안내가 안 보임`);
    await page.close();
  }
  {
    // 인터넷 끊김: 요청 없이 토스트
    const page = await openShare(context, 1440, { init: okClipboard });
    await page.getByRole("button", { name: "문구 복사" }).click();
    await page.evaluate(() => Object.defineProperty(window.navigator, "onLine", { get: () => false, configurable: true }));
    await confirmBtn(page).click();
    const toast = await page.getByText("인터넷에 연결되어 있지 않아요. 연결되면 다시 눌러 주세요.").waitFor({ timeout: 3000 }).then(() => true, () => false);
    check(toast && page.posts === 0, `${tagOf(1440, "보냈어요 끊김")}: 토스트 ${toast}, 요청 ${page.posts}번`);
    await page.close();
  }
  {
    // 폰 공유창 취소: 행동으로 치지 않고 토스트도 없음 / 그 밖의 실패: 오류 토스트 (28번)
    const touch = await browser.newContext(useWebkit ? devices["iPhone 13"] : devices["Pixel 7"]);
    touch._mobile = true;
    await touch.request.post(`${DEV.baseUrl}/api/login`, { data: { password: DEV.adminPassword }, headers: { Origin: DEV.baseUrl } });
    for (const [name, err, toastWant] of [
      ["취소", "AbortError", null],
      ["실패", "NotAllowedError", "공유창을 열지 못했어요. 다시 눌러 주세요."],
    ]) {
      const page = await openShare(touch, 390, {
        init: `(() => {
          Object.defineProperty(navigator, "clipboard", { value: { writeText: () => Promise.resolve() }, configurable: true });
          navigator.canShare = () => true;
          navigator.share = () => Promise.reject(new DOMException("x", "${err}"));
        })()`,
      });
      await page.getByRole("button", { name: "문구 복사하고 이미지 공유하기" }).click();
      await page.waitForTimeout(300);
      const t = await toastText(page);
      const off = await confirmBtn(page).isDisabled();
      check(off && (toastWant ? t.includes(toastWant) : t.trim() === ""), `[${engine} 폰] S8 공유창 ${name}: 보냈어요 꺼짐 ${off}, 토스트 "${t}"`);
      await page.close();
    }
    await touch.close();
  }
  {
    // 잠김 화면도 열리는 시각이 되면 한 번 다시 받는다 (S7 과 같은 규칙)
    const page = await context.newPage();
    let n = 0;
    let opens = null;
    await page.route(`**/api/admin/groups/${gid}/share`, (r) => {
      n++;
      opens ??= new Date(Date.now() + 2000).toISOString();
      return r.fulfill({ json: { name: "검수 모임", share: { ...SH.locked, opens_at: opens }, summary: null } });
    });
    await page.goto(DEV.baseUrl + page0);
    await page.getByText("아직 공유할 수 없어요").waitFor({ timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(1200);
    const before = n;
    await page.waitForTimeout(3000);
    check(n === before + 1, `${tagOf(1440, "잠김 다시 받기")}: 열리기 전 ${before}번, 열린 뒤 ${n}번`);
    await page.close();
  }
  {
    // 다시 받기가 실패해도 보이던 화면은 그대로 (처음 불러오기 실패만 실패 화면)
    const page = await context.newPage();
    let n = 0;
    let opens = null;
    await page.route(`**/api/admin/groups/${gid}/share`, (r) => {
      n++;
      opens ??= new Date(Date.now() + 2000).toISOString();
      return Date.now() < Date.parse(opens)
        ? r.fulfill({ json: { name: "검수 모임", share: { ...SH.locked, opens_at: opens }, summary: null } })
        : r.fulfill({ status: 500, json: { error: "x" } });
    });
    await page.goto(DEV.baseUrl + page0);
    await page.getByText("아직 공유할 수 없어요").waitFor({ timeout: 5000 }).catch(() => {});
    const first = n;
    await page.waitForTimeout(4500);
    const kept = await page.getByText("아직 공유할 수 없어요").isVisible();
    const failed = await page.getByText("공유 화면을 불러오지 못했어요").count();
    check(n >= first + 1 && kept && failed === 0, `${tagOf(1440, "다시 받기 실패")}: 처음 ${first}번, 뒤 ${n}번, 화면 유지 ${kept}, 실패 화면 ${failed}`);
    await page.close();
  }
}

// 15) S9 캡처 전용 화면
if (paths.includes("/capture")) {
  const avatar = `data:image/png;base64,${readFileSync("public/icon-192.png").toString("base64")}`;
  const fixtures = [
    ["말일 반영", "../design/mockup/src/fixtures/bundles/capture-1130.json"],
    ["긴 이름·큰 금액", "../design/mockup/src/fixtures/bundles/stress.json"],
    ["다음 달 반영", "../contracts/examples/bundle.example.json"],
    ["SCM", "../design/mockup/src/fixtures/bundles/scm.json"],
  ];
  const num = (n) => n.toLocaleString("ko-KR");
  for (const [name, file] of fixtures) {
    const bundle = JSON.parse(readFileSync(file, "utf8"));
    const s = bundle.summary;
    const avatars = Object.fromEntries(bundle.members.filter((m) => m.has_avatar).map((m) => [m.id, avatar]));
    const tag = `[${engine}] S9 ${name}`;
    const page = await context.newPage();
    page.errors = [];
    page.on("console", (m) => m.type() === "error" && page.errors.push(m.text().slice(0, 80)));
    page.on("pageerror", (e) => page.errors.push(String(e).slice(0, 80)));
    const api = [];
    page.on("request", (q) => new URL(q.url()).pathname.startsWith("/api/") && api.push(q.url()));
    await page.setViewportSize({ width: 1300, height: 1500 });
    await page.addInitScript((d) => (window.__SAGE_CAPTURE__ = d), { bundle, avatars });
    await page.goto(DEV.baseUrl + "/capture");
    const ready = await page.locator('main[data-capture-ready="true"]').waitFor({ timeout: 10000 }).then(() => true, () => false);
    check(ready, `${tag}: 준비 표시(data-capture-ready)가 안 생김`);
    if (!ready) {
      await page.close();
      continue;
    }
    const m = await page.evaluate(() => {
      const main = document.querySelector("main");
      const box = main.getBoundingClientRect();
      const outside = [...main.querySelectorAll("*")]
        .map((el) => ({ el, r: el.getBoundingClientRect() }))
        .filter(({ r }) => r.width > 0 && (r.right > box.right + 0.5 || r.left < box.left - 0.5))
        .map(({ el }) => `${el.tagName.toLowerCase()} "${el.textContent.trim().slice(0, 12)}"`);
      const clipped = [...main.querySelectorAll("[data-fit]")].filter((el) => el.scrollWidth > el.clientWidth).map((el) => el.textContent.trim());
      const bottom = Math.max(...[...main.querySelectorAll("*")].map((el) => el.getBoundingClientRect().bottom));
      return {
        w: box.width,
        // main 은 max-height 라 높이는 1440 을 못 넘는다. 넘친 내용(scrollHeight·자식 아래 끝)으로 본다
        h: Math.max(main.scrollHeight, bottom - box.top),
        month: main.dataset.captureMonth,
        outside,
        clipped,
        tiles: [...main.querySelectorAll("dd")].map((d) => d.textContent.replace(/원$/, "").trim()),
        unpaidLine: main.querySelector('[aria-label="미납 현황"]')?.textContent.trim() ?? "",
        unpaidCells: [...main.querySelectorAll("tbody td")].filter((td) => td.textContent.trim() === "미납").length,
        target: [...main.querySelectorAll("tr.sl-cap-target")].map((tr) => tr.querySelector("th")?.textContent.trim()),
        controls: main.querySelectorAll("a[href], button, input, select").length,
        imgs: [...main.querySelectorAll("img")].filter((i) => !i.complete || i.naturalWidth === 0).length,
      };
    });
    check(m.w === 1200 && m.h <= 1440, `${tag}: 크기 ${m.w}×${m.h} (폭 1200, 높이 1440 이하여야 함)`);
    check(m.outside.length === 0, `${tag}: 1200px 밖 요소 ${m.outside.slice(0, 3).join(", ")}`);
    check(m.clipped.length === 0, `${tag}: 잘린 숫자 ${m.clipped.slice(0, 3).join(", ")}`);
    check(m.month === s.month, `${tag}: 정산 달 표시 ${m.month}, 묶음 ${s.month}`);
    const want = [`+${num(s.income)}`, `−${num(s.expense)}`, num(s.balance)];
    check(JSON.stringify(m.tiles) === JSON.stringify(want), `${tag}: 요약 ${m.tiles.join(" / ")}, 묶음 ${want.join(" / ")}`);
    const line = s.unpaid.length ? `미납 ${s.unpaid.length}명 · ${s.unpaid.map((u) => `${u.name} ${u.months.length}개월`).join(", ")}` : "미납 없음 — 모두 냈어요";
    check(m.unpaidLine === line, `${tag}: 미납 줄 "${m.unpaidLine}", 묶음 "${line}"`);
    const year = s.month.slice(0, 4);
    const cells = s.unpaid.reduce((n, u) => n + u.months.filter((mo) => mo.startsWith(year)).length, 0);
    check(m.unpaidCells === cells, `${tag}: 미납 칸 ${m.unpaidCells}개, summary.unpaid 그해 달 ${cells}개`);
    check(m.target.length === 1 && m.target[0] === `${Number(s.month.slice(5))}월`, `${tag}: 정산 달 줄 ${m.target.join(",")}`);
    check(m.controls === 0, `${tag}: 버튼·링크 ${m.controls}개 (없어야 함)`);
    check(m.imgs === 0, `${tag}: 안 그려진 아바타 ${m.imgs}개`);
    check(api.length === 0, `${tag}: API 요청 ${api.length}번 (넣은 데이터만 써야 함)`);
    await inspect(page, tag, 1440, { focus: false });
    check(page.errors.length === 0, `${tag}: 콘솔 오류 ${page.errors.slice(0, 3).join(" | ")}`);
    await page.close();
  }
  for (const [name, payload] of [
    ["넣은 값 없음", undefined],
    ["규격 1", { bundle: { ...JSON.parse(readFileSync("../contracts/examples/bundle.example.json", "utf8")), schema_version: 1 }, avatars: {} }],
  ]) {
    const page = await context.newPage();
    if (payload) await page.addInitScript((d) => (window.__SAGE_CAPTURE__ = d), payload);
    await page.goto(DEV.baseUrl + "/capture");
    await page.waitForTimeout(800);
    const st = await page.evaluate(() => ({ ready: document.querySelector("main")?.dataset.captureReady, error: document.querySelector("main")?.dataset.captureError }));
    check(st.ready === "false" && st.error === "no-data", `[${engine}] S9 ${name}: ${JSON.stringify(st)} (준비 표시가 없어야 함)`);
    await page.close();
  }
}

await browser.close();

console.log(`검사 ${checks}개, 실패 ${failures.length}개 (${engine}${login ? `, 로그인 ${login}` : ""})`);
for (const f of failures) console.log(`  ✗ ${f}`);
process.exitCode = failures.length ? 1 : 0;
