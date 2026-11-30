/**
 * 디자인 시안 검수 — 누구나 같은 결과를 다시 볼 수 있게.
 *
 *   npm run build
 *   npx playwright install chromium webkit   (처음 한 번)
 *   npm run qa                      # Chromium
 *   npm run qa -- --webkit          # WebKit + iPhone 에뮬레이션 (아이폰이 없을 때 iOS 엔진으로 확인)
 *   npm run qa -- --all-dirs        # 확정안 + A·B 비교안까지
 *
 * 확인 항목 (실패하면 종료 코드 1):
 *   1) 7개 폭(320·360·390·430·768·1280·1440)과 폰 가로 화면에서 페이지 가로 넘침 없음 (320 = WCAG 리플로)
 *   2) 768 미만 폭에서 누르는 요소 44px 이상 (S3 표 칸 버튼은 빼요: 회원 머리 버튼과 같은 동작의 보조 영역, Tab 정지점 아님)
 *   3) PC 1440에서 입금 표 가로 스크롤 없음
 *   4) 색 대비: axe-core(WCAG AA) 위반 0 + 엄격 검사 — 큰 글자도 예외 없이 모든 글자 4.5:1 이상 (비활성 요소만 제외)
 *   5) S9 캡처: 준비 완료 표시, 높이 1440 이하, 1200px 밖 요소 없음
 *   6) 화면 값 = 묶음 값 (S3 미납 칸 수 = unpaid[].months, S9 미납 칸 수 = summary.unpaid[].months 개수 합, S2 잔액 = 마지막 cashbook 잔액,
 *      S4 한 달 줄 수 = 그달 cashbook 줄 수, 마지막 줄 잔액 = 묶음 잔액, S4 한 해 요약 = 그해 stats.monthly 합·마지막 달 잔액,
 *      S5 요약 = 올해 stats.monthly 합, 큰 지출 1위 = 올해 cashbook 지출 최댓값)
 *   8) S5 누르기: 마우스는 바로 그 달 입출금으로, 터치는 고르기만(링크가 그 달로 바뀜), 회원별 납부 → 회원별 보기에서 그 회원 표시,
 *      납부율 → 입금 표 그 달 행에 골드 선
 *   9) S7·S8: 모임 카드 수·잔액 = 묶음 값, 보낼 문구 = summary.text, [보냈어요]는 복사·저장·공유 전엔 비활성이고 누르면 완료 상태
 *  10) 아이콘: index.html 이 가리키는 파비콘·홈 화면 아이콘·manifest 가 실제로 열려요
 *  11) axe-core 전체 규칙(WCAG 2.2 A·AA + 모범 사례) 위반 0 — 디자인 목록 페이지는 견본이 겹치는 landmark-unique 만 빼요
 *  12) 키보드: Tab 으로 갈 수 있는 모든 요소에 포커스 표시가 보여요 (투명한 겹친 선택창은 보이는 겉 영역의 테두리로)
 *  13) 4단계 요청 상태: S3 누르면 내 이름(터치는 고르기만·말풍선 없음, 칸도 누름, [되돌리기] 토스트, 폰 미납 한 줄 = 지금까지 전체 unpaid),
 *      S3 구현 중 질문(35번): 머리·칸 읽기 이름, 토스트 한 번에 하나(엑셀 ↔ 되돌리기), 표 바로 뒤 DOM, 키보드·마우스 멈춤 → 벗어나면 4초,
 *      S3 말풍선(마우스 올림 = 지금 미납 여부, 클릭해도 그대로, Esc), 입금일 없는 칸 읽기 문구, 회원별 보기 빨간 칸 = 그해 unpaid·기호 시점 수 = 묶음 timing, 로고 로더 단계(0.3초·3초·10초 실패), 실패 화면 [다시 시도] 기다림(aria-disabled, 포커스 유지)·재실패, 엑셀 만드는 중 → 받음/실패 토스트, S8 복사 실패 시 [보냈어요] 그대로 비활성, 캡처 없음이면 공유 버튼 모두 비활성,
 *      다음 달 카운트다운(next_opens_at), 각 상태 화면의 문구, S4 날짜 없는 줄(전체 맨 아래 묶음·한 달 안내)·구분 없는 줄(−, 기타 합계에 포함), S5 지출 분류 → 그해/전체 보기,
 *      S5 차트 그림은 Tab 정지점 없음·화면 읽기 숨김, 펼친 표 영역은 포커스 받음(axe),
 *      S7·S8 화면 상태 문구, S8 이미지 받는 중·실패 → 다시 불러오기, [보냈어요] 기다림·실패·409·401·403·끊김, 폰 공유창 취소·실패
 *   7) iOS 위험 지점: 입력칸 글자 16px 이상(자동 확대 방지), 바텀 시트가 열리면 뒤 화면 고정
 */
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const { chromium, webkit, devices } = require('playwright')
const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8')
const readJson = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'))

const args = new Set(process.argv.slice(2))
const useWebkit = args.has('--webkit')
const dirs = args.has('--all-dirs') ? ['c', 'a', 'b'] : ['c']
const PORT = 4179
const BASE = `http://localhost:${PORT}/`

const SCREENS = [
  ['S3 표', 'screen=deposits&me=m01'],
  ['S3 회원별', 'screen=deposits&view=members&me=m01'],
  ['S2', 'screen=home&me=none'],
  ['S2 검수용', 'screen=home&me=none&fixture=stress'],
  ['S3 규격 예시', 'screen=deposits&me=none&fixture=example'],
  ['S1', 'screen=login'],
  ['S1 차단', 'screen=login&state=blocked'],
  ['S4', 'screen=ledger'],
  ['S4 전체', 'screen=ledger&month=all'],
  ['S4 분류·거래', 'screen=ledger&month=2026-07&cat=여행비&seq=71'],
  ['S4 검수용', 'screen=ledger&month=2025-12&fixture=stress'],
  ['S4 규격 예시', 'screen=ledger&month=all&fixture=example'],
  ['S4 한 해', 'screen=ledger&year=2025'],
  ['S4 한 해 검수용', 'screen=ledger&year=2025&fixture=stress'],
  ['S4 전체 검수용', 'screen=ledger&month=all&fixture=stress'],
  ['S5', 'screen=stats'],
  ['S5 작년', 'screen=stats&period=last'],
  ['S5 직접 지정', 'screen=stats&period=custom&from=2025-06&to=2025-09'],
  ['S5 검수용', 'screen=stats&period=all&fixture=stress'],
  ['S5 규격 예시', 'screen=stats&fixture=example'],
  ['S5 빈 기간', 'screen=stats&period=last&fixture=example'],
  ['S6', 'screen=rules'],
  ['S7', 'screen=admin'],
  ['S8 PC', 'screen=share&group=fit&device=pc'],
  ['S8 폰', 'screen=share&group=fit&device=phone'],
  ['S8 다시 보내기', 'screen=share&group=badminton&device=pc'],
  ['S8 반영 필요', 'screen=share&group=test'],
  ['관리자 모임 홈', 'screen=home&fixture=capture&admin=1&me=none'],
  ['불러오는 중 S2', 'screen=home&state=loading&hold=1'],
  ['불러오는 중 S3', 'screen=deposits&state=loading&hold=1'],
  ['불러오는 중 S4', 'screen=ledger&state=loading&hold=1'],
  ['불러오는 중 S5', 'screen=stats&state=loading&hold=1'],
  ['불러오는 중 S6', 'screen=rules&state=loading&hold=1'],
  ['불러오기 실패', 'screen=home&state=error'],
  ['인터넷 끊김', 'screen=ledger&state=offline'],
  ['다른 모임 403', 'screen=home&state=forbidden'],
  ['장부 없음', 'screen=home&state=nodata'],
  ['없는 주소 404', 'screen=nope'],
  ['S1 로그인 풀림', 'screen=login&state=expired'],
  ['S1 연결 오류', 'screen=login&state=neterror'],
  ['S8 캡처 없음', 'screen=share&group=fit&device=pc&capture=none'],
  ['S2 막 시작한 모임', 'screen=home&fixture=fresh'],
  ['S2 낼 회원 0명', 'screen=home&fixture=nodue'],
  ['S4 막 시작한 모임', 'screen=ledger&fixture=fresh'],
  ['S5 막 시작한 모임', 'screen=stats&fixture=fresh'],
  ['S8 폰 파일 공유 불가', 'screen=share&group=fit&device=phone&files=no'],
  ['S6 빈 회칙', 'screen=rules&state=empty'],
  ['S7 불러오는 중', 'screen=admin&state=loading&hold=1'],
  ['S7 불러오기 실패', 'screen=admin&state=error'],
  ['S7 모임 없음', 'screen=admin&state=empty'],
  ['S7 관리자 아님 403', 'screen=admin&state=forbidden'],
  ['S8 불러오는 중', 'screen=share&group=fit&device=phone&state=loading&hold=1'],
  ['S8 이미지 받기 실패', 'screen=share&group=fit&device=pc&capture=fail'],
]
/** 폰 가로 화면에서도 볼 화면 */
const LANDSCAPE_SCREENS = ['S3 표', 'S3 회원별', 'S2', 'S1', 'S4', 'S5', 'S6', 'S7', 'S8 폰']
const CATALOG = [
  ['기초', 'screen=foundations'],
  ['컴포넌트', 'screen=components'],
]
const WIDTHS = [320, 360, 390, 430, 768, 1280, 1440]
const LANDSCAPE = [
  [844, 390],
  [667, 375],
]

