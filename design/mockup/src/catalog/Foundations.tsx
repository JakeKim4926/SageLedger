import type { ReactNode } from 'react'
import { Icon, type IconName } from '../components/Icon'
import { LogoMark, Wordmark } from '../components/Logo'
import { CatalogLayout, Group, Specimen, useCssVar } from './CatalogLayout'

/**
 * 기초 페이지: 01-color.md(2차) · 02-typography.md · 03-logo.md · 04-tokens.md 를 실제 토큰으로 보여 줘요.
 * 값은 모두 tokens.css 에서 읽어요 (이 파일에 색 값을 다시 적지 않음).
 */

const PRIMITIVES: { token: string; name: string; role: string }[] = [
  { token: 'bg', name: 'white', role: '모든 바탕' },
  { token: 'fg', name: 'ink-900 차콜', role: '본문·잔액·주 버튼·선택' },
  { token: 'ink-hover', name: 'ink-700', role: '주 버튼 올림' },
  { token: 'ink-press', name: 'ink-950', role: '주 버튼 누름' },
  { token: 'fg-muted', name: 'gray-600', role: '보조 글자' },
  { token: 'fg-subtle', name: 'gray-500', role: '3순위 글자·입력 테두리' },
  { token: 'line-strong', name: 'line-300 실버', role: '강한 구분선' },
  { token: 'line', name: 'line-200', role: '약한 구분선' },
  { token: 'gold', name: 'gold-700', role: '골드 글자·아이콘·포커스' },
  { token: 'gold-line', name: 'gold-500', role: '골드 선·선택 표시·로고' },
  { token: 'gold-tint', name: 'gold-50', role: '내 이름 강조 (유일한 골드 면)' },
  { token: 'warn', name: 'warn-700', role: '경고 글자·아이콘' },
  { token: 'warn-line', name: 'warn-200', role: '경고 테두리' },
  { token: 'warn-tint', name: 'warn-50', role: '미납 칸' },
]

function Swatch({ token, name, role }: { token: string; name: string; role: string }) {
  const value = useCssVar(`--color-${token}`)
  return (
    <li className="flex items-center gap-3">
      <span className="size-12 shrink-0 rounded-md border border-line" style={{ background: `var(--color-${token})` }} aria-hidden="true" />
      <span className="flex min-w-0 flex-col">
        <span className="text-body font-semibold">{name}</span>
        <span className="text-caption text-fg-muted">
          <code>--color-{token}</code> · {value.toUpperCase()}
        </span>
        <span className="text-caption text-fg-muted">{role}</span>
      </span>
    </li>
  )
}

type Row = { what: string; sample: ReactNode; bg: string; fg: string; border: string; icon?: string }

