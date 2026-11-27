import { useEffect, useState } from 'react'
import { AdminShell, AppShell, BareShell, type Tab } from '../components/AppShell'
import { Button } from '../components/Button'
import { EmptyState, Skeleton, Toast } from '../components/Feedback'
import { BusyLabel, LoadingCard, useLoadStage } from '../components/Loader'
import { useCopy, useTraits } from '../lib/direction'
import { navigate, setParams, useParam } from '../lib/url'

/**
 * 그룹 화면(S2~S6)의 화면 전체 상태 (4단계 요청 1~6).
 * 실제 서비스에서는 GET /api/groups/:id 결과로 정해요:
 *   불러오는 중 → loading / 네트워크 끊김 → offline / 5xx·기타 → error /
 *   401 → S1 로 보내며 expired 안내 / 403 → forbidden / 404 "no data yet" → nodata
 * 없는 주소는 라우터에서 notfound.
 * 시안 주소: ?screen=<탭>&state=loading|error|offline|forbidden|nodata, ?screen=<없는 이름>
 * 불러오는 중은 10초가 지나면 실패 화면으로 넘어가요. 계속 보려면 &hold=1
 */
export type GroupState = 'loading' | 'error' | 'offline' | 'forbidden' | 'nodata'
export const GROUP_STATES: GroupState[] = ['loading', 'error', 'offline', 'forbidden', 'nodata']

export function GroupStateScreen({ tab, state }: { tab: Tab; state: GroupState }) {
  const c = useCopy()
  if (state === 'loading')
    return (
      <AppShell data={null} active={tab} loading>
        <h1 className="sr-only">{c.nav[tab]}</h1>
        <LoadingBody tab={tab} />
      </AppShell>
    )
  if (state === 'error' || state === 'offline')
    return (
      <AppShell data={null} active={tab}>
        <LoadError offline={state === 'offline'} />
      </AppShell>
    )
  if (state === 'forbidden') return <Forbidden />
  return <NoData />
}

/**
 * 불러오기 실패 → [다시 시도]. 실패 화면은 그대로 두고 버튼만 "다시 불러오고 있어요"로 (골격으로 바꾸면 깜빡여서).
 * 성공하면 바로 화면, 또 실패하면 버튼이 돌아오고 오류 토스트 (화면이 같아 보여서 다시 해 봤다는 걸 알려요).
 * 인터넷이 끊겨 있으면 요청 없이 바로 토스트. 실제로는 처음 불러올 때처럼 10초면 실패로 쳐요.
 * 시안: 1.5초 뒤 정상 화면, &retry=fail 이면 다시 실패.
 */
function LoadError({ offline, title }: { offline: boolean; title?: string }) {
  const c = useCopy()
  const s = c.states
  const [retryParam] = useParam('retry', '')
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(0)
  useEffect(() => {
    if (!failed) return
    const t = window.setTimeout(() => setFailed(0), 2600)
    return () => window.clearTimeout(t)
  }, [failed])
  const retry = () => {
    if (busy) return
    if (!navigator.onLine) return setFailed(Date.now())
    setBusy(true)
    window.setTimeout(() => {
      setBusy(false)
      if (retryParam === 'fail') setFailed(Date.now())
      else setParams({ state: null }, 'replace')
    }, 1500)
  }
  return (
    <div className="mx-auto max-w-(--sl-content-max) px-(--sl-pad-page) py-(--sl-gap-section)">
      <h1 className="sr-only">{offline ? s.offlineTitle : (title ?? s.errorTitle)}</h1>
      <EmptyState
        icon="alert"
        title={offline ? s.offlineTitle : (title ?? s.errorTitle)}
        body={offline ? s.offlineBody : s.errorBody}
        action={
          <Button variant="primary" onClick={retry} busy={busy}>
            <BusyLabel idle={s.retry} busy={s.retrying} isBusy={busy} />
          </Button>
        }
      />
      {failed > 0 && <Toast key={failed} message={s.retryFailed} tone="error" />}
    </div>
  )
}

function Forbidden({ title, body }: { title?: string; body?: string }) {
  const s = useCopy().states
  return (
    <BareShell home="login">
      <div className="mx-auto max-w-(--sl-content-max) px-(--sl-pad-page) py-(--sl-gap-section)">
        <h1 className="sr-only">{title ?? s.forbiddenTitle}</h1>
        <EmptyState
          icon="lock"
          title={title ?? s.forbiddenTitle}
          body={body ?? s.forbiddenBody}
          action={<Button onClick={() => navigate('login')}>{s.otherPassword}</Button>}
        />
      </div>
    </BareShell>
  )
}

