import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '../components/Button'
import { Notice } from '../components/Feedback'
import { CheckSpinner } from '../components/Loader'
import { LogoMark, Wordmark } from '../components/Logo'
import { TextField } from '../components/TextField'
import { useCopy, useTraits } from '../lib/direction'
import { navigate, useParam } from '../lib/url'

/**
 * 시안용 흉내: 실제로는 POST /api/login 이 판단해요.
 * - 401 → 틀림 / 429 + retry_after(초) → 차단. 서버는 남은 횟수를 알려 주지 않아서 화면도 세지 않아요.
 * - 401 로 S1 에 돌아오면(쿠키 만료·비밀번호 변경) 안내 상자 — 만료인지 변경인지는 알 수 없어서 문구 하나 (expired)
 * - 요청 자체가 실패(네트워크·5xx)하면 비밀번호 칸은 그대로 두고 안내 상자 (neterror)
 * - 시안 비밀번호: "fit-demo" → 홈. 그 밖에는 틀림. ?state=wrong|blocked|checking|expired|neterror 로 상태를 바로 볼 수 있어요.
 */
const DEMO_PASSWORD = 'fit-demo'
const BLOCK_SEC = 15 * 60

type State = 'idle' | 'checking' | 'wrong' | 'blocked' | 'neterror'

const mmss = (sec: number) => `${Math.floor(sec / 60)}분 ${String(sec % 60).padStart(2, '0')}초`

/** S1 비밀번호 입력: 서비스 이름 · 비밀번호 칸 하나 · 틀림/차단 안내 */
export function S1Login() {
  const c = useCopy()
  const { cards } = useTraits()
  const [stateParam] = useParam('state', 'idle')
  const initial: State = stateParam === 'wrong' || stateParam === 'blocked' || stateParam === 'checking' || stateParam === 'neterror' ? stateParam : 'idle'
  const [expired, setExpired] = useState(stateParam === 'expired')
  const [state, setState] = useState<State>(initial)
  const [left, setLeft] = useState(initial === 'blocked' ? BLOCK_SEC - 48 : 0)
  const [password, setPassword] = useState(initial === 'idle' ? '' : initial === 'neterror' ? 'fit-demo' : 'wrong-pass')

  // 차단 남은 시간: 화면 안에서만 세요 (서버에 매초 묻지 않음)
  useEffect(() => {
    if (state !== 'blocked') return
    const t = window.setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000)
    return () => window.clearInterval(t)
  }, [state])
  useEffect(() => {
    if (state === 'blocked' && left === 0) setState('idle')
  }, [state, left])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!password || state === 'checking' || state === 'blocked') return
    setState('checking')
    setExpired(false)
    window.setTimeout(() => {
      if (!navigator.onLine) setState('neterror')
      else if (password === DEMO_PASSWORD) navigate('home')
      else setState('wrong')
    }, 600)
  }

  const blocked = state === 'blocked'
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-(--sl-pad-page) pt-[max(env(safe-area-inset-top),24px)] pb-[max(env(safe-area-inset-bottom),24px)]">
      <div className={`flex w-full max-w-sm flex-col gap-(--sl-gap-section) ${cards ? 'lg:rounded-lg lg:border lg:border-line lg:p-10' : ''}`}>
        <div className="flex flex-col items-center gap-3 text-center">
          <LogoMark size={48} decorative />
          <h1 className="text-title">
            <Wordmark />
          </h1>
          <p className="text-body text-fg-muted">{c.login.lead}</p>
        </div>

        <form onSubmit={submit} className="flex flex-col gap-(--sl-gap-block)" noValidate>
          {expired && (
            <Notice tone="ok" icon="lock" title={c.login.expiredTitle}>
              {c.login.expiredBody}
            </Notice>
          )}
          {blocked && (
            <Notice tone="warn" icon="lock" title={c.login.blockedTitle}>
              {c.login.blockedBody(mmss(left))}
            </Notice>
          )}
          <TextField
            label={c.login.label}
            hideLabel
            password
            name="password"
            autoComplete="current-password"
            enterKeyHint="go"
            autoFocus
            value={password}
            disabled={blocked}
            onChange={(e) => {
              setPassword(e.target.value)
              if (state === 'wrong') setState('idle')
            }}
            error={state === 'wrong' ? c.login.wrong : undefined}
            placeholder={c.login.label}
          />
          {state === 'neterror' && (
            <Notice tone="warn" icon="alert" title={c.login.netTitle}>
              {c.login.netBody}
            </Notice>
          )}
          <Button type="submit" variant="primary" disabled={!password || blocked || state === 'checking'} aria-busy={state === 'checking'} className="w-full">
            {state === 'checking' ? (
              <>
                <CheckSpinner />
                {c.login.checking}
              </>
            ) : (
              c.login.submit
            )}
          </Button>
          <p className="text-center text-caption text-fg-muted">{c.login.keep}</p>
        </form>

        <p className="text-center text-caption text-fg-muted">{c.login.help}</p>
      </div>
    </main>
  )
}
