import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { AdminShell } from '../components/AppShell'
import { Button } from '../components/Button'
import { Badge, EmptyState, Notice, Toast } from '../components/Feedback'
import { BusyLabel, CheckSpinner } from '../components/Loader'
import { Icon } from '../components/Icon'
import { Section } from '../components/Section'
import { ShareButton } from '../components/ShareButton'
import { fixtures } from '../fixtures'
import { dashboardRows, groupFixture } from '../fixtures/admin'
import { useCanHover, useCopy } from '../lib/direction'
import { kstMdHm, monthName } from '../lib/format'
import { lastDayLabel, saveName } from '../lib/share'
import { hrefFor, navigate, setParams, useParam } from '../lib/url'

/**
 * S8 공유 미리보기 (A2·A3). 서버가 '전송 가능'·'완료'일 때만 요약 문구와 캡처를 내줘요 (spec 4.4).
 * - 폰: [문구 복사하고 이미지 공유하기] 한 번 → 카톡에서 붙여넣기 안내
 * - PC: [이미지 저장] + [문구 복사] → PC 카톡에 끌어다 놓기 안내
 * - 어느 쪽이든 [보냈어요] 를 눌러야 완료 (공유창을 열거나 복사만 해서는 완료가 아님)
 * 시안에서는 클립보드 복사만 실제로 하고, 이미지 저장·공유창은 흉내만 내요.
 * 주소: group=<id>, device=phone|pc (없으면 마우스 기기 = PC)
 * 4단계 요청 상태:
 * - capture=none: 전송 가능인데 캡처가 아직 없음 → 점선 자리 + 공유 막기 (정상 운영에선 캡처가 묶음보다 먼저 올라와 생기지 않음)
 * - files=no: 폰인데 이미지 파일 공유가 안 되는 브라우저 (navigator.canShare({ files }) === false) → PC 순서로
 * - clipboard=fail: 복사 실패 → 문구를 전체 선택해 두고 안내. 실패한 복사는 행동으로 치지 않아요
 * - capture=slow|fail: 캡처 이미지를 받는 중(이미지 자리만 기다림 표시, [문구 복사]는 바로 가능) / 받기 실패([다시 불러오기])
 * - done=fail|conflict|expired|forbidden: [보냈어요] 저장 실패 — 5xx 토스트 / 409(잠김·반영 필요로 바뀜) 상태 다시 받기 + 토스트 /
 *   401 → S1 "다시 로그인해 주세요" / 403 → 관리자 아님 화면. 인터넷이 끊겨 있으면 요청 없이 토스트
 * - share=cancel|fail: 폰 공유창을 닫음(AbortError) → 행동으로 치지 않고 토스트도 없음 / 그 밖의 공유 실패 → 오류 토스트
 * 직전 달 (시안 30·31번): month=<직전 달> 이면 그 달을 보내요. 제목 옆 [지난달] 배지, 안내 한 줄, 질문·버튼·토스트에 달 이름.
 *   처음 보내기는 상태 상자 없이 바로 순서 칸, 이미 보냈으면 "… 10월 전송 완료 · 다시 보내기".
 * 직전 달이 바뀌어 보낼 수 없을 때 (시안 36번): month 가 보는 달도 직전 달도 아니면(예: month=2026-09) 안내 카드만.
 *   직전 달에서 done=conflict(409) 면 "N월 정산은 보냈다고 표시하지 못했어요" 토스트 뒤 같은 카드
 */
