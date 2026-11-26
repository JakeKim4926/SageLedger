import type { Member } from '../fixtures/types'

interface Props {
  member: Member
  /** 사진 주소 (has_avatar 인 회원만). 없으면 이름 첫 글자 */
  src?: string
  /** CSS 길이. 기본은 토큰 --sl-avatar-list */
  size?: string
  className?: string
}

/** 사진이 있으면 사진, 없으면 이름 첫 글자 (2.8 아바타) */
export function Avatar({ member, src, size = 'var(--sl-avatar-list)', className = '' }: Props) {
  const style = { width: size, height: size, fontSize: `calc(${size} * 0.42)` }
  if (member.has_avatar && src) {
    return (
      <img
        src={src}
        alt=""
        style={style}
        className={`shrink-0 rounded-full object-cover ring-1 ring-line ring-inset ${className}`}
      />
    )
  }
  return (
    <span
      aria-hidden="true"
      style={style}
      className={`inline-flex shrink-0 items-center justify-center rounded-full border border-line-strong bg-bg font-semibold leading-none text-fg ${className}`}
    >
      {Array.from(member.name)[0]}
    </span>
  )
}
