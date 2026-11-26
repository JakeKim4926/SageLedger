/**
 * 파비콘·홈 화면 아이콘 만들기 (design/foundations/03-logo.md, 기초 페이지 '로고 · 앱 아이콘').
 *   npm run icons   → public/ 에 파일을 다시 만들어요 (만든 파일은 레포에 같이 올려요)
 *
 * 정적 파일이라 색은 tokens.css 값을 그대로 옮겨 적었어요: ink-900 #1D1E20, white, gold-500 #A9853A.
 * - favicon.svg / favicon.ico(16·32·48): 작은 크기용 — 줄기를 빼고 체크를 굵게
 * - apple-touch-icon.png(180): 바탕 꽉 채움(iOS 가 모서리를 둥글게 깎아요), 그림은 안쪽 80%
 * - icon-192·512.png: 둥근 사각(모서리 28%) + 투명 바탕
 * - icon-maskable-512.png: 바탕 꽉 채움, 원형 마스크 안전 영역(지름 80%) 안에 들어가게 그림 64%, 줄기 없음
 */
import { writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'public')

const INK = '#1D1E20'
const WHITE = '#FFFFFF'
const GOLD = '#A9853A'
const LEAF = 'M12 36C12 20 22 11 37 11C37 26 28 36 12 36Z'
const CHECK = 'M18 25L22.5 29.5L31 18'
const STEM = 'M13 35L9.5 38.5'

/** 그림(잎·체크)만, 8~40 영역 (기초 페이지의 앱 아이콘과 같은 좌표) */
const glyph = ({ stem, check }) =>
  `<path d="${LEAF}" fill="${WHITE}"/>` +
  (stem ? `<path d="${STEM}" stroke="${WHITE}" stroke-width="2.4" stroke-linecap="round"/>` : '') +
  `<path d="${CHECK}" fill="none" stroke="${GOLD}" stroke-width="${check}" stroke-linecap="round" stroke-linejoin="round"/>`

/** 바탕 + 가운데 그림. inner = 그림이 차지하는 비율, radius = 바탕 모서리(비율) */
function icon({ size, inner, radius, stem, check }) {
  const g = size * inner
  const off = (size - g) / 2
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">` +
    `<rect width="${size}" height="${size}" rx="${size * radius}" fill="${INK}"/>` +
    `<svg x="${off}" y="${off}" width="${g}" height="${g}" viewBox="8 8 32 32">${glyph({ stem, check })}</svg></svg>`
}

/** 작은 크기(파비콘)는 로고 표시와 같은 48 좌표계: 모서리 14/48, 줄기 없음, 체크 5 */
const small = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="14" fill="${INK}"/><path d="${LEAF}" fill="${WHITE}"/><path d="${CHECK}" fill="none" stroke="${GOLD}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>`

const browser = await chromium.launch()
async function png(svg, size) {
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 })
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`)
  const buf = await page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } })
  await page.close()
  return buf
}

/** PNG 를 그대로 담는 .ico (16·32·48) */
function ico(pngs) {
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(pngs.length, 4)
  let offset = 6 + 16 * pngs.length
  const dir = pngs.map(([size, buf]) => {
    const e = Buffer.alloc(16)
    e.writeUInt8(size >= 256 ? 0 : size, 0)
    e.writeUInt8(size >= 256 ? 0 : size, 1)
    e.writeUInt16LE(1, 4)
    e.writeUInt16LE(32, 6)
    e.writeUInt32LE(buf.length, 8)
    e.writeUInt32LE(offset, 12)
    offset += buf.length
    return e
  })
  return Buffer.concat([header, ...dir, ...pngs.map(([, b]) => b)])
}

try {
  writeFileSync(join(out, 'favicon.svg'), small + '\n')
  writeFileSync(join(out, 'favicon.ico'), ico([[16, await png(small, 16)], [32, await png(small, 32)], [48, await png(small, 48)]]))
  writeFileSync(join(out, 'apple-touch-icon.png'), await png(icon({ size: 180, inner: 0.8, radius: 0, stem: true, check: 3.2 }), 180))
  writeFileSync(join(out, 'icon-192.png'), await png(icon({ size: 192, inner: 0.8, radius: 0.28, stem: true, check: 3.2 }), 192))
  writeFileSync(join(out, 'icon-512.png'), await png(icon({ size: 512, inner: 0.8, radius: 0.28, stem: true, check: 3.2 }), 512))
  writeFileSync(join(out, 'icon-maskable-512.png'), await png(icon({ size: 512, inner: 0.64, radius: 0, stem: false, check: 3.2 }), 512))
  console.log('public/ 에 아이콘 6개를 만들었어요')
} finally {
  await browser.close()
}