/**
 * 관리자 화면(S7·S8)의 화면 전체 상태 (4단계 요청 21~26). 그룹 화면과 같은 부품, 틀은 관리자 틀, 문구만 관리자용.
 * GET /api/admin/dashboard · GET /api/admin/groups/:id/share 결과로: 불러오는 중 → loading / 끊김 → offline / 5xx → error /
 * 401 → S1 expired (그룹 화면과 같음) / 403(관리자 아님) → forbidden.
 * 시안 주소: ?screen=admin|share&state=loading|error|offline|forbidden (&hold=1)
 */
export type AdminState = 'loading' | 'error' | 'offline' | 'forbidden'
export const ADMIN_STATES: AdminState[] = ['loading', 'error', 'offline', 'forbidden']

export function AdminStateScreen({ screen, state }: { screen: 'admin' | 'share'; state: AdminState }) {
  const c = useCopy()
  const d = c.dash
  if (state === 'forbidden') return <Forbidden title={d.forbiddenTitle} body={d.forbiddenBody} />
  const share = screen === 'share'
  return (
    <AdminShell>
      {state === 'loading' ? (
        <>
          <h1 className="sr-only">{share ? c.shareFlow.loading : d.loading}</h1>
          <AdminLoadingBody share={share} />
        </>
      ) : (
        <LoadError offline={state === 'offline'} title={share ? c.shareFlow.errorTitle : d.errorTitle} />
      )}
    </AdminShell>
  )
}

/** 관리자 화면 골격: S7 은 모임 카드 3장, S8 은 돌아가기·제목·이미지 자리·문구 상자·단계 버튼 */
function AdminLoadingBody({ share }: { share: boolean }) {
  const c = useCopy()
  const [hold] = useParam('hold', '')
  const stage = useLoadStage(timeout, hold === '1')
  const { cards } = useTraits()
  const box = cards ? 'rounded-lg border border-line p-(--sl-pad-card)' : 'border-t border-line-strong pt-3'
  const body = share ? (
    <div className="mx-auto flex max-w-(--sl-content-max) flex-col gap-(--sl-gap-block) px-(--sl-pad-page) pt-2 pb-(--sl-gap-section) lg:pt-(--sl-gap-block)">
      <Skeleton className="h-6 w-36" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-8 w-56" />
      </div>
      <div className="grid grid-cols-1 items-start gap-(--sl-gap-block) lg:grid-cols-[minmax(0,1fr)_26rem]">
        <div className={`flex flex-col gap-3 ${box}`}>
          <Skeleton className="h-5 w-24" />
          <Skeleton className="aspect-[1200/1270] max-h-96 w-full rounded-md" />
        </div>
        <div className="flex flex-col gap-(--sl-gap-block)">
          <div className={`flex flex-col gap-3 ${box}`}>
            <Skeleton className="h-5 w-20" />
            <Skeleton className="h-40 w-full rounded-md" />
          </div>
          <div className={`flex flex-col gap-3 ${box}`}>
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-(--sl-touch) w-full rounded-md" />
            <Skeleton className="h-(--sl-touch) w-full rounded-md" />
          </div>
        </div>
      </div>
    </div>
  ) : (
    <div className="mx-auto flex max-w-(--sl-content-max) flex-col gap-(--sl-gap-block) px-(--sl-pad-page) pt-(--sl-gap-block) pb-(--sl-gap-section) lg:pt-(--sl-gap-section)">
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-8 w-44" />
        <Skeleton className="h-5 w-16" />
      </div>
      <div className="grid grid-cols-1 gap-(--sl-gap-block) md:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className={`flex flex-col gap-4 ${box}`}>
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-(--sl-touch) w-full rounded-md" />
          </div>
        ))}
      </div>
    </div>
  )
  return (
    <>
      <div aria-hidden="true" className="opacity-60">
        {body}
      </div>
      <LoadingCard stage={stage} message={share ? c.shareFlow.loading : c.dash.loading} />
    </>
  )
}

/** 그룹 회원인데 PC 가 아직 장부를 안 올림: 모임 이름도 묶음에 있어서 몰라요. 탭 없이 안내만 */
function NoData() {
  const s = useCopy().states
  return (
    <BareShell home="home">
      <div className="mx-auto max-w-(--sl-content-max) px-(--sl-pad-page) py-(--sl-gap-section)">
        <h1 className="sr-only">{s.noDataTitle}</h1>
        <EmptyState icon="book" title={s.noDataTitle} body={s.noDataBody} />
      </div>
    </BareShell>
  )
}

/** 없는 주소 (404). 로그인 전일 수도 있어서 로그아웃 버튼은 두지 않아요 */
export function NotFound() {
  const s = useCopy().states
  return (
    <BareShell logout={false} home="home">
      <div className="mx-auto max-w-(--sl-content-max) px-(--sl-pad-page) py-(--sl-gap-section)">
        <h1 className="sr-only">{s.notFoundTitle}</h1>
        <EmptyState icon="inbox" title={s.notFoundTitle} body={s.notFoundBody} action={<Button onClick={() => navigate('home')}>{s.toStart}</Button>} />
      </div>
    </BareShell>
  )
}

