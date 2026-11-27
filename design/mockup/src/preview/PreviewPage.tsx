import { useState } from 'react'
import { LogoMark, Wordmark } from '../components/Logo'
import { Segmented } from '../components/Segmented'
import { DirectionContext } from '../lib/direction'

/**
 * 디자인 프리뷰: 모든 화면·상태를 화면 폭별, 방향별로 한 번에 보는 페이지.
 * 각 칸은 실제 화면을 iframe 으로 띄운 것이라 그대로 눌러 볼 수 있어요.
 */
const SCREENS = [
  { id: 's1', label: 'S1 비밀번호', q: 'screen=login' },
  { id: 's1-wrong', label: 'S1 · 틀림', q: 'screen=login&state=wrong' },
  { id: 's1-blocked', label: 'S1 · 차단', q: 'screen=login&state=blocked' },
  { id: 's3', label: 'S3 입금 · 표', q: 'screen=deposits&view=table&me=none' },
  { id: 's3-me', label: 'S3 · 내 이름 강조', q: 'screen=deposits&view=table&me=m01' },
  { id: 's3-members', label: 'S3 · 회원별 보기', q: 'screen=deposits&view=members&me=m01' },
  { id: 's2', label: 'S2 홈', q: 'screen=home&me=none' },
  { id: 's4', label: 'S4 입출금 · 한 달', q: 'screen=ledger' },
  { id: 's4-year', label: 'S4 · 한 해', q: 'screen=ledger&year=2025' },
  { id: 's4-all', label: 'S4 · 전체 기간', q: 'screen=ledger&month=all' },
  { id: 's4-cat', label: 'S4 · 분류 + 거래 표시', q: 'screen=ledger&month=2026-07&cat=여행비&seq=71' },
  { id: 's5', label: 'S5 통계 · 올해', q: 'screen=stats' },
  { id: 's5-all', label: 'S5 · 전체 기간', q: 'screen=stats&period=all' },
  { id: 's5-custom', label: 'S5 · 직접 지정', q: 'screen=stats&period=custom&from=2025-06&to=2025-09' },
  { id: 's6', label: 'S6 회칙', q: 'screen=rules' },
  { id: 's6-empty', label: 'S6 · 빈 회칙', q: 'screen=rules&state=empty' },
  { id: 's7', label: 'S7 관리자 대시보드', q: 'screen=admin' },
  { id: 's8-pc', label: 'S8 공유 · PC', q: 'screen=share&group=fit&device=pc' },
  { id: 's8-phone', label: 'S8 공유 · 폰', q: 'screen=share&group=fit&device=phone' },
  { id: 's8-done', label: 'S8 · 이미 보냄(다시 보내기)', q: 'screen=share&group=badminton' },
  { id: 's8-closed', label: 'S8 · 반영 필요', q: 'screen=share&group=test' },
  { id: 'admin-group', label: '관리자로 본 모임 홈', q: 'screen=home&fixture=capture&admin=1&me=none' },
  { id: 's2-fresh', label: 'S2 · 막 시작한 모임 (입출금·회비·회칙 없음)', q: 'screen=home&fixture=fresh' },
  { id: 's2-nodue', label: 'S2 · 그달 낼 회원 0명', q: 'screen=home&fixture=nodue' },
  { id: 'st-loading', label: '상태 · 불러오는 중 (S2)', q: 'screen=home&state=loading&hold=1' },
  { id: 'st-loading-timeout', label: '상태 · 불러오는 중 → 10초 뒤 실패', q: 'screen=home&state=loading' },
  { id: 'st-loading-s3', label: '상태 · 불러오는 중 (S3)', q: 'screen=deposits&state=loading&hold=1' },
  { id: 'st-loading-s5', label: '상태 · 불러오는 중 (S5)', q: 'screen=stats&state=loading&hold=1' },
  { id: 'st-error', label: '상태 · 불러오기 실패', q: 'screen=home&state=error' },
  { id: 'st-retry-fail', label: '상태 · 다시 시도 → 또 실패 (다시 시도 눌러 보기)', q: 'screen=home&state=error&retry=fail' },
  { id: 'st-offline', label: '상태 · 인터넷 끊김', q: 'screen=ledger&state=offline' },
  { id: 'st-admin-loading', label: '상태 · S7 불러오는 중', q: 'screen=admin&state=loading&hold=1' },
  { id: 'st-admin-error', label: '상태 · S7 불러오기 실패', q: 'screen=admin&state=error' },
  { id: 'st-admin-empty', label: '상태 · S7 모임 없음', q: 'screen=admin&state=empty' },
  { id: 'st-admin-403', label: '상태 · 관리자 아님 (403)', q: 'screen=admin&state=forbidden' },
  { id: 'st-share-loading', label: '상태 · S8 불러오는 중', q: 'screen=share&group=fit&device=phone&state=loading&hold=1' },
  { id: 'st-share-capslow', label: '상태 · S8 이미지 받는 중', q: 'screen=share&group=fit&device=phone&capture=slow' },
  { id: 'st-share-capfail', label: '상태 · S8 이미지 받기 실패', q: 'screen=share&group=fit&device=pc&capture=fail' },
  { id: 'st-share-donefail', label: '상태 · S8 [보냈어요] 저장 실패', q: 'screen=share&group=fit&device=pc&done=fail' },
  { id: 'st-forbidden', label: '상태 · 다른 모임 (403)', q: 'screen=home&state=forbidden' },
  { id: 'st-nodata', label: '상태 · 장부 없음', q: 'screen=home&state=nodata' },
  { id: 'st-404', label: '상태 · 없는 주소 (404)', q: 'screen=nope' },
  { id: 's1-expired', label: 'S1 · 로그인 풀림 (401)', q: 'screen=login&state=expired' },
  { id: 's1-neterror', label: 'S1 · 연결 오류', q: 'screen=login&state=neterror' },
  { id: 's8-nocapture', label: 'S8 · 캡처 없음 (공유 막음)', q: 'screen=share&group=fit&device=pc&capture=none' },
  { id: 's8-nofiles', label: 'S8 · 폰, 파일 공유 불가', q: 'screen=share&group=fit&device=phone&files=no' },
  { id: 's8-clipfail', label: 'S8 · 복사 실패 (문구 복사 눌러 보기)', q: 'screen=share&group=fit&device=pc&clipboard=fail' },
  { id: 'excel-fail', label: '엑셀 실패 (엑셀 눌러 보기)', q: 'screen=home&me=none&excel=fail' },
  { id: 's9', label: 'S9 캡처', q: 'screen=capture' },
  { id: 'stress-s2', label: '검수 · 긴 이름·큰 금액 S2', q: 'screen=home&me=none&fixture=stress' },
  { id: 'stress-s3', label: '검수 · 큰 금액 S3', q: 'screen=deposits&me=none&fixture=stress' },
  { id: 'stress-s9', label: '검수 · 긴 이름·큰 금액 S9', q: 'screen=capture&fixture=stress' },
  { id: 'example-s3', label: '규격 예시 S3', q: 'screen=deposits&me=none&fixture=example' },
  { id: 'example-s2', label: '규격 예시 S2', q: 'screen=home&me=none&fixture=example' },
  { id: 'example-s9', label: '규격 예시 S9', q: 'screen=capture&fixture=example' },
  { id: 'stress-s4', label: '검수 · 긴 내역·큰 금액 S4', q: 'screen=ledger&month=2025-12&fixture=stress' },
  { id: 'stress-s4-all', label: '검수 · 날짜 없는 줄 S4', q: 'screen=ledger&month=all&fixture=stress' },
  { id: 'stress-s4-kind', label: '검수 · 구분 없는 줄 S4', q: 'screen=ledger&month=2025-10&fixture=stress' },
  { id: 'example-s4', label: '규격 예시 S4', q: 'screen=ledger&month=all&fixture=example' },
  { id: 'stress-s5', label: '검수 · 큰 금액 S5', q: 'screen=stats&period=all&fixture=stress' },
  { id: 'example-s5', label: '규격 예시 S5 (3개월)', q: 'screen=stats&fixture=example' },
  { id: 'example-s5-empty', label: '규격 예시 S5 · 빈 기간', q: 'screen=stats&period=last&fixture=example' },
] as const