function ColorTable({ rows, label }: { rows: Row[]; label: string }) {
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={label}>
      <table className="w-full min-w-[720px] border-separate border-spacing-0 text-table">
        <thead>
          <tr className="text-left">
            {['상황', '견본', '바탕', '글자', '테두리·선', '아이콘'].map((h) => (
              <th key={h} scope="col" className="border-b border-b-ink px-2 py-2 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.what}>
              <th scope="row" className="border-b border-b-line px-2 py-2.5 text-left font-semibold">
                {r.what}
              </th>
              <td className="border-b border-b-line px-2 py-2.5">{r.sample}</td>
              {[r.bg, r.fg, r.border, r.icon ?? '—'].map((v, i) => (
                <td key={i} className="border-b border-b-line px-2 py-2.5 text-caption text-fg-muted">
                  <code>{v}</code>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const cell = 'inline-flex h-9 w-16 items-center justify-center text-table'

const TABLE_ROWS: Row[] = [
  { what: '낸 달', sample: <span className={cell}>1/18</span>, bg: '없음', fg: 'fg', border: 'line (행 사이)' },
  { what: '회비와 다른 금액', sample: <span className={`${cell} flex-col leading-none`}><span>3/9</span><span className="text-sub font-semibold text-gold">25,000</span></span>, bg: '없음', fg: 'fg + gold', border: 'line' },
  { what: '미납', sample: <span className={`${cell} bg-warn-tint font-semibold text-warn`}>미납</span>, bg: 'warn-tint', fg: 'warn', border: 'line' },
  { what: '가입 전·탈퇴 후', sample: <span className={`${cell} text-fg-muted`}>–</span>, bg: '없음', fg: 'fg-muted', border: 'line' },
  { what: '이번 달 (진행 중)', sample: <span className={`${cell} text-fg-muted`} style={{ boxShadow: 'inset 0 1px 0 var(--color-gold-line), inset 0 -1px 0 var(--color-gold-line)' }}>대기</span>, bg: '없음', fg: 'fg-muted', border: 'gold-line 위·아래', icon: '월 칸 "이번 달" gold' },
  { what: '아직 오지 않은 달', sample: <span className={`${cell} text-fg-muted`}>12월</span>, bg: '없음', fg: 'fg-muted 400 (월 이름, 칸은 비움)', border: 'line' },
  { what: '표 머리', sample: <span className={`${cell} border-b border-b-ink font-semibold`}>회원1</span>, bg: '없음', fg: 'fg 600 · 회비 fg-muted', border: 'ink (아래)' },
  { what: '합계 열·총계 행', sample: <span className={`${cell} border-t-[3px] border-double border-t-ink font-bold`}>220,000</span>, bg: '없음', fg: 'fg 700', border: 'ink (총계 이중선)' },
  { what: '내 이름 강조', sample: <span className={`${cell} border-x border-x-gold-line bg-gold-tint`}>1/6</span>, bg: 'gold-tint (열 전체)', fg: 'fg · "나" gold', border: 'gold-line 좌우' },
  { what: 'PC 마우스 올림', sample: <span className={cell} style={{ boxShadow: 'inset 0 1px 0 var(--color-control), inset 0 -1px 0 var(--color-control)' }}>9/10</span>, bg: '없음', fg: '머리 fg 700', border: 'control 행·열 선' },
]

const BASE_ROWS: Row[] = [
  { what: '페이지·카드·표 바탕', sample: <span className="inline-block h-9 w-24 rounded-md border border-line bg-bg" />, bg: 'bg', fg: '—', border: 'line (카드)' },
  { what: '본문', sample: <span className="text-body">2,469,500원</span>, bg: 'bg', fg: 'fg', border: '—' },
  { what: '보조 글자', sample: <span className="text-body text-fg-muted">11/26 반영</span>, bg: 'bg', fg: 'fg-muted', border: '—' },
  { what: '비활성 (누를 수 없는 요소 전용)', sample: <button type="button" disabled className="inline-flex h-9 items-center rounded-md border border-line px-3 text-body text-fg-subtle">비활성</button>, bg: 'bg', fg: 'fg-subtle (정보 글자에는 쓰지 않음)', border: 'line' },
  { what: '구분선 약 / 강', sample: <span className="flex w-24 flex-col gap-2"><span className="h-px bg-line" /><span className="h-px bg-line-strong" /></span>, bg: '—', fg: '—', border: 'line / line-strong' },
  { what: '키보드 포커스', sample: <span data-force="focus" className="inline-flex h-9 items-center rounded-md border border-line-strong px-3 text-body">포커스</span>, bg: '—', fg: '—', border: 'gold 2px 바깥선' },
  { what: '수입 / 지출 / 잔액', sample: <span className="flex gap-3 text-body font-semibold"><span className="text-gold">+310,000</span><span>−120,000</span><span>2,469,500</span></span>, bg: '—', fg: 'gold / fg / fg', border: '—' },
]

const STATUS_ROWS: Row[] = [
  { what: '미납 현황 있음', sample: <span className="inline-flex items-center gap-2 rounded-md border border-warn-line px-3 py-1.5 text-body"><Icon name="alert" size={18} className="text-warn" /><span className="font-semibold text-warn">미납 2명</span></span>, bg: 'bg', fg: '제목 warn · 내용 fg', border: 'warn-line', icon: 'warn' },
  { what: '미납 없음', sample: <span className="inline-flex items-center gap-2 rounded-md border border-line px-3 py-1.5 text-body"><Icon name="check" size={18} className="text-gold" />미납 없음</span>, bg: 'bg', fg: 'fg', border: 'line', icon: 'gold' },
  { what: '로그인 오류', sample: <span className="inline-flex items-center gap-1.5 text-caption font-semibold text-warn"><Icon name="alert" size={16} />비밀번호가 맞지 않아요</span>, bg: 'bg', fg: 'warn', border: '입력칸 warn', icon: 'warn' },
  { what: '토스트', sample: <span className="inline-flex items-center gap-2 rounded-md bg-ink px-3 py-1.5 text-body text-on-ink"><Icon name="check" size={18} />복사했어요</span>, bg: 'ink', fg: 'on-ink', border: '—', icon: 'on-ink' },
  { what: '스켈레톤', sample: <span className="block h-4 w-28 animate-skeleton rounded-sm bg-line" />, bg: 'line', fg: '—', border: '—' },
]

const ICONS: IconName[] = ['home', 'table', 'arrows', 'chart', 'book', 'more', 'download', 'logout', 'chevron-down', 'chevron-left', 'chevron-right', 'check', 'alert', 'circle', 'close', 'eye', 'eye-off', 'lock', 'monitor', 'share', 'inbox', 'copy']

const TYPE: { cls: string; name: string; use: string; sample: string }[] = [
  { cls: 'text-display', name: 'display', use: '잔액 큰 숫자', sample: '2,469,500' },
  { cls: 'text-title', name: 'title', use: '화면 제목', sample: '개인 입금 내역' },
  { cls: 'text-card', name: 'card', use: '영역·카드 제목', sample: '이번 달 회비' },
  { cls: 'text-amount', name: 'amount', use: '중간 금액', sample: '+310,000원' },
  { cls: 'text-body', name: 'body', use: '본문', sample: '12명 중 10명이 냈어요' },
  { cls: 'text-table', name: 'table', use: '표 칸', sample: '1/18  10/13  220,000' },
  { cls: 'text-caption', name: 'caption', use: '보조 설명·범례·축', sample: '11/26 반영' },
]

/** rem → px (기준 16px) */
const px = (v: string) => (v.endsWith('rem') ? `${Math.round(parseFloat(v) * 16 * 10) / 10}px` : v)

function TypeRow({ cls, name, use, sample }: (typeof TYPE)[number]) {
  const size = useCssVar(`--text-${name}`)
  const lh = useCssVar(`--text-${name}--line-height`)
  const w = useCssVar(`--text-${name}--font-weight`)
  return (
    <li className="grid grid-cols-1 items-baseline gap-1 border-b border-b-line py-3 lg:grid-cols-[12rem_1fr]">
      <span className="text-caption text-fg-muted">
        <span className="font-semibold text-fg">{name}</span> · {use}
        <br />
        {px(size)} / {px(lh)}
        {w && ` · ${w}`}
      </span>
      <span className={cls}>{sample}</span>
    </li>
  )
}

function RadiusBox({ token }: { token: string }) {
  const v = useCssVar(`--radius-${token}`)
  return (
    <div className="flex flex-col items-center gap-1.5">
      <span className="size-16 border border-ink" style={{ borderRadius: `var(--radius-${token})` }} />
      <span className="text-caption text-fg-muted">
        {token} · {v}
      </span>
    </div>
  )
}

export function Foundations() {
  return (
    <CatalogLayout
      page="foundations"
      title="기초 — 색 · 글꼴 · 아이콘 · 로고"
      intro="확정안 기준이에요. 색은 모든 방향 공통이고, 글꼴·모서리·간격 값은 화면 폭과 방향에 따라 바뀌어요(지금 보이는 값이 현재 폭의 값). 기준 파일은 tokens.css 하나예요."
      toc={[
        { id: 'palette', label: '원색' },
        { id: 'situations', label: '상황별 색' },
        { id: 'type', label: '글꼴' },
        { id: 'icons', label: '아이콘' },
        { id: 'logo', label: '로고·앱 아이콘' },
        { id: 'shape', label: '모서리·간격' },
      ]}
    >
      <Group id="palette" title="원색" note="흰 바탕 + 차콜. 골드는 선·작은 글자·아이콘·선택 표시·로고에만, 실버·라이트 그레이는 구분선·보조 글자에만. 경고색은 미납·오류 전용.">
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {PRIMITIVES.map((p) => (
            <Swatch key={p.token} {...p} />
          ))}
        </ul>
      </Group>

      <Group id="situations" title="상황별 색" note="01-color.md 2장 지정표를 실제 토큰으로. 버튼·입력·탐색·공유 버튼의 모든 상태는 컴포넌트 페이지에 있어요.">
        <Specimen label="기본·금액">
          <ColorTable rows={BASE_ROWS} label="기본 색" />
        </Specimen>
        <Specimen label="개인 입금 표 칸" note="표 안 바탕색은 미납·내 이름 강조 두 가지뿐">
          <ColorTable rows={TABLE_ROWS} label="표 안의 색" />
        </Specimen>
        <Specimen label="상태 안내">
          <ColorTable rows={STATUS_ROWS} label="상태 안내 색" />
        </Specimen>
        <Specimen label="차트 계열" note="1~3은 바탕 대비 3:1 이상, 4는 직접 라벨과 함께만. 골드(chart-1)는 선·점과 막대 테두리에만 (막대를 채우지 않아요). 지출은 차콜(chart-2), 수입 막대는 흰 바탕 + 골드 테두리, 차이·비교 계열은 회색(chart-3)">
          <ul className="flex flex-wrap gap-4">
            {['chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-grid', 'chart-axis', 'chart-label', 'chart-bad'].map((t) => (
              <li key={t} className="flex items-center gap-2 text-caption text-fg-muted">
                <span className="h-1 w-10 rounded-full" style={{ background: `var(--color-${t})` }} />
                {t}
              </li>
            ))}
          </ul>
        </Specimen>
      </Group>

      <Group id="type" title="글꼴" note="확정안: Pretendard Variable (SIL OFL), 숫자 폭 고정. 1024px 이상에서 PC 단계로 바뀌어요.">
        <ul className="flex flex-col">
          {TYPE.map((t) => (
            <TypeRow key={t.name} {...t} />
          ))}
        </ul>
      </Group>

      <Group id="icons" title="아이콘" note="24px 선 아이콘. 선 굵기 토큰(--sl-icon-stroke). 아이콘만 있는 버튼은 aria-label 필수.">
        <ul className="grid grid-cols-3 gap-4 sm:grid-cols-5 lg:grid-cols-7">
          {ICONS.map((n) => (
            <li key={n} className="flex flex-col items-center gap-1.5 rounded-md border border-line py-3">
              <Icon name={n} />
              <span className="text-caption text-fg-muted">{n}</span>
            </li>
          ))}
        </ul>
      </Group>

      <Group id="logo" title="로고 · 앱 아이콘" note="잎 + 체크. 16px 이하에서는 줄기를 빼고 체크를 굵게. 파비콘·홈 화면 아이콘 파일은 public/ (scripts/make-icons.mjs 로 다시 만들 수 있어요).">
        <div className="flex flex-wrap items-end gap-8">
          {[96, 48, 32, 24, 16].map((s) => (
            <Specimen key={s} label={`${s}px`}>
              <LogoMark size={s} />
            </Specimen>
          ))}
          <Specimen label="워드마크">
            <span className="flex items-center gap-3">
              <LogoMark size={40} decorative />
              <Wordmark className="text-title" />
            </span>
          </Specimen>
        </div>
        <div className="flex flex-wrap items-end gap-8">
          <Specimen label="홈 화면 아이콘 512" note="둥근 사각·원형 마스크 안쪽 80%에 그림">
            <span className="flex size-32 items-center justify-center rounded-[28%] bg-ink">
              <span className="flex size-[80%] items-center justify-center">
                <svg viewBox="8 8 32 32" className="size-full" aria-hidden="true">
                  <path d="M12 36C12 20 22 11 37 11C37 26 28 36 12 36Z" className="fill-bg" />
                  <path d="M13 35L9.5 38.5" className="stroke-bg" strokeWidth="2.4" strokeLinecap="round" />
                  <path d="M18 25L22.5 29.5L31 18" fill="none" className="stroke-gold-line" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </span>
          </Specimen>
          <Specimen label="원형 마스크에서">
            <span className="flex size-24 items-center justify-center overflow-hidden rounded-full bg-ink">
              <span className="flex size-[80%] items-center justify-center">
                <svg viewBox="8 8 32 32" className="size-full" aria-hidden="true">
                  <path d="M12 36C12 20 22 11 37 11C37 26 28 36 12 36Z" className="fill-bg" />
                  <path d="M18 25L22.5 29.5L31 18" fill="none" className="stroke-gold-line" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </span>
          </Specimen>
          <Specimen label="실제 파일 (public/, npm run icons)" note="favicon.svg·ico 16/32 · apple-touch-icon 180 · icon-192/512 · maskable 512">
            <span className="flex items-end gap-4">
              <img src="/favicon.svg" width={16} height={16} alt="파비콘 16" />
              <img src="/favicon.svg" width={32} height={32} alt="파비콘 32" />
              <img src="/apple-touch-icon.png" width={60} height={60} alt="홈 화면 아이콘 (iOS)" className="rounded-[22%]" />
              <img src="/icon-512.png" width={64} height={64} alt="앱 아이콘" />
              <img src="/icon-maskable-512.png" width={64} height={64} alt="마스크 아이콘" className="rounded-full" />
            </span>
          </Specimen>
        </div>
      </Group>

      <Group id="shape" title="모서리 · 간격 · 그림자">
        <div className="flex flex-wrap gap-6">
          {['sm', 'md', 'lg', 'pill'].map((r) => (
            <RadiusBox key={r} token={r} />
          ))}
        </div>
        <Specimen label="간격 (4px 단위)">
          <div className="flex flex-wrap items-end gap-3">
            {[1, 2, 3, 4, 5, 6, 8, 10, 12, 16].map((n) => (
              <span key={n} className="flex flex-col items-center gap-1 text-caption text-fg-muted">
                <span className="w-3 bg-fg-subtle" style={{ height: `calc(var(--spacing) * ${n})` }} />
                {n * 4}
              </span>
            ))}
          </div>
        </Specimen>
        <Specimen label="그림자" note="떠 있는 요소(시트·대화 상자·드롭다운·툴팁·토스트)에만. 카드는 그림자 없음">
          <span className="inline-block h-16 w-40 rounded-lg bg-bg shadow-overlay" />
        </Specimen>
      </Group>
    </CatalogLayout>
  )
}
