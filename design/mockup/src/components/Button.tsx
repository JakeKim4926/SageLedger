import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Icon, type IconName } from './Icon'

type Variant = 'primary' | 'secondary' | 'text' | 'quiet'

const VARIANT: Record<Variant, string> = {
  primary:
    'bg-ink text-on-ink hover:bg-ink-hover active:bg-ink-press disabled:bg-bg disabled:text-fg-subtle disabled:ring-1 disabled:ring-inset disabled:ring-line',
  secondary:
    'border border-line-strong bg-bg text-fg hover:border-ink active:border-ink-press active:text-ink-press disabled:border-line disabled:text-fg-subtle',
  text: 'text-gold hover:underline underline-offset-4 active:text-fg disabled:text-fg-subtle px-1',
  quiet: 'text-fg-muted hover:text-fg hover:underline underline-offset-4 active:text-ink-press disabled:text-fg-subtle px-2',
}

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  icon?: IconName
  children: ReactNode
}

export function Button({ variant = 'secondary', icon, children, className = '', ...rest }: Props) {
  return (
    <button
      type="button"
      {...rest}
      className={`inline-flex min-h-(--sl-touch) items-center justify-center gap-2 rounded-md px-4 text-body font-semibold transition-colors duration-(--sl-duration) ${VARIANT[variant]} ${className}`}
    >
      {icon && <Icon name={icon} size={18} />}
      {children}
    </button>
  )
}
