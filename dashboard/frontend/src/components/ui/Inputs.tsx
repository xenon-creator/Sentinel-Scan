import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react'
import { useId } from 'react'

interface PromptInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label: string
  error?: string
  hint?: ReactNode
  mono?: boolean
}

/** `$ label >` prompt-style field — used on scan/system forms. */
export function PromptInput({ label, error, hint, ...rest }: PromptInputProps) {
  const id = useId()
  return (
    <div>
      <div className="input-shell">
        <label htmlFor={id} className="text-muted whitespace-nowrap font-mono text-meta">
          <span className="text-success">$</span> {label} &gt;
        </label>
        <input id={id} className="tinput" spellCheck={false} autoComplete="off" {...rest} />
      </div>
      {error ? (
        <p className="text-crit mt-1 mb-0 text-meta font-mono" role="alert">
          error: {error}
        </p>
      ) : hint ? (
        <div className="text-muted mt-1 text-meta">{hint}</div>
      ) : null}
    </div>
  )
}

interface PromptSelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'> {
  label: string
}

export function PromptSelect({ label, ...rest }: PromptSelectProps) {
  const id = useId()
  return (
    <div className="input-shell">
      <label htmlFor={id} className="text-muted whitespace-nowrap font-mono text-meta">
        <span className="text-success">$</span> {label} &gt;
      </label>
      <select id={id} className="tinput" {...rest} />
    </div>
  )
}

type SearchInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'size'>

/** Bare search field for toolbars. */
export function SearchInput({ className, ...rest }: SearchInputProps) {
  return (
    <div className={'input-shell' + (className ? ` ${className}` : '')} style={{ maxWidth: 320 }}>
      <input className="tinput" type="search" spellCheck={false} {...rest} />
    </div>
  )
}

export default PromptInput