const failures = []
let checks = 0
const check = (ok, label) => {
  checks++
  if (!ok) failures.push(label)
}

function startServer() {
  return new Promise((resolve, reject) => {
    const vite = join(root, 'node_modules', '.bin', process.platform === 'win32' ? 'vite.cmd' : 'vite')
    const child = spawn(vite, ['preview', '--port', String(PORT), '--strictPort'], { cwd: root, shell: process.platform === 'win32' })
    const timer = setTimeout(() => reject(new Error('vite preview 가 뜨지 않았어요. 먼저 npm run build 를 했는지 확인해 주세요.')), 15000)
    child.stdout.on('data', (d) => {
      if (String(d).includes(String(PORT))) {
        clearTimeout(timer)
        resolve(child)
      }
    })
    child.on('error', reject)
  })
}

async function open(browser, q, viewport, extra = {}) {
  const page = await browser.newPage({ viewport, ...extra })
  await page.goto(`${BASE}?${q}`)
  await page.evaluate(() => document.fonts.ready)
  // 불러오는 중 화면은 로더가 0.3초 뒤 서서히 나타나요. 나타나는 중간에 재면 대비가 낮게 나와서 다 나타난 뒤에 봐요
  await page.waitForTimeout(q.includes('state=loading') ? 700 : 200)
  return page
}

const overflowX = (page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)

const smallTargets = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('a[href], button, [role="option"], input, select, summary')]
      .filter((el) => !el.closest('[data-catalog]'))
      // S3 표 칸 버튼은 예외: 회원 머리 버튼(44px 이상)과 같은 동작(내 이름)을 하는 보조 누름 영역이고 Tab 도 멈추지 않아요 (2026-11-30)
      .filter((el) => !(el.closest('[role="region"][aria-label$="개인 입금 내역"] tbody') && el.getAttribute('tabindex') === '-1'))
      .map((el) => ({ el, r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.width > 0 && r.height > 0 && (r.width < 44 || r.height < 44))
      .map(({ el, r }) => `${el.tagName.toLowerCase()} "${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 12)}" ${Math.round(r.width)}×${Math.round(r.height)}`),
  )

async function contrastViolations(page) {
  await page.addScriptTag({ content: axeSource })
  return page.evaluate(async () => {
    const res = await window.axe.run(document, { runOnly: { type: 'rule', values: ['color-contrast'] } })
    return res.violations.flatMap((v) => v.nodes.map((n) => `${n.target.join(' ')} — ${(n.any[0]?.message || '').slice(0, 90)}`))
  })
}

/** 전체 규칙. 목록 페이지는 같은 메뉴 견본이 여러 번 나와서 landmark-unique 만 빼요 */
async function a11yViolations(page, catalog) {
  await page.addScriptTag({ content: axeSource })
  return page.evaluate(async (catalog) => {
    const res = await window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] },
      rules: catalog ? { 'landmark-unique': { enabled: false } } : {},
    })
    return res.violations.map((v) => `${v.id}(${v.nodes.length}) ${v.nodes[0]?.target.join(' ').slice(0, 60)}`)
  }, catalog)
}

/** Tab 으로 끝까지 돌며 포커스 표시(outline 또는 box-shadow)가 없는 요소 */
async function focusGaps(page) {
  const bad = []
  for (let i = 0; i < 200; i++) {
    await page.keyboard.press('Tab')
    const r = await page.evaluate(() => {
      const el = document.activeElement
      if (!el || el === document.body) return null
      const again = el.hasAttribute('data-qa-seen')
      el.setAttribute('data-qa-seen', '')
      const ring = (e) => {
        const st = getComputedStyle(e)
        return (st.outlineStyle !== 'none' && parseFloat(st.outlineWidth) > 0) || (st.boxShadow && st.boxShadow !== 'none')
      }
      const shown = (e) => {
        for (let x = e; x; x = x.parentElement) if (parseFloat(getComputedStyle(x).opacity) === 0) return false
        return true
      }
      // 투명한 요소(겹친 기본 선택창)는 자기 테두리가 안 보여요. 그때는 보이는 바로 위 요소의 테두리를 봐요
      const vis = shown(el) ? ring(el) : !!el.parentElement && shown(el.parentElement) && ring(el.parentElement)
      return { again, vis, id: `${el.tagName.toLowerCase()} "${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 12)}"` }
    })
    if (!r || r.again) break
    if (!r.vis) bad.push(r.id)
  }
  return bad
}