/** 10초 넘게 못 받으면 실패 화면 (인터넷이 끊겼으면 끊김 문구) */
const timeout = () => setParams({ state: navigator.onLine ? 'error' : 'offline' }, 'replace')

/**
 * 처음 불러오는 중: 화면마다 실제 배치와 같은 자리에 연한 골격(내용이 들어올 때 덜컹거리지 않게) +
 * 가운데 로고 로더(지금 불러오고 있다는 안심). 다시 받아올 때는 이 화면 없이 이전 화면을 그대로 둬요.
 */
function LoadingBody({ tab }: { tab: Tab }) {
  const [hold] = useParam('hold', '')
  const stage = useLoadStage(timeout, hold === '1')
  const { cards } = useTraits()
  const box = cards ? 'rounded-lg border border-line p-(--sl-pad-card)' : 'border-t border-line-strong pt-3'
  const page = 'mx-auto max-w-(--sl-content-max) px-(--sl-pad-page) pt-(--sl-gap-block) pb-(--sl-gap-section)'
  const lines = (n: number, cls = 'h-4') => Array.from({ length: n }, (_, i) => <Skeleton key={i} className={`${cls} ${i % 3 === 2 ? 'w-2/3' : 'w-full'}`} />)

  let body
  if (tab === 'home')
    body = (
      <div className={`${page} grid grid-cols-1 gap-(--sl-gap-section) lg:grid-cols-12 lg:pt-(--sl-gap-section)`}>
        <div className="flex flex-col gap-3 lg:col-span-7">
          <Skeleton className="h-5 w-28" />
          <Skeleton className="h-12 w-64" />
          <Skeleton className="h-5 w-56" />
        </div>
        <div className="flex flex-col gap-(--sl-gap-block) lg:col-span-5">
          <div className={`flex flex-col gap-2 ${box}`}>{lines(2)}</div>
          <div className={`flex flex-col gap-3 ${box}`}>
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-1.5 w-full" />
          </div>
        </div>
        <div className={`flex flex-col gap-4 lg:col-span-7 ${box}`}>
          <Skeleton className="h-5 w-28" />
          {lines(3, 'h-10')}
        </div>
        <div className={`flex flex-col gap-3 lg:col-span-5 ${box}`}>
          <Skeleton className="h-5 w-20" />
          {lines(2)}
        </div>
      </div>
    )
  else if (tab === 'deposits')
    body = (
      <div className={`${page} flex flex-col gap-(--sl-gap-block)`}>
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-7 w-36" />
          <Skeleton className="h-10 w-32 rounded-pill" />
        </div>
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-10 w-48 rounded-pill" />
          <Skeleton className="h-10 w-32 rounded-pill" />
        </div>
        <div className="flex flex-col gap-1">
          <Skeleton className="h-16 w-full" />
          {Array.from({ length: 12 }, (_, i) => (
            <Skeleton key={i} className="h-(--sl-row-h) w-full" />
          ))}
        </div>
      </div>
    )
  else if (tab === 'ledger')
    body = (
      <div className={`${page} flex flex-col gap-(--sl-gap-block)`}>
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-7 w-32" />
          <Skeleton className="h-10 w-44 rounded-pill" />
        </div>
        <div className="flex gap-2">
          {['w-16', 'w-20', 'w-14', 'w-16'].map((w, i) => (
            <Skeleton key={i} className={`h-9 rounded-pill ${w}`} />
          ))}
        </div>
        <Skeleton className="h-5 w-64" />
        <div className="flex flex-col gap-3">{lines(6, 'h-12')}</div>
      </div>
    )
  else if (tab === 'stats')
    body = (
      <div className={`${page} flex flex-col gap-(--sl-gap-block)`}>
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-7 w-20" />
          <Skeleton className="h-10 w-64 rounded-pill" />
        </div>
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-5 lg:gap-3">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className={`h-16 rounded-md ${i === 4 ? 'col-span-2 lg:col-span-1' : ''}`} />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-(--sl-gap-block) lg:grid-cols-2">
          {[0, 1].map((i) => (
            <div key={i} className={`flex flex-col gap-3 ${box}`}>
              <Skeleton className="h-5 w-28" />
              <Skeleton className="h-56 w-full" />
            </div>
          ))}
        </div>
      </div>
    )
  else
    body = (
      <div className={`${page} lg:pt-(--sl-gap-section)`}>
        <div className="sl-prose mx-auto flex flex-col gap-3">
          <Skeleton className="h-8 w-48" />
          {lines(3)}
          <Skeleton className="mt-6 h-6 w-24" />
          {lines(4)}
        </div>
      </div>
    )

  return (
    <>
      <div aria-hidden="true" className="opacity-60">
        {body}
      </div>
      <LoadingCard stage={stage} />
    </>
  )
}