export function S8Share() {
  const c = useCopy()
  const f = c.shareFlow
  const canHover = useCanHover()
  const [groupId] = useParam('group', 'fit')
  const [deviceParam] = useParam('device', '')
  const [captureParam] = useParam('capture', '')
  const [filesParam] = useParam('files', '')
  const [clipboardParam] = useParam('clipboard', '')
  const [doneParam] = useParam('done', '')
  const [shareParam] = useParam('share', '')
  const [monthParam] = useParam('month', '')
  const noCapture = captureParam === 'none'
  const device = deviceParam === 'phone' || deviceParam === 'pc' ? deviceParam : canHover ? 'pc' : 'phone'
  // 폰이라도 파일 공유가 안 되면 PC 와 같은 [이미지 저장] + [문구 복사]
  const canShareFiles = device === 'phone' && filesParam !== 'no'
  const row = dashboardRows().find((r) => r.id === groupId)
  const fx = row ? groupFixture[row.id] : undefined
  const bundle = fx ? fixtures[fx].bundle : undefined
  // 직전 달: 서버가 보낼 수 있다고 준 달(prev)과 주소의 달이 같을 때만
  const prev = row?.prev && row.prev.month === monthParam ? row.prev : null
  const [expired, setExpired] = useState<string | null>(
    row && /^\d{4}-(0[1-9]|1[0-2])$/.test(monthParam) && monthParam !== row.share.month && monthParam !== row.prev?.month ? monthParam : null,
  )

  const [state, setState] = useState(prev ? (prev.done_at ? 'done' : 'ready') : (row?.share.state ?? 'locked'))
  const [doneAt, setDoneAt] = useState(prev ? prev.done_at : (row?.share.done_at ?? null))
  const [didAct, setDidAct] = useState<string[]>([])
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(null)
  // 캡처 이미지는 공유 상태와 따로 받아요 (시안: slow 는 2초 뒤 도착, fail 은 실패에서 시작)
  const [capture, setCapture] = useState<'loading' | 'ready' | 'failed'>(captureParam === 'slow' ? 'loading' : captureParam === 'fail' ? 'failed' : 'ready')
  const imageReady = !noCapture && capture === 'ready'
  const [marking, setMarking] = useState(false)
  const textBox = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    if (capture !== 'loading') return
    const t = window.setTimeout(() => setCapture('ready'), captureParam === 'slow' ? 2000 : 1500)
    return () => window.clearTimeout(t)
  }, [capture, captureParam])
  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), 2400)
    return () => window.clearTimeout(t)
  }, [toast])

  if (!row || !bundle || !row.name)
    return (
      <AdminShell>
        <EmptyState icon="inbox" title={c.dash.noBundle} action={<Button onClick={() => navigate('admin')}>{c.dash.toDashboard}</Button>} />
      </AdminShell>
    )
  const month = monthName(expired ?? (prev ? prev.month : row.share.month))
  const open = state === 'ready' || state === 'done'
  const text = bundle.summary?.text ?? ''

  const act = (key: string, message: string) => {
    setDidAct((d) => (d.includes(key) ? d : [...d, key]))
    setToast({ message, tone: 'success' })
  }
  /** 복사 실패: 문구 상자를 전체 선택해 두고 직접 복사하라고 안내 */
  const copyFailed = () => {
    const el = textBox.current
    if (el) {
      const range = document.createRange()
      range.selectNodeContents(el)
      const sel = window.getSelection()
      sel?.removeAllRanges()
      sel?.addRange(range)
    }
    setToast({ message: f.copyFailed, tone: 'error' })
  }
  const copyText = async (): Promise<boolean> => {
    if (clipboardParam === 'fail') return false
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      return false
    }
  }
  /**
   * [보냈어요] → POST …/share/done. 기다리는 동안 버튼만 바뀌어요 (busy: 포커스 유지).
   * 실패해도 이미 한 저장·복사 표시는 그대로 둬서 바로 다시 누를 수 있어요.
   */
  const markDone = () => {
    if (marking) return
    if (!navigator.onLine) return setToast({ message: f.markOffline, tone: 'error' })
    setMarking(true)
    window.setTimeout(() => {
      setMarking(false)
      if (doneParam === 'expired') return navigate('login', { state: 'expired' })
      if (doneParam === 'forbidden') return setParams({ state: 'forbidden' }, 'replace')
      if (doneParam === 'fail') return setToast({ message: f.markFailed, tone: 'error' })
      if (doneParam === 'conflict') {
        // 409: 그새 잠김·반영 필요로 바뀜 → 상태를 한 번 다시 받아 그 화면으로 (시안: 반영 필요)
        // 직전 달은 다른 기기에서 먼저 보냈다고 표시된 경우 → 완료 화면으로
        setDidAct([])
        // 직전 달은 그새 그 달을 보낼 수 없게 된 경우 → 안내 카드 (시안 36번. 시안에서는 9월로 바뀐 척)
        if (prev) {
          setExpired(prev.month)
          return setToast({ message: f.prevMarkFailed(month), tone: 'error' })
        }
        setState('needs_import')
        return setToast({ message: f.markChanged, tone: 'error' })
      }
      setDoneAt(new Date().toISOString())
      setState('done')
      setDidAct([])
      setToast({ message: prev ? f.prevMarked(month) : f.marked, tone: 'success' })
    }, 1200)
  }

  return (
    <AdminShell>
      <div className="mx-auto flex max-w-(--sl-content-max) flex-col gap-(--sl-gap-block) px-(--sl-pad-page) pt-2 pb-(--sl-gap-section) lg:pt-(--sl-gap-block)">
        <a
          href={hrefFor('admin')}
          onClick={(e: MouseEvent) => {
            e.preventDefault()
            navigate('admin')
          }}
          className="-ml-1 inline-flex min-h-(--sl-touch) w-fit items-center gap-1 text-body font-semibold text-gold hover:underline underline-offset-4"
        >
          <Icon name="chevron-left" size={18} />
          {c.dash.toDashboard}
        </a>
        <div className="flex flex-col gap-0.5">
          <p className="truncate text-body text-fg-muted">{row.name}</p>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-title">{f.title(month)}</h1>
            {prev && !expired && <Badge tone="gold">{f.prevBadge}</Badge>}
          </div>
          {prev && !expired && (
            <p className="mt-1 flex items-start gap-1.5 text-body text-fg-muted">
              <Icon name="info" size={18} className="mt-0.5 shrink-0" />
              {f.prevNote(month, lastDayLabel(prev.month))}
            </p>
          )}
        </div>

        {expired ? (
          <ExpiredCard
            title={f.expiredTitle(month)}
            body={row.prev && row.prev.month !== expired ? f.expiredBody(monthName(row.prev.month)) : f.expiredBodyNoPrev}
            toDashboard={f.expiredToDashboard}
            openPrev={row.prev && row.prev.month !== expired ? f.expiredOpenPrev(monthName(row.prev.month)) : null}
            onOpenPrev={() => navigate('share', { group: row.id, month: row.prev!.month })}
          />
        ) : !open ? (
          <div className="flex max-w-xl flex-col gap-(--sl-gap-block)">
            <Notice tone="ok" icon={state === 'locked' ? 'lock' : 'monitor'} title={state === 'locked' ? f.lockedTitle : f.importTitle}>
              {state === 'locked' ? f.lockedBody(month, `${kstMdHm(row.share.opens_at).split(' ')[0]} 0시`) : f.importBody(month)}
            </Notice>
            {state === 'locked' && <ShareButton state="locked" month={month} unlockAt={row.share.opens_at} />}
          </div>
        ) : (
          <div className="grid grid-cols-1 items-start gap-(--sl-gap-block) lg:grid-cols-[minmax(0,1fr)_26rem]">
            <Section title={f.image}>
              {noCapture ? (
                <div className="flex aspect-[1200/1270] max-h-96 w-full flex-col items-center justify-center gap-2 rounded-md border border-dashed border-control px-6 text-center">
                  <Icon name="inbox" size={32} className="text-fg-subtle" />
                  <p className="text-card">{f.noCaptureTitle}</p>
                  <p className="text-body text-fg-muted">{f.noCaptureBody}</p>
                </div>
              ) : capture === 'loading' ? (
                <div role="status" className="flex aspect-[1200/1270] max-h-96 w-full items-center justify-center gap-2 rounded-md border border-line text-body text-fg-muted">
                  <CheckSpinner size={18} />
                  {f.captureLoading}
                </div>
              ) : capture === 'failed' ? (
                <div className="flex aspect-[1200/1270] max-h-96 w-full flex-col items-center justify-center gap-3 rounded-md border border-line px-6 text-center">
                  <Icon name="alert" size={32} className="text-fg-subtle" />
                  <p className="text-card">{f.captureFailed}</p>
                  <Button onClick={() => setCapture('loading')}>{f.captureRetry}</Button>
                </div>
              ) : (
                <>
                  <CapturePreview fixture={fx!} label={f.image} />
                  <a href={`?screen=capture&fixture=${fx}`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 w-fit items-center gap-1 text-caption font-semibold text-gold hover:underline underline-offset-4 lg:min-h-8">
                    {f.zoom}
                    <Icon name="chevron-right" size={16} />
                  </a>
                </>
              )}
            </Section>

            <div className="flex flex-col gap-(--sl-gap-block)">
              {state === 'done' && doneAt && (
                <div className="flex flex-col gap-2">
                  <ShareButton
                    state="done"
                    month={month}
                    sentAt={kstMdHm(doneAt)}
                    doneLabel={prev ? f.prevDone(kstMdHm(doneAt), month) : undefined}
                    onResend={() => setState('ready')}
                  />
                  <p className="text-caption text-fg-muted">{prev ? f.prevResendNote(month) : f.resendNote}</p>
                </div>
              )}

              <Section title={f.text}>
                <p ref={textBox} className="rounded-md border border-line px-4 py-3 text-body whitespace-pre-wrap select-text">
                  {text}
                </p>
              </Section>

              {state === 'ready' && (
                <Section title={f.steps}>
                  <ol className="flex flex-col gap-3">
                    {canShareFiles ? (
                      <>
                        <Step n={1} done={didAct.includes('share')}>
                          <Button
                            variant="primary"
                            icon="share"
                            className="w-full"
                            disabled={!imageReady}
                            onClick={async () => {
                              const ok = await copyText()
                              // 실제: try { await navigator.share({ files }) } catch (e) { AbortError 면 조용히 끝, 그 밖은 오류 토스트 }
                              // 공유창을 닫았으면 이미지를 안 보냈을 수 있어서 행동으로 치지 않아요 (문구는 복사됐더라도)
                              if (shareParam === 'cancel') return
                              if (shareParam === 'fail') return setToast({ message: f.shareFailed, tone: 'error' })
                              // 이미지 공유는 했으니 행동으로 쳐요. 복사만 실패했으면 직접 복사하라고 안내
                              setDidAct((d) => (d.includes('share') ? d : [...d, 'share']))
                              if (ok) setToast({ message: `${f.copied} · ${f.shared}`, tone: 'success' })
                              else copyFailed()
                            }}
                          >
                            {f.phoneCta}
                          </Button>
                        </Step>
                        <Step n={2}>
                          <p className="text-body">{f.phoneGuide}</p>
                        </Step>
                      </>
                    ) : (
                      <>
                        <Step n={1} done={didAct.includes('save')}>
                          <Button icon="download" className="w-full" disabled={!imageReady} onClick={() => act('save', f.saved)}>
                            {f.pcSave}
                          </Button>
                          {prev && <p className="mt-1 pl-1 text-caption text-fg-muted">{saveName(row.name, prev.month)}</p>}
                        </Step>
                        <Step n={2} done={didAct.includes('copy')}>
                          <Button
                            icon="copy"
                            className="w-full"
                            disabled={noCapture}
                            onClick={async () => {
                              if (await copyText()) act('copy', f.copied)
                              else copyFailed()
                            }}
                          >
                            {f.pcCopy}
                          </Button>
                        </Step>
                        <Step n={3}>
                          <p className="text-body">{device === 'phone' ? f.phoneNoFilesGuide : f.pcGuide}</p>
                        </Step>
                      </>
                    )}
                  </ol>
                  <div className="flex flex-col gap-2 border-t border-line pt-(--sl-gap-block)">
                    <p className="text-card">{prev ? f.prevConfirmQ(month) : f.confirmQ}</p>
                    <Button variant="primary" disabled={didAct.length === 0 || noCapture} busy={marking} onClick={markDone}>
                      <BusyLabel
                        idle={
                          <>
                            <Icon name="check" size={18} />
                            {prev ? f.prevConfirm(month) : f.confirm}
                          </>
                        }
                        busy={f.marking}
                        isBusy={marking}
                      />
                    </Button>
                    <p className="text-caption text-fg-muted">{f.confirmHint}</p>
                  </div>
                </Section>
              )}
            </div>
          </div>
        )}
      </div>
      {toast && <Toast message={toast.message} tone={toast.tone} />}
    </AdminShell>
  )
}