const WIDTHS = [360, 390, 430, 768, 1280, 1440] as const
const HEIGHT: Record<number, number> = { 360: 780, 390: 844, 430: 932, 768: 1024, 1280: 860, 1440: 900 }

type ScreenId = (typeof SCREENS)[number]['id']
type Dirs = 'c' | 'a' | 'b' | 'cab'
type Zoom = '0.5' | '0.75' | '1'

function Frame({ src, width, height, zoom, caption }: { src: string; width: number; height: number; zoom: number; caption: string }) {
  return (
    <figure className="flex shrink-0 flex-col gap-2">
      <figcaption className="flex items-center justify-between text-caption text-fg-muted">
        <span className="font-semibold text-fg">{caption}</span>
        <a className="text-gold hover:underline" href={src} target="_blank" rel="noreferrer">
          새 창
        </a>
      </figcaption>
      <div className="overflow-hidden rounded-md border border-line-strong" style={{ width: width * zoom, height: height * zoom }}>
        <iframe
          title={caption}
          src={src}
          width={width}
          height={height}
          className="origin-top-left border-0"
          style={{ transform: `scale(${zoom})` }}
        />
      </div>
    </figure>
  )
}

export function PreviewPage() {
  const [screen, setScreen] = useState<ScreenId>('s3')
  const [dirs, setDirs] = useState<Dirs>('c')
  const [zoom, setZoom] = useState<Zoom>('0.5')
  const def = SCREENS.find((s) => s.id === screen)!
  const list: ('a' | 'b' | 'c')[] = dirs === 'cab' ? ['c', 'a', 'b'] : [dirs]
  const isCapture = screen.endsWith('s9')

  return (
    <DirectionContext.Provider value="c">
      <div className="min-h-dvh font-sans">
        <header className="sticky top-0 z-10 flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-line bg-bg px-6 py-3">
          <h1 className="sr-only">SageLedger 디자인 시안 프리뷰</h1>
          <div className="flex items-center gap-2">
            <LogoMark size={28} />
            <Wordmark className="text-card" />
            <span className="text-caption text-fg-muted">디자인 시안</span>
          </div>
          <nav aria-label="디자인 페이지" className="flex gap-1">
            <span aria-current="page" className="inline-flex min-h-10 items-center rounded-pill bg-ink px-3 text-body font-semibold text-on-ink">화면 프리뷰</span>
            <a href="?screen=foundations" className="inline-flex min-h-10 items-center rounded-pill px-3 text-body text-fg-muted hover:text-fg">기초</a>
            <a href="?screen=components" className="inline-flex min-h-10 items-center rounded-pill px-3 text-body text-fg-muted hover:text-fg">컴포넌트</a>
          </nav>
          <Segmented label="화면" value={screen} onChange={setScreen} options={SCREENS.map((s) => ({ value: s.id, label: s.label }))} />
          <Segmented
            label="방향"
            value={dirs}
            onChange={setDirs}
            options={[
              { value: 'c', label: '확정안' },
              { value: 'a', label: 'A 친근' },
              { value: 'b', label: 'B 전문가' },
              { value: 'cab', label: '셋 다' },
            ]}
          />
          <Segmented
            label="확대"
            value={zoom}
            onChange={setZoom}
            options={[
              { value: '0.5', label: '50%' },
              { value: '0.75', label: '75%' },
              { value: '1', label: '100%' },
            ]}
          />
        </header>
        <main className="flex flex-col gap-10 p-6">
          {list.map((d) => (
            <section key={d} className="flex flex-col gap-3">
              <h2 className="text-card">{d === 'c' ? '확정안 — B의 표 밀도 + A의 둥근 모서리·문장형 문구' : d === 'a' ? 'A 친근 (비교용)' : 'B 전문가 (비교용)'}</h2>
              <div className="flex gap-6 overflow-x-auto pb-4">
                {isCapture ? (
                  <Frame src={`?dir=${d}&${def.q}`} width={1200} height={1440} zoom={Number(zoom)} caption="1200 × 최대 1440" />
                ) : (
                  WIDTHS.map((w) => (
                    <Frame key={w} src={`?dir=${d}&${def.q}`} width={w} height={HEIGHT[w]} zoom={Number(zoom)} caption={`${w}px`} />
                  ))
                )}
              </div>
            </section>
          ))}
        </main>
      </div>
    </DirectionContext.Provider>
  )
}
