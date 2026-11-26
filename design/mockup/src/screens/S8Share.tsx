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
 */
export function S8Share() {
  const c = useCopy()
  const f = c.shareFlow
  const canHover = useCanHover()
  const [groupId] = useParam('group', 'fit')
  const [deviceParam] = useParam('device', '')
  const device = deviceParam === 'phone' || deviceParam === 'pc' ? deviceParam : canHover ? 'pc' : 'phone'
  const row = dashboardRows().find((r) => r.id === groupId)
  const fx = row ? groupFixture[row.id] : undefined
  const bundle = fx ? fixtures[fx].bundle : undefined

  const [state, setState] = useState(row?.share.state ?? 'locked')
  const [doneAt, setDoneAt] = useState(row?.share.done_at ?? null)
  const [didAct, setDidAct] = useState<string[]>([])
  const [toast, setToast] = useState<string | null>(null)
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
    setToast(message)
  }
  const copyText = async () => {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      /* 시안: 복사를 못 하는 환경이어도 흐름은 이어가요 */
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
              <CapturePreview fixture={fx!} label={f.image} />
              <a href={`?screen=capture&fixture=${fx}`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 w-fit items-center gap-1 text-caption font-semibold text-gold hover:underline underline-offset-4 lg:min-h-8">
                {f.zoom}
                <Icon name="chevron-right" size={16} />
              </a>
            </Section>

            <div className="flex flex-col gap-(--sl-gap-block)">
              {state === 'done' && doneAt && (
                <div className="flex flex-col gap-2">
                  <ShareButton state="done" month={month} sentAt={kstMdHm(doneAt)} onResend={() => setState('ready')} />
                  <p className="text-caption text-fg-muted">{f.resendNote}</p>
                </div>
              )}

              <Section title={f.text}>
                <p className="rounded-md border border-line px-4 py-3 text-body whitespace-pre-wrap">{text}</p>
              </Section>

              {state === 'ready' && (
                <Section title={f.steps}>
                  <ol className="flex flex-col gap-3">
                    {device === 'phone' ? (
                      <>
                        <Step n={1} done={didAct.includes('share')}>
                          <Button
                            variant="primary"
                            icon="share"
                            className="w-full"
                            onClick={async () => {
                              await copyText()
                              act('share', `${f.copied} · ${f.shared}`)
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
                          <Button icon="download" className="w-full" onClick={() => act('save', f.saved)}>
                            {f.pcSave}
                          </Button>
                        </Step>
                        <Step n={2} done={didAct.includes('copy')}>
                          <Button
                            icon="copy"
                            className="w-full"
                            onClick={async () => {
                              await copyText()
                              act('copy', f.copied)
                            }}
                          >
                            {f.pcCopy}
                          </Button>
                        </Step>
                        <Step n={3}>
                          <p className="text-body">{f.pcGuide}</p>
                        </Step>
                      </>
                    )}
                  </ol>
                  <div className="flex flex-col gap-2 border-t border-line pt-(--sl-gap-block)">
                    <p className="text-card">{f.confirmQ}</p>
                    <Button
                      variant="primary"
                      icon="check"
                      disabled={didAct.length === 0}
                      onClick={() => {
                        setDoneAt(new Date().toISOString())
                        setState('done')
                        setDidAct([])
                        setToast(f.marked)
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
      {toast && <Toast message={toast} />}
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
