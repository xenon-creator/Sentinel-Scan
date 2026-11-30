import type { ButtonHTMLAttributes, ReactNode } from 'react'

interface TextButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string
  variant?: 'default' | 'primary' | 'danger'
  children?: ReactNode
}

/** Text button rendered as `[ label ]` — no chrome, no icons. */
export function TextButton({
  label,
  variant = 'default',
  className,
  ...rest
}: TextButtonProps) {
  const variantClass =
    variant === 'primary' ? 'primary' : variant === 'danger' ? 'danger' : ''
  return (
    <button
      type="button"
      className={`tbtn${variantClass ? ` ${variantClass}` : ''}${className ? ` ${className}` : ''}`}
      {...rest}
    >
      {'['}&nbsp;{label}&nbsp;{']'}
    </button>
  )
}

export default TextButton