/** 시안 36번 안내 카드. 열리면 포커스를 제목으로 */
function ExpiredCard({ title, body, toDashboard, openPrev, onOpenPrev }: { title: string; body: string; toDashboard: string; openPrev: string | null; onOpenPrev: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus(), [title])
  return (
    <section aria-labelledby="prev-expired-h" className="flex max-w-xl flex-col gap-3.5 rounded-lg border border-line p-6 lg:p-8">
      <Icon name="lock" size={28} className="text-fg-muted" />
      <h2 id="prev-expired-h" ref={heading} tabIndex={-1} className="text-card outline-none">
        {title}
      </h2>
      <p className="text-body whitespace-pre-line text-fg-muted">{body}</p>
      <div className="mt-1.5 flex flex-col gap-2.5 sm:flex-row">
        <Button variant="primary" onClick={() => navigate('admin')}>
          {toDashboard}
        </Button>
        {openPrev && <Button onClick={onOpenPrev}>{openPrev}</Button>}
      </div>
    </section>
  )
}

function Step({ n, done = false, children }: { n: number; done?: boolean; children: ReactNode }) {
  return (
    <li className="grid grid-cols-[1.75rem_1fr] items-start gap-3">
      <span
        aria-hidden="true"
        className={`mt-2.5 inline-flex size-7 items-center justify-center rounded-full border text-caption font-bold ${done ? 'border-gold-line text-gold' : 'border-line-strong text-fg-muted'}`}
      >
        {done ? <Icon name="check" size={16} /> : n}
      </span>
      <div className="min-w-0 py-1">{children}</div>
    </li>
  )
}