/** 엄격 대비: 글자 크기와 상관없이 4.5:1. 글자가 직접 들어 있는 보이는 요소를 모두 봐요 (비활성 요소 제외). */
const strictContrast = (page) =>
  page.evaluate(() => {
    const rgba = (s) => {
      const m = s.match(/rgba?\(([^)]+)\)/)
      if (!m) return null
      const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number)
      return [r, g, b, a]
    }
    const lum = ([r, g, b]) => {
      const f = (c) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
    }
    const over = (top, base) => top.slice(0, 3).map((c, i) => c * top[3] + base[i] * (1 - top[3]))
    const bgOf = (el) => {
      const layers = []
      for (let e = el; e; e = e.parentElement) {
        const c = rgba(getComputedStyle(e).backgroundColor)
        if (c && c[3] > 0) {
          layers.push(c)
          if (c[3] >= 1) break
        }
      }
      return layers.reduceRight((acc, c) => over(c, acc), [255, 255, 255])
    }
    const hidden = (el) => {
      for (let e = el; e; e = e.parentElement) {
        const st = getComputedStyle(e)
        if (st.visibility === 'hidden' || st.display === 'none' || Number(st.opacity) === 0) return true
      }
      const r = el.getBoundingClientRect()
      return r.width === 0 || r.height === 0
    }
    const out = []
    for (const el of document.body.querySelectorAll('*')) {
      if (['SCRIPT', 'STYLE', 'OPTION'].includes(el.tagName)) continue
      const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
      if (!hasText || hidden(el)) continue
      if (el.closest(':disabled, [aria-disabled="true"]')) continue
      // 차트 글자(SVG)는 color 가 아니라 fill 로 칠해져요
      const fg = rgba(el instanceof SVGElement ? getComputedStyle(el).fill : getComputedStyle(el).color)
      if (!fg) continue
      const bg = bgOf(el)
      const f = over(fg, bg)
      const [hi, lo] = [lum(f), lum(bg)].sort((a, b) => b - a)
      const ratio = (hi + 0.05) / (lo + 0.05)
      if (ratio < 4.5) out.push(`"${el.textContent.trim().slice(0, 14)}" ${ratio.toFixed(2)}:1`)
    }
    return out
  })

