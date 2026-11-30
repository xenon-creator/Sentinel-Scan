import type { ButtonHTMLAttributes, ReactNode } from 'react'
import type { AnchorHTMLAttributes } from 'react'

type Variant = 'default' | 'primary' | 'danger' | 'ghost'
type Size = 'md' | 'sm'

interface VariantProps {
  label: ReactNode
  variant?: Variant
  size?: Size
}

function classes(variant: Variant, size: Size): string {
  const v = variant === 'default' ? '' : ` ${variant}`
  const s = size === 'sm' ? ' sm' : ''
  return `btn${v}${s}`
}

interface TextButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps {}

/** Standard action button with hover lift + glow ring, press scale 0.98. */
export function TextButton({ label, variant = 'default', size = 'md', className, ...rest }: TextButtonProps) {
  return (
    <button type="button" className={classes(variant, size) + (className ? ` ${className}` : '')} {...rest}>
      {label}
    </button>
  )
}

interface LinkButtonProps extends AnchorHTMLAttributes<HTMLAnchorElement>, VariantProps {}

/** Same look for real `<a>` actions (downloads). */
export function LinkButton({ label, variant = 'default', size = 'md', className, ...rest }: LinkButtonProps) {
  return <a className={classes(variant, size) + (className ? ` ${className}` : '')} {...rest}>{label}</a>
}

export default TextButton
