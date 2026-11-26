import { useId, useState, type InputHTMLAttributes } from 'react'
import { useCopy } from '../lib/direction'
import { Icon } from './Icon'

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string
  /** 화면 읽기 전용 라벨 (S1처럼 안내 문장이 라벨 역할을 할 때) */
  hideLabel?: boolean
  password?: boolean
  error?: string
  hint?: string
  /** 목록 페이지용 상태 재현 */
  force?: 'focus'
}

/** 입력칸: 기본 / 포커스 / 오류 / 비활성 (01-color.md 2.2) */
export function TextField({ label, hideLabel, password, error, hint, force, disabled, className = '', ...rest }: Props) {
  const c = useCopy()
  const id = useId()
  const [show, setShow] = useState(false)
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined
  const border = error ? 'border-warn' : force === 'focus' ? 'border-ink' : 'border-control focus-within:border-ink'
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'text-caption font-semibold text-fg-muted'}>
        {label}
      </label>
      <div
        className={`flex min-h-(--sl-touch) items-center rounded-md border bg-bg transition-colors duration-(--sl-duration) ${border} ${
          disabled ? 'border-line text-fg-subtle' : ''
        }`}
      >
        <input
          id={id}
          type={password && !show ? 'password' : 'text'}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className="h-(--sl-touch) min-w-0 flex-1 bg-transparent px-3.5 text-input text-fg outline-none placeholder:text-fg-muted disabled:text-fg-subtle"
          {...rest}
        />
        {password && (
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            disabled={disabled}
            aria-label={show ? c.field.hide : c.field.show}
            aria-pressed={show}
            className="inline-flex size-(--sl-touch) shrink-0 items-center justify-center text-fg-muted hover:text-fg disabled:text-fg-subtle"
          >
            <Icon name={show ? 'eye-off' : 'eye'} size={20} />
          </button>
        )}
      </div>
      {error ? (
        <p id={`${id}-error`} className="flex items-center gap-1.5 text-caption font-semibold text-warn">
          <Icon name="alert" size={16} />
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="text-caption text-fg-muted">
            {hint}
          </p>
        )
      )}
    </div>
  )
}