async function run(engineName, browser, mobileDevice) {
  console.log(`\n■ ${engineName}`)
  for (const dir of dirs) {
    // 1·2·3: 폭별
    for (const w of WIDTHS) {
      for (const [name, q] of SCREENS) {
        const mobile = w < 768
        const page = await open(browser, `dir=${dir}&${q}`, { width: w, height: mobile ? 844 : 900 }, mobile && mobileDevice ? { isMobile: true, hasTouch: true, userAgent: mobileDevice.userAgent } : {})
        const ov = await overflowX(page)
        check(ov === 0, `[${engineName} ${dir} ${w}] ${name}: 페이지 가로 넘침 ${ov}px`)
        if (mobile) {
          const small = await smallTargets(page)
          check(small.length === 0, `[${engineName} ${dir} ${w}] ${name}: 44px 미만 ${small.join(', ')}`)
        }
        if (w === 1440 && name === 'S3 표') {
          const tableScroll = await page.evaluate(() => {
            const r = document.querySelector('[role="region"]')
            return r ? r.scrollWidth - r.clientWidth : 0
          })
          check(tableScroll === 0, `[${engineName} ${dir} 1440] 입금 표 가로 스크롤 ${tableScroll}px`)
        }
        await page.close()
      }
    }
    // 1: 폰 가로 화면
    for (const [w, h] of LANDSCAPE) {
      for (const [name, q] of SCREENS.filter(([n]) => LANDSCAPE_SCREENS.includes(n))) {
        const page = await open(browser, `dir=${dir}&${q}`, { width: w, height: h }, { isMobile: true, hasTouch: true })
        const ov = await overflowX(page)
        check(ov === 0, `[${engineName} ${dir} ${w}×${h}] ${name}: 가로 넘침 ${ov}px`)
        const tabsInView = await page.evaluate(() => {
          const t = document.querySelector('nav.fixed')
          return t ? t.getBoundingClientRect().bottom <= window.innerHeight + 1 : true
        })
        check(tabsInView, `[${engineName} ${dir} ${w}×${h}] ${name}: 하단 탭이 화면 밖`)
        await page.close()
      }
    }
    // 4: 색 대비
    for (const w of [390, 1440]) {
      for (const [name, q] of [...SCREENS, ...CATALOG]) {
        const page = await open(browser, `dir=${dir}&${q}`, { width: w, height: 900 })
        const v = await contrastViolations(page)
        check(v.length === 0, `[${engineName} ${dir} ${w}] ${name}: 대비 부족 ${v.length}곳 — ${v.slice(0, 3).join(' | ')}`)
        const sv = await strictContrast(page)
        check(sv.length === 0, `[${engineName} ${dir} ${w}] ${name}: 4.5:1 미만 글자 ${sv.length}곳 — ${sv.slice(0, 4).join(' | ')}`)
        const av = await a11yViolations(page, q.startsWith('screen=foundations') || q.startsWith('screen=components'))
        check(av.length === 0, `[${engineName} ${dir} ${w}] ${name}: 접근성 규칙 위반 — ${av.slice(0, 3).join(' | ')}`)
        if (dir === 'c' && !q.startsWith('screen=foundations') && !q.startsWith('screen=components')) {
          await page.reload()
          await page.evaluate(() => document.fonts.ready)
          const fg = await focusGaps(page)
          check(fg.length === 0, `[${engineName} ${dir} ${w}] ${name}: 포커스 표시 없음 ${fg.slice(0, 4).join(' | ')}`)
        }
        await page.close()
      }
    }
    // 5: S9
    for (const fixture of ['base', 'stress', 'example']) {
      const page = await browser.newPage({ viewport: { width: 1200, height: 1440 } })
      await page.goto(`${BASE}?dir=${dir}&screen=capture&fixture=${fixture}`)
      await page.waitForSelector('[data-capture-ready="true"]', { timeout: 10000 })
      const r = await page.evaluate(() => {
        const el = document.querySelector('[data-capture-ready]')
        const outside = [...el.querySelectorAll('*')].filter((e) => {
          const b = e.getBoundingClientRect()
          return b.right > 1200.5 || b.left < -0.5
        }).length
        const clipped = [...el.querySelectorAll('[data-fit]')].filter((e) => e.scrollWidth > e.clientWidth).length
        return { h: el.getBoundingClientRect().height, outside, clipped }
      })
      check(r.h <= 1440, `[${engineName} ${dir}] S9 ${fixture}: 높이 ${Math.round(r.h)}px > 1440`)
      check(r.outside === 0 && r.clipped === 0, `[${engineName} ${dir}] S9 ${fixture}: 1200px 밖 ${r.outside}개, 잘린 숫자 ${r.clipped}개`)
      check((await contrastViolations(page)).length === 0, `[${engineName} ${dir}] S9 ${fixture}: 대비 부족`)
      const sv = await strictContrast(page)
      check(sv.length === 0, `[${engineName} ${dir}] S9 ${fixture}: 4.5:1 미만 글자 ${sv.slice(0, 4).join(' | ')}`)
      await page.close()
    }
  }

  // 6: 화면 값 = 묶음 값
  const bundles = { base: readJson('src/fixtures/bundles/base.json'), stress: readJson('src/fixtures/bundles/stress.json'), example: readJson('src/fixtures/contract/bundle.example.json'), capture: readJson('src/fixtures/bundles/capture-1130.json') }
  for (const fx of ['base', 'stress', 'example']) {
    const b = bundles[fx]
    const years = [...new Set([b.dues.months.first.slice(0, 4), b.dues.months.last.slice(0, 4)])]
    for (const y of years) {
      const page = await open(browser, `screen=deposits&me=none&fixture=${fx}&year=${y}`, { width: 1440, height: 900 })
      const cells = await page.locator('td.bg-warn-tint').count()
      const expected = b.unpaid.reduce((s, u) => s + u.months.filter((m) => m.startsWith(y)).length, 0)
      check(cells === expected, `[${engineName}] S3 ${fx} ${y}: 미납 칸 ${cells} ≠ 묶음 ${expected}`)
      await page.close()
    }
    const s9 = fx === 'base' ? bundles.capture : b
    const page = await browser.newPage({ viewport: { width: 1200, height: 1440 } })
    await page.goto(`${BASE}?screen=capture&fixture=${fx}`)
    await page.waitForSelector('[data-capture-ready="true"]')
    const cells = await page.locator('td.bg-warn-tint').count()
    const expected = s9.summary.unpaid.reduce((s, u) => s + u.months.length, 0)
    check(cells === expected, `[${engineName}] S9 ${fx}: 미납 칸 ${cells} ≠ summary ${expected}`)
    await page.close()
    // S4: 묶음의 마지막 달을 PC 표·폰 목록 둘 다로
    const lastMonth = b.stats.monthly.at(-1).month
    const monthRows = b.cashbook.filter((r) => r.date?.startsWith(lastMonth))
    for (const [w, sel] of [[1440, 'tbody tr[data-seq]'], [390, 'main li[data-seq]']]) {
      const lp = await open(browser, `screen=ledger&fixture=${fx}`, { width: w, height: 900 })
      const n = await lp.locator(sel).count()
      check(n === monthRows.length, `[${engineName}] S4 ${fx} ${w}: ${lastMonth} 줄 ${n} ≠ 묶음 ${monthRows.length}`)
      if (monthRows.length) {
        const lastBal = monthRows.at(-1).balance.toLocaleString('ko-KR')
        check((await lp.locator(sel).last().innerText()).includes(lastBal), `[${engineName}] S4 ${fx} ${w}: 마지막 줄 잔액 ${lastBal} 없음`)
      }
      await lp.close()
    }
    // S5: 올해 요약과 큰 지출 1위
    const year = (fx === 'base' ? '2026-11-26' : fx === 'example' ? '2026-11-26' : '2026-11-30').slice(0, 4)
    const yr = b.stats.monthly.filter((m) => m.month.startsWith(year))
    if (yr.length) {
      const sp = await open(browser, `screen=stats&fixture=${fx}`, { width: 1440, height: 900 })
      const tiles = await sp.locator('main dl').first().innerText()
      const inc = yr.reduce((s, m) => s + m.income, 0).toLocaleString('ko-KR')
      const exp = yr.reduce((s, m) => s + m.expense, 0).toLocaleString('ko-KR')
      check(tiles.includes(inc) && tiles.includes(exp), `[${engineName}] S5 ${fx}: 요약 ${inc}/${exp} 이 화면에 없음`)
      const exps = b.cashbook.filter((r) => r.kind !== '수입' && r.amount !== null && r.date?.startsWith(year)).map((r) => r.amount)
      if (exps.length) {
        const top = Math.max(...exps).toLocaleString('ko-KR')
        const first = await sp.locator('figure', { hasText: '큰 지출' }).locator('ol li').first().innerText()
        check(first.includes(top), `[${engineName}] S5 ${fx}: 큰 지출 1위 ${top} 아님`)
      }
      await sp.close()
    }
    const home = await open(browser, `screen=home&me=none&fixture=${fx}`, { width: 1440, height: 900 })
    const bal = b.cashbook.at(-1).balance.toLocaleString('ko-KR')
    check((await home.locator('main').innerText()).includes(bal), `[${engineName}] S2 ${fx}: 잔액 ${bal} 이 화면에 없음`)
    await home.close()
  }

  // 8: S5 누르기
  {
    const mp = await open(browser, 'screen=stats', { width: 1440, height: 900 })
    const svg = mp.locator('figure', { hasText: '잔액 추이' }).locator('svg.recharts-surface').first()
    const bx = await svg.boundingBox()
    await mp.mouse.click(bx.x + bx.width * 0.6, bx.y + bx.height / 2)
    await mp.waitForTimeout(200)
    const q = new URL(mp.url()).searchParams
    check(q.get('screen') === 'ledger' && /^\d{4}-\d{2}$/.test(q.get('month') ?? ''), `[${engineName}] S5 마우스 클릭이 입출금 달로 가지 않음 (${mp.url()})`)
    await mp.close()
    const tctx = await browser.newContext({ ...(mobileDevice ?? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }) })
    const tp = await tctx.newPage()
    await tp.goto(`${BASE}?screen=stats`)
    await tp.evaluate(() => document.fonts.ready)
    const fig = tp.locator('figure', { hasText: '잔액 추이' })
    const s2 = fig.locator('svg.recharts-surface').first()
    await s2.scrollIntoViewIfNeeded()
    const before = await fig.locator('a').first().innerText()
    const tb = await s2.boundingBox()
    await tp.touchscreen.tap(tb.x + tb.width * 0.3, tb.y + tb.height / 2)
    await tp.waitForTimeout(250)
    const after = await fig.locator('a').first().innerText()
    check(new URL(tp.url()).searchParams.get('screen') === 'stats' && before !== after, `[${engineName}] S5 터치: 이동하지 않고 링크만 바뀌어야 함 (${before} → ${after})`)
    await tp.locator('figure', { hasText: '회원별 납부' }).locator('a', { hasText: '회원3' }).click()
    await tp.waitForTimeout(300)
    check((await tp.locator('[data-member][aria-current]').getAttribute('data-member').catch(() => null)) === 'm03', `[${engineName}] S5 회원별 납부 → 입금 회원별 보기에서 회원3 표시 안 됨`)
    await tctx.close()
  }

  // 8: 납부율 → 입금 표 그 달
  {
    const dp = await open(browser, 'screen=deposits&year=2026&view=table&month=2026-06&me=none', { width: 1440, height: 900 })
    const sh = await dp.evaluate(() => getComputedStyle(document.querySelector('th[data-month="2026-06"]')).boxShadow)
    const cur = await dp.locator('th[data-month="2026-06"][aria-current]').count()
    check(cur === 1 && sh.includes('inset'), `[${engineName}] S3 month=2026-06: 그 달 행 골드 선 없음 (${sh})`)
    await dp.close()
  }

  // 9: S7·S8
  {
    const ap = await open(browser, 'screen=admin', { width: 1440, height: 900 })
    const cards = await ap.locator('main ul > li').count()
    const fitCard = await ap.locator('main ul > li', { hasText: 'F. I. T' }).first().innerText()
    const bal = bundles.capture.cashbook.at(-1).balance.toLocaleString('ko-KR')
    check(cards === 5 && fitCard.includes(bal), `[${engineName}] S7: 카드 ${cards}개, F. I. T 잔액 ${bal} ${fitCard.includes(bal) ? '있음' : '없음'}`)
    await ap.close()
    const sp = await open(browser, 'screen=share&group=fit&device=pc', { width: 1440, height: 900 })
    const txt = await sp.locator('main p.whitespace-pre-wrap').innerText()
    check(txt.trim() === bundles.capture.summary.text.trim(), `[${engineName}] S8: 보낼 문구가 summary.text 와 다름`)
    const confirm = sp.getByRole('button', { name: '보냈어요' })
    const disabledBefore = await confirm.isDisabled()
    // 클립보드 권한과 상관없게 [이미지 저장]으로 (복사 실패 흐름은 13번에서 따로 봐요)
    await sp.getByRole('button', { name: '이미지 저장' }).click()
    const enabledAfter = await confirm.waitFor({ state: 'visible' }).then(() => sp.waitForFunction(() => ![...document.querySelectorAll('button')].find((b) => b.textContent?.includes('보냈어요'))?.disabled, null, { timeout: 2000 })).then(() => true, () => false)
    await confirm.click()
    // 저장 요청을 기다리는 동안(시안 1.2초) 버튼만 바뀌어요
    await sp.waitForTimeout(1500)
    const doneShown = await sp.getByText('전송 완료').count()
    check(disabledBefore && enabledAfter && doneShown > 0, `[${engineName}] S8 흐름: 처음 비활성 ${disabledBefore}, 저장 후 활성 ${enabledAfter}, 완료 표시 ${doneShown}`)
    await sp.close()
  }

  // 10: 아이콘
  {
    const ip = await open(browser, '', { width: 800, height: 600 })
    const links = await ip.evaluate(() => [...document.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"], link[rel="manifest"]')].map((l) => l.href))
    const res = await ip.evaluate(async (hrefs) => {
      const out = []
      for (const h of hrefs) out.push([h, (await fetch(h)).status])
      const m = await (await fetch('/site.webmanifest')).json()
      for (const i of m.icons) out.push([i.src, (await fetch(i.src)).status])
      return out
    }, links)
    const bad = res.filter(([, st]) => st !== 200)
    check(links.length === 4 && bad.length === 0, `[${engineName}] 아이콘: 링크 ${links.length}개, 안 열림 ${bad.map(([h]) => h).join(', ')}`)
    await ip.close()
  }

  // 13: 4단계 요청 상태
  {
    for (const [q, want] of [['screen=home&me=none', '엑셀 파일을 받았어요'], ['screen=home&me=none&excel=fail', '엑셀을 만들지 못했어요']]) {
      const ep = await open(browser, q, { width: 1440, height: 900 })
      const btn = ep.locator('header button', { hasText: '엑셀' })
      const w0 = (await btn.boundingBox()).width
      await btn.focus()
      await ep.keyboard.press('Enter')
      const making =
        (await btn.innerText()).includes('만드는 중') &&
        (await btn.getAttribute('aria-disabled')) === 'true' &&
        (await btn.evaluate((b) => b === document.activeElement))
      const w1 = (await btn.boundingBox()).width
      const toast = await ep.getByRole('status').filter({ hasText: want }).waitFor({ timeout: 4000 }).then(() => true, () => false)
      check(making && Math.abs(w1 - w0) < 1 && toast, `[${engineName}] 엑셀 ${q}: 만드는 중 ${making}, 폭 ${w0}→${w1}, 토스트 "${want}" ${toast}`)
      await ep.close()
    }
    const cp = await open(browser, 'screen=share&group=fit&device=pc&clipboard=fail', { width: 1440, height: 900 })
    await cp.getByRole('button', { name: '문구 복사' }).click()
    const failToast = await cp.getByText('복사하지 못했어요').waitFor({ timeout: 2000 }).then(() => true, () => false)
    const selected = await cp.evaluate(() => (window.getSelection()?.toString() ?? '').includes('장부 정리'))
    const stillOff = await cp.getByRole('button', { name: '보냈어요' }).isDisabled()
    check(failToast && selected && stillOff, `[${engineName}] S8 복사 실패: 안내 ${failToast}, 문구 선택 ${selected}, [보냈어요] 비활성 ${stillOff}`)
    await cp.close()
    const np = await open(browser, 'screen=share&group=fit&device=pc&capture=none', { width: 1440, height: 900 })
    const offs = await np.evaluate(() => ['이미지 저장', '문구 복사', '보냈어요'].map((t) => [...document.querySelectorAll('button')].find((b) => b.textContent?.includes(t))?.disabled))
    check(offs.every(Boolean) && (await np.getByText('아직 캡처 이미지가 없어요').count()) === 1, `[${engineName}] S8 캡처 없음: 버튼 비활성 ${offs}`)
    await np.close()
    // 로고 로더: 0.3초 뒤 나타나고, 3초 넘으면 문구가 바뀌고, 10초면 실패 화면
    const lp = await open(browser, 'screen=home&state=loading', { width: 390, height: 844 })
    await lp.waitForTimeout(400)
    const shown = await lp.getByRole('status').filter({ hasText: '장부를 불러오고 있어요' }).isVisible()
    await lp.waitForTimeout(3000)
    const slow = await lp.getByText('조금 더 걸리고 있어요').isVisible()
    await lp.waitForTimeout(7000)
    const failed = new URL(lp.url()).searchParams.get('state') === 'error' && (await lp.getByRole('button', { name: '다시 시도' }).count()) === 1
    check(shown && slow && failed, `[${engineName}] 로더 단계: 보임 ${shown}, 3초 ${slow}, 10초 실패 ${failed}`)
    await lp.close()
    // 실패 화면 [다시 시도]: 버튼만 바뀌고(폭 그대로) → 성공이면 화면, 실패면 토스트 + 버튼 돌아옴
    for (const [q, ok] of [['screen=home&state=error', true], ['screen=home&state=error&retry=fail', false]]) {
      const rp = await open(browser, q, { width: 390, height: 844 })
      const btn = rp.getByRole('button', { name: /다시/ })
      const w0 = (await btn.boundingBox()).width
      await btn.focus()
      await rp.keyboard.press('Enter')
      // 기다리는 동안: 누를 수 없음 표시(aria-disabled)만, 포커스는 그대로
      const busy =
        (await btn.innerText()).includes('다시 불러오고 있어요') &&
        (await btn.getAttribute('aria-disabled')) === 'true' &&
        (await btn.evaluate((b) => b === document.activeElement))
      const w1 = (await btn.boundingBox()).width
      await rp.waitForTimeout(1800)
      const after = ok
        ? new URL(rp.url()).searchParams.get('state') === null
        : (await rp.getByText('아직 불러오지 못했어요').count()) === 1 && (await rp.getByRole('button', { name: '다시 시도' }).isEnabled())
      check(busy && Math.abs(w1 - w0) < 1 && after, `[${engineName}] 다시 시도 ${q}: 기다림 ${busy}, 폭 ${w0}→${w1}, 결과 ${after}`)
      await rp.close()
    }
    // S3 누르면 내 이름 (캔버스 32·34번): 터치는 고르기만(말풍선 없음) → 토스트 [되돌리기], 칸을 눌러도 그 사람, 폰은 선택기 밑 미납 한 줄
    // 내 이름인지는 버튼 읽기 이름 끝 ", 내 이름"으로 봐요 (35번 ③: 켜고 끄는 버튼이 아니에요)
    {
      const isMe = async (loc) => ((await loc.getAttribute('aria-label')) ?? '').endsWith(', 내 이름')
      const tctx = await browser.newContext({ ...(mobileDevice ?? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }) })
      const tp = await tctx.newPage()
      await tp.goto(`${BASE}?screen=deposits&me=none`)
      await tp.evaluate(() => document.fonts.ready)
      const head = tp.locator('thead button').first()
      await head.tap()
      await tp.waitForTimeout(300)
      const tips = await tp.getByRole('tooltip').count()
      const pressed = await isMe(head)
      const toast = await tp.getByRole('status').filter({ hasText: '내 이름을 회원1로 바꿨어요' }).count()
      const line = (await tp.locator('main p').filter({ hasText: '회원1 · ' }).first().innerText().catch(() => '')).trim()
      check(tips === 0 && pressed && toast === 1 && line === '회원1 · 미납 없음', `[${engineName}] S3 터치 머리: 말풍선 ${tips}, 내 이름 ${pressed}, 토스트 ${toast}, 미납 줄 "${line}"`)
      await tp.getByRole('button', { name: '되돌리기' }).tap()
      await tp.waitForTimeout(200)
      const undone = !(await isMe(head))
      // 칸(Tab 이 멈추지 않는 버튼)을 눌러도 그 사람이 내 이름. 미납 한 줄은 지금까지 전체 미납
      await tp.locator('tbody button[aria-label^="회원3 9월"]').tap()
      await tp.waitForTimeout(200)
      const head3 = await isMe(tp.locator('thead button').nth(2))
      const line3 = (await tp.locator('main p').filter({ hasText: '회원3 · ' }).first().innerText().catch(() => '')).trim()
      check(undone && head3 && line3 === '회원3 · 미납 2개월 · 9월, 10월', `[${engineName}] S3 되돌리기 ${undone}, 칸 누름 → 회원3 ${head3}, 미납 줄 "${line3}"`)
      // 표 칸 읽기 (35번 ④): 남의 칸 끝에만 "누르면 내 이름으로"
      const mySay = await tp.locator('tbody button[aria-label^="회원3 9월"]').getAttribute('aria-label')
      const otherSay = await tp.locator('tbody button[aria-label^="회원4 9월"]').getAttribute('aria-label')
      check(!mySay.includes('누르면') && otherSay.endsWith(', 누르면 내 이름으로'), `[${engineName}] S3 칸 읽기: 내 칸 "${mySay}", 남의 칸 "${otherSay}"`)
      await tctx.close()
      // 마우스: 올리면 말풍선(지금 미납 여부), 누르면 내 이름 (말풍선은 그대로), Esc 로 닫힘
      const mp = await open(browser, 'screen=deposits&me=none', { width: 1440, height: 900 })
      await mp.locator('thead button').nth(2).hover()
      await mp.waitForTimeout(150)
      const tip = (await mp.getByRole('tooltip').allInnerTexts()).join('|')
      await mp.locator('thead button').nth(2).click()
      await mp.waitForTimeout(150)
      const afterClick = await mp.getByRole('tooltip').count()
      const mePressed = await isMe(mp.locator('thead button').nth(2))
      const headSay = await mp.locator('thead button').nth(3).getAttribute('aria-label')
      await mp.keyboard.press('Escape')
      await mp.waitForTimeout(150)
      const afterEsc = await mp.getByRole('tooltip').count()
      const noLine = await mp.locator('main p').filter({ hasText: '회원3 · ' }).count()
      check(
        tip === '회원3 · 미납 2개월\n9월, 10월' && afterClick === 1 && mePressed && headSay === '회원4, 월 2만원, 내 이름으로 정하기' && afterEsc === 0 && noLine === 0,
        `[${engineName}] S3 마우스: 말풍선 "${tip}", 클릭 뒤 ${afterClick}·내 이름 ${mePressed}, 남의 머리 "${headSay}", Esc 뒤 ${afterEsc}, PC 미납 줄 ${noLine}`,
      )
      // 35번 ①: 토스트는 한 번에 하나 (엑셀 토스트가 [되돌리기]를 대신하고, 다시 바꾸면 그 반대)
      const undoToast = mp.getByRole('status').filter({ hasText: '바꿨어요' })
      const excelToast = mp.getByRole('status').filter({ hasText: '엑셀 파일을 받았어요' })
      await mp.getByRole('button', { name: /엑셀/ }).first().click()
      await excelToast.waitFor({ timeout: 3000 }).catch(() => {})
      const undoAfterExcel = await undoToast.count()
      // 35번 ②: 키보드(Enter)로 바꾸면 포커스가 머리 줄에 있는 동안, 마우스·포커스가 토스트에 있는 동안 시간이 멈추고, 벗어나면 4초
      await mp.locator('thead button').nth(4).focus()
      await mp.keyboard.press('Enter')
      await mp.waitForTimeout(150)
      const excelAfterUndo = await excelToast.count()
      // 토스트는 DOM 에서 표 바로 뒤 (범례보다 앞)
      const afterTable = await mp.evaluate(() => {
        const table = document.querySelector('[role="region"][aria-label$="개인 입금 내역"]')
        const toast = [...document.querySelectorAll('[role="status"]')].find((x) => x.textContent.includes('바꿨어요'))
        const legend = document.querySelector('main [aria-label="범례"]')
        const follows = (a, b) => (a.compareDocumentPosition(b) & a.DOCUMENT_POSITION_FOLLOWING) > 0
        return !!table && !!toast && !!legend && follows(table, toast) && follows(toast, legend)
      })
      await mp.waitForTimeout(4500)
      const kbdHeld = await undoToast.count()
      // 토스트로 갔다가 머리 줄로 돌아와도(Shift+Tab) 계속 멈춤: 머리 줄·토스트를 모두 떠나야 세요
      await mp.getByRole('button', { name: '되돌리기' }).focus()
      await mp.locator('thead button').first().focus()
      await mp.waitForTimeout(4500)
      const backHeld = await undoToast.count()
      await undoToast.hover()
      await mp.locator('button[aria-haspopup]').first().focus()
      await mp.waitForTimeout(4500)
      const hoverHeld = await undoToast.count()
      await mp.mouse.move(0, 0)
      await mp.waitForTimeout(4400)
      const gone = await undoToast.count()
      check(
        undoAfterExcel === 0 && excelAfterUndo === 0 && afterTable && kbdHeld === 1 && backHeld === 1 && hoverHeld === 1 && gone === 0,
        `[${engineName}] S3 토스트: 엑셀 뒤 되돌리기 ${undoAfterExcel}, 되돌리기 뒤 엑셀 ${excelAfterUndo}, 표 바로 뒤 ${afterTable}, 키보드 멈춤 ${kbdHeld}, 머리 줄로 돌아옴 ${backHeld}, 마우스 멈춤 ${hoverHeld}, 벗어나고 4초 뒤 ${gone}`,
      )
      await mp.close()
    }
    // 입금일 없는 기록 읽기 문구(표 칸), 회원별 보기: 빨간 칸 = 그해 unpaid, 기호 시점 = 묶음 timing
    {
      const sp2 = await open(browser, 'screen=deposits&year=2025&me=none&fixture=stress', { width: 390, height: 844 })
      const label = await sp2.locator('[aria-label^="회원6 3월"]').first().getAttribute('aria-label')
      check(label === '회원6 3월 125,000원 입금, 누르면 내 이름으로',`[${engineName}] 입금일 없는 칸 읽기 문구: "${label}"`)
      await sp2.close()
      for (const fx of ['base', 'stress', 'example']) {
        const b = bundles[fx]
        const feeAt = (m, mo) => m.dues.filter((d) => d.from <= mo).at(-1)?.amount ?? null
        for (const y of [...new Set([b.dues.months.first.slice(0, 4), b.dues.months.last.slice(0, 4)])]) {
          const mp2 = await open(browser, `screen=deposits&view=members&year=${y}&me=none&fixture=${fx}`, { width: 390, height: 844 })
          const cells = await mp2.locator('main ol li[aria-label$=", 미납"]').count()
          const unpaid = b.unpaid.reduce((s, u) => s + u.months.filter((m) => m.startsWith(y)).length, 0)
          const want = { 정상: 0, 선납: 0, 지연: 0, '납부 시점 모름': 0 }
          for (const m of b.members)
            for (const [mo, d] of Object.entries(b.dues.deposits[m.id] ?? {}))
              if (mo.startsWith(y) && (d.amount === null || feeAt(m, mo) === null || d.amount === feeAt(m, mo)))
                want[{ on_time: '정상', early: '선납', late: '지연' }[d.timing] ?? '납부 시점 모름']++
          const got = {}
          for (const k of Object.keys(want)) got[k] = await mp2.locator(`main ol li[aria-label$=", ${k}"]`).count()
          check(cells === unpaid && JSON.stringify(got) === JSON.stringify(want), `[${engineName}] 회원별 보기 ${fx} ${y}: 미납 칸 ${cells}/${unpaid}, 시점 ${JSON.stringify(got)} ≠ ${JSON.stringify(want)}`)
          await mp2.close()
        }
      }
    }
    // S4 한 해 보기·날짜 없는 줄·구분 없는 줄, S5 지출 분류 → 그해 보기
    {
      const yr = bundles.base.stats.monthly.filter((m) => m.month.startsWith('2025'))
      const yRows = bundles.base.cashbook.filter((r) => r.date?.startsWith('2025'))
      const won = (n) => n.toLocaleString('ko-KR')
      const yp = await open(browser, 'screen=ledger&year=2025', { width: 1440, height: 900 })
      const sum = await yp.locator('main').innerText()
      const inc = won(yr.reduce((s, m) => s + m.income, 0))
      const exp = won(yr.reduce((s, m) => s + m.expense, 0))
      const end = won(yr.at(-1).balance_end)
      check(sum.includes(inc) && sum.includes(exp) && sum.includes(end), `[${engineName}] S4 한 해 2025: 요약 ${inc}/${exp}/${end} 이 화면에 없음`)
      const n = await yp.locator('tbody tr[data-seq]').count()
      check(n === yRows.length, `[${engineName}] S4 한 해 2025: 줄 ${n} ≠ 묶음 ${yRows.length}`)
      const first = (await yp.locator('tbody th[scope="colgroup"]').first().innerText()).split(' · ')[0]
      check(first === '2025년 12월', `[${engineName}] S4 한 해: 맨 위 묶음 "${first}" (최신 달이 위여야 함)`)
      await yp.close()
      const ap4 = await open(browser, 'screen=ledger&month=all&fixture=stress', { width: 390, height: 844 })
      const last = await ap4.locator('main section').last().innerText()
      check(/^날짜 없음 · 1건/.test(last.trim()) && last.includes('모임 다과'), `[${engineName}] S4 전체 stress: 맨 아래가 날짜 없음 묶음이 아님`)
      await ap4.close()
      const mp4 = await open(browser, 'screen=ledger&month=2025-10&fixture=stress', { width: 390, height: 844 })
      check((await mp4.getByText('날짜가 없는 거래 1건은 전체 기간에서 볼 수 있어요').count()) === 1, `[${engineName}] S4 한 달 stress: 날짜 없는 거래 안내 없음`)
      const row = await mp4.locator('main li[data-seq="38"]').innerText()
      check(/−\s*300,000/.test(row), `[${engineName}] S4 구분 없는 줄: 지출(−)로 안 보임 (${row.replace(/\s+/g, ' ')})`)
      await mp4.close()
      // 분류 합계에도 넣어요 (PC 의 기타 합계와 같게)
      const cp4 = await open(browser, 'screen=ledger&month=2025-10&cat=기타&fixture=stress', { width: 390, height: 844 })
      const catText = await cp4.locator('main').innerText()
      check(/−\s*300,000원/.test(catText), `[${engineName}] S4 기타 합계에 구분 없는 줄이 안 들어감`)
      await cp4.close()
      // 차트 그림은 Tab 정지점이 없고 화면 읽기에서 숨김, 펼친 "표로 보기"는 포커스를 받는 이름 있는 영역 (axe 전체 규칙)
      const cp = await open(browser, 'screen=stats', { width: 1440, height: 900 })
      const tabStops = await cp.locator('figure [tabindex]:not([tabindex="-1"]):not([role="region"])').count()
      const exposed = await cp.locator('figure svg.recharts-surface').evaluateAll((svgs) => svgs.filter((x) => !x.closest('[aria-hidden="true"]')).length)
      for (const d of await cp.locator('figure details').all()) await d.locator('summary').click()
      const regions = await cp.locator('figure details [role="region"][tabindex="0"][aria-label$=" 표"]').count()
      const opened = await cp.locator('figure details').count()
      const av = await a11yViolations(cp, false)
      check(tabStops === 0 && exposed === 0 && regions === opened && av.length === 0, `[${engineName}] S5 차트 접근성: Tab 정지점 ${tabStops}, 드러난 차트 ${exposed}, 표 영역 ${regions}/${opened}, axe ${av.join(' | ')}`)
      await cp.close()
      for (const [q, want] of [['screen=stats', 'year=2026'], ['screen=stats&period=last', 'year=2025'], ['screen=stats&period=all', 'month=all']]) {
        const sp = await open(browser, q, { width: 1440, height: 900 })
        const href = await sp.locator('figure', { hasText: '지출 분류' }).locator('a[href*="screen=ledger"]').first().getAttribute('href')
        check(href?.includes(want) && href.includes('cat='), `[${engineName}] ${q}: 지출 분류 링크 ${href} 에 ${want} 없음`)
        await sp.close()
      }
    }
    // S8 캡처 받기·[보냈어요] 저장·폰 공유창 (4단계 요청 25~28)
    {
      const btn = (pg, name) => pg.getByRole('button', { name })
      const sp = await open(browser, 'screen=share&group=fit&device=phone&capture=slow', { width: 390, height: 844 })
      const waiting = (await sp.getByRole('status').filter({ hasText: '이미지를 불러오고 있어요' }).count()) === 1 && (await btn(sp, /문구 복사하고/).isDisabled())
      await sp.waitForTimeout(2300)
      const arrived = (await sp.locator('iframe').count()) === 1 && (await btn(sp, /문구 복사하고/).isEnabled())
      check(waiting && arrived, `[${engineName}] S8 이미지 받는 중: 기다림 ${waiting}, 도착 ${arrived}`)
      await sp.close()
      const fp = await open(browser, 'screen=share&group=fit&device=pc&capture=fail', { width: 1440, height: 900 })
      const failedShown = (await fp.getByText('이미지를 불러오지 못했어요').count()) === 1 && (await btn(fp, '이미지 저장').isDisabled()) && (await btn(fp, '문구 복사').isEnabled())
      await btn(fp, '다시 불러오기').click()
      await fp.waitForTimeout(1800)
      check(failedShown && (await fp.locator('iframe').count()) === 1, `[${engineName}] S8 이미지 받기 실패 → 다시 불러오기`)
      await fp.close()
      // [보냈어요]: 기다림(포커스 유지) → 결과
      const mark = async (q) => {
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
        const pg = await ctx.newPage()
        await pg.goto(`${BASE}?${q}`)
        await pg.evaluate(() => document.fonts.ready)
        await btn(pg, '이미지 저장').click()
        return [ctx, pg]
      }
      {
        const [ctx, pg] = await mark('screen=share&group=fit&device=pc&done=fail')
        // 기다리는 동안 버튼 이름이 바뀌어서 같은 요소를 잡아 둬요
        const ok = await btn(pg, /보냈어요/).elementHandle()
        await ok.focus()
        await pg.keyboard.press('Enter')
        const busy = (await ok.getAttribute('aria-disabled')) === 'true' && (await ok.innerText()).includes('완료로 표시하고 있어요') && (await ok.evaluate((b) => b === document.activeElement))
        await pg.waitForTimeout(1500)
        const toast = (await pg.getByRole('status').filter({ hasText: '완료로 표시하지 못했어요' }).count()) === 1
        const back = (await ok.getAttribute('aria-disabled')) === null && (await ok.isEnabled())
        check(busy && toast && back, `[${engineName}] S8 [보냈어요] 저장 실패: 기다림 ${busy}, 토스트 ${toast}, 버튼 돌아옴 ${back}`)
        await ctx.close()
      }
      for (const [q, want, label] of [
        ['done=conflict', async (pg) => (await pg.getByText('PC에서 반영이 필요해요').count()) === 1 && (await pg.getByText('공유 상태가 바뀌었어요').count()) === 1, '409'],
        ['done=expired', async (pg) => new URL(pg.url()).searchParams.get('screen') === 'login' && (await pg.getByText('다시 로그인해 주세요').count()) > 0, '401'],
        ['done=forbidden', async (pg) => (await pg.getByText('관리자 화면은 볼 수 없어요').count()) > 0, '403'],
      ]) {
        const [ctx, pg] = await mark(`screen=share&group=fit&device=pc&${q}`)
        await btn(pg, /보냈어요/).click()
        await pg.waitForTimeout(1500)
        check(await want(pg), `[${engineName}] S8 [보냈어요] ${label} 결과 화면이 아님 (${pg.url()})`)
        await ctx.close()
      }
      {
        const [ctx, pg] = await mark('screen=share&group=fit&device=pc')
        await ctx.setOffline(true)
        await btn(pg, /보냈어요/).click()
        await pg.waitForTimeout(200)
        const t = (await pg.getByRole('status').filter({ hasText: '인터넷에 연결되어 있지 않아요' }).count()) === 1
        check(t && (await btn(pg, /보냈어요/).isEnabled()), `[${engineName}] S8 [보냈어요] 인터넷 끊김: 요청 없이 토스트`)
        await ctx.close()
      }
      // 폰 공유창: 취소는 행동으로 치지 않고 조용히, 그 밖의 실패는 토스트
      for (const [q, toastText] of [['share=cancel', null], ['share=fail', '공유창을 열지 못했어요']]) {
        const pg = await open(browser, `screen=share&group=fit&device=phone&${q}`, { width: 390, height: 844 })
        await btn(pg, /문구 복사하고/).click()
        await pg.waitForTimeout(300)
        const toasts = await pg.getByRole('status').allInnerTexts()
        const off = await btn(pg, /보냈어요/).isDisabled()
        const ok = off && (toastText ? toasts.some((x) => x.includes(toastText)) : toasts.length === 0)
        check(ok, `[${engineName}] S8 폰 ${q}: [보냈어요] 비활성 ${off}, 토스트 ${JSON.stringify(toasts)}`)
        await pg.close()
      }
    }
    const ap = await open(browser, 'screen=admin', { width: 1440, height: 900 })
    const next = await ap.locator('main ul > li', { hasText: '전송 완료' }).innerText()
    check(/12월 정산까지\s*D-\d+ \d\d:\d\d:\d\d/.test(next), `[${engineName}] S7 다음 달 카운트다운 없음`)
    await ap.close()
    for (const [q, text] of [
      ['screen=home&fixture=fresh', '아직 회비 기록이 없어요'],
      ['screen=home&fixture=fresh', '아직 입출금 내역이 없어요'],
      ['screen=home&fixture=fresh', '아직 회칙이 없어요'],
      ['screen=home&fixture=nodue', '이번 달은 회비를 낼 회원이 없어요'],
      ['screen=home&me=none', '11월 회비'],
      ['screen=home&state=error', '장부를 불러오지 못했어요'],
      ['screen=ledger&state=offline', '인터넷에 연결되어 있지 않아요'],
      ['screen=home&state=forbidden', '이 모임 장부는 볼 수 없어요'],
      ['screen=home&state=nodata', '아직 올라온 장부가 없어요'],
      ['screen=nope', '없는 화면이에요'],
      ['screen=login&state=expired', '다시 로그인해 주세요'],
      ['screen=login&state=neterror', '지금은 확인할 수 없어요'],
      ['screen=admin&state=loading&hold=1', '대시보드를 불러오고 있어요'],
      ['screen=admin&state=error', '대시보드를 불러오지 못했어요'],
      ['screen=admin&state=offline', '인터넷에 연결되어 있지 않아요'],
      ['screen=admin&state=empty', '아직 등록된 모임이 없어요'],
      ['screen=admin&state=forbidden', '관리자 화면은 볼 수 없어요'],
      ['screen=share&group=fit&state=loading&hold=1', '공유 화면을 불러오고 있어요'],
      ['screen=share&group=fit&state=error', '공유 화면을 불러오지 못했어요'],
      ['screen=share&group=fit&state=forbidden', '관리자 화면은 볼 수 없어요'],
    ]) {
      const sp = await open(browser, q, { width: 390, height: 844 })
      check((await sp.getByText(text).count()) > 0, `[${engineName}] ${q}: "${text}" 없음`)
      await sp.close()
    }
  }

  // 7: iOS 위험 지점 (폰 에뮬레이션)
  const phone = mobileDevice ?? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
  const ctx = await browser.newContext({ ...phone })
  const page = await ctx.newPage()
  await page.goto(`${BASE}?screen=components`)
  await page.evaluate(() => document.fonts.ready)
  const inputSizes = await page.evaluate(() => [...document.querySelectorAll('input')].map((i) => parseFloat(getComputedStyle(i).fontSize)))
  check(inputSizes.length > 0 && inputSizes.every((s) => s >= 16), `[${engineName}] 입력칸 글자 ${inputSizes.join(',')}px (16px 미만이면 iOS 가 확대)`)
  await page.goto(`${BASE}?screen=deposits&me=none`)
  await page.evaluate(() => document.fonts.ready)
  await page.evaluate(() => window.scrollTo(0, 200))
  const before = await page.evaluate(() => window.scrollY)
  // 손가락으로 누른 것처럼 (Playwright 의 click 은 가려진 요소를 보이게 하려고 화면을 먼저 움직여요)
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('내 이름 선택'))?.click())
  await page.waitForTimeout(300)
  const locked = await page.evaluate(() => getComputedStyle(document.body).position === 'fixed')
  check(locked, `[${engineName}] 바텀 시트가 열려도 뒤 화면이 고정되지 않음`)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(200)
  const after = await page.evaluate(() => window.scrollY)
  check(Math.abs(after - before) <= 1, `[${engineName}] 바텀 시트를 닫은 뒤 스크롤 위치가 ${before} → ${after}`)
  await ctx.close()
}

const server = await startServer()
try {
  const engines = [['Chromium', chromium, null]]
  if (useWebkit) engines.push(['WebKit (iPhone 13)', webkit, devices['iPhone 13']])
  for (const [name, type, device] of engines) {
    const browser = await type.launch()
    try {
      await run(name, browser, device)
    } finally {
      await browser.close()
    }
  }
} finally {
  server.kill()
}

console.log(`\n확인 ${checks}개, 실패 ${failures.length}개`)
for (const f of failures) console.log(`  ✗ ${f}`)
process.exit(failures.length ? 1 : 0)