/**
 * 캡처 미리보기: 실제로는 GET /api/admin/groups/:id/share/capture 의 PNG 를 <img> 로 보여요.
 * 시안에서는 같은 컴포넌트로 그린 캡처 화면(S9, 1200px)을 줄여서 보여 줘요.
 */
function CapturePreview({ fixture, label }: { fixture: string; label: string }) {
  const box = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  const [scale, setScale] = useState(0.3)
  const [h, setH] = useState(1440)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => setScale(el.clientWidth / 1200))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const onLoad = () => {
    const doc = frame.current?.contentDocument
    const t = window.setInterval(() => {
      const ready = doc?.querySelector<HTMLElement>('[data-capture-ready="true"]')
      if (ready) {
        setH(Math.ceil(ready.getBoundingClientRect().height))
        window.clearInterval(t)
      }
    }, 100)
    window.setTimeout(() => window.clearInterval(t), 5000)
  }
  return (
    <div ref={box} className="overflow-hidden rounded-md border border-line" style={{ height: h * scale }}>
      <iframe
        ref={frame}
        title={label}
        src={`?screen=capture&fixture=${fixture}`}
        width={1200}
        height={h}
        tabIndex={-1}
        onLoad={onLoad}
        className="pointer-events-none origin-top-left border-0"
        style={{ transform: `scale(${scale})` }}
      />
    </div>
  )
}
