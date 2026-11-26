import { useCallback, useEffect, useState } from 'react'

/** 시안의 모든 상태(방향, 화면, 보기, 연도 등)는 URL 검색어에 둬요. 프리뷰 iframe이 같은 상태를 재현할 수 있게. */
const EVENT = 'sl:urlchange'

function read(key: string): string | null {
  return new URLSearchParams(window.location.search).get(key)
}

export function setParams(next: Record<string, string | null>, mode: 'push' | 'replace' = 'push') {
  const p = new URLSearchParams(window.location.search)
  for (const [k, v] of Object.entries(next)) {
    if (v === null) p.delete(k)
    else p.set(k, v)
  }
  const url = `${window.location.pathname}?${p.toString()}`
  if (mode === 'push') window.history.pushState(null, '', url)
  else window.history.replaceState(null, '', url)
  window.dispatchEvent(new Event(EVENT))
}

export function useParam(key: string, fallback: string): [string, (v: string | null) => void] {
  const [value, setValue] = useState(() => read(key) ?? fallback)
  useEffect(() => {
    const sync = () => setValue(read(key) ?? fallback)
    window.addEventListener('popstate', sync)
    window.addEventListener(EVENT, sync)
    return () => {
      window.removeEventListener('popstate', sync)
      window.removeEventListener(EVENT, sync)
    }
  }, [key, fallback])
  const update = useCallback((v: string | null) => setParams({ [key]: v }, 'replace'), [key])
  return [value, update]
}

/** 같은 방향을 유지한 채 다른 화면으로 가는 주소. extra 는 그 화면의 검색어 (예: 통계 → 입출금 month) */
export function hrefFor(screen: string, extra: Record<string, string> = {}): string {
  const p = new URLSearchParams(window.location.search)
  const keep = new URLSearchParams()
  for (const k of ['dir', 'me', 'fixture', 'admin']) {
    const v = p.get(k)
    if (v !== null) keep.set(k, v)
  }
  keep.set('screen', screen)
  for (const [k, v] of Object.entries(extra)) keep.set(k, v)
  return `?${keep.toString()}`
}

export function navigate(screen: string, extra: Record<string, string> = {}) {
  window.history.pushState(null, '', hrefFor(screen, extra))
  window.dispatchEvent(new Event(EVENT))
  window.scrollTo(0, 0)
}
