import { useState } from "react";

export interface AvatarProps {
  name: string;
  /** 사진 주소 (사진이 있는 회원만). 없거나 못 불러오면 이름 첫 글자 */
  src?: string;
  /** CSS 길이. 기본은 토큰 --sl-avatar-list */
  size?: string;
  className?: string;
}

/** 아바타: 사진, 없으면 이름 첫 글자 (design/mockup/src/components/Avatar.tsx, spec 6장 기본 아바타) */
export function Avatar({ name, src, size = "var(--sl-avatar-list)", className = "" }: AvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null); // 못 불러온 주소만 기억 (다른 회원 사진은 다시 시도)
  const style = { width: size, height: size, fontSize: `calc(${size} * 0.42)` };
  if (src && src !== failedSrc) {
    return (
      <img
        src={src}
        alt=""
        style={style}
        onError={() => setFailedSrc(src)}
        className={`shrink-0 rounded-full object-cover ring-1 ring-line ring-inset ${className}`}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      style={style}
      className={`inline-flex shrink-0 items-center justify-center rounded-full border border-line-strong bg-bg leading-none font-semibold text-fg ${className}`}
    >
      {Array.from(name)[0]}
    </span>
  );
}
