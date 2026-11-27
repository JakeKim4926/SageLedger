import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { AdminShell } from '../components/AppShell'
import { Button } from '../components/Button'
import { EmptyState, Notice, Toast } from '../components/Feedback'
import { Icon } from '../components/Icon'
import { Section } from '../components/Section'
import { ShareButton } from '../components/ShareButton'
import { fixtures } from '../fixtures'
import { dashboardRows, groupFixture } from '../fixtures/admin'
import { useCanHover, useCopy } from '../lib/direction'
import { kstMdHm, monthName } from '../lib/format'
import { hrefFor, navigate, useParam } from '../lib/url'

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
  const noCapture = captureParam === 'none'
  const device = deviceParam === 'phone' || deviceParam === 'pc' ? deviceParam : canHover ? 'pc' : 'phone'
  // 폰이라도 파일 공유가 안 되면 PC 와 같은 [이미지 저장] + [문구 복사]
  const canShareFiles = device === 'phone' && filesParam !== 'no'
  const row = dashboardRows().find((r) => r.id === groupId)
  const fx = row ? groupFixture[row.id] : undefined
  const bundle = fx ? fixtures[fx].bundle : undefined

  const [state, setState] = useState(row?.share.state ?? 'locked')
  const [doneAt, setDoneAt] = useState(row?.share.done_at ?? null)
  const [didAct, setDidAct] = useState<string[]>([])
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(null)
  const textBox = useRef<HTMLParagraphElement>(null)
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
  const month = monthName(row.share.month)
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
          <h1 className="text-title">{f.title(month)}</h1>
        </div>

        {!open ? (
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
                  <ShareButton state="done" month={month} sentAt={kstMdHm(doneAt)} onResend={() => setState('ready')} />
                  <p className="text-caption text-fg-muted">{f.resendNote}</p>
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
                            disabled={noCapture}
                            onClick={async () => {
                              const ok = await copyText()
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
                          <Button icon="download" className="w-full" disabled={noCapture} onClick={() => act('save', f.saved)}>
                            {f.pcSave}
                          </Button>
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
                    <p className="text-card">{f.confirmQ}</p>
                    <Button
                      variant="primary"
                      icon="check"
                      disabled={didAct.length === 0 || noCapture}
                      onClick={() => {
                        setDoneAt(new Date().toISOString())
                        setState('done')
                        setDidAct([])
                        setToast({ message: f.marked, tone: 'success' })
                      }}
                    >
                      {f.confirm}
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
