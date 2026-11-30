import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react'
import { useId } from 'react'

interface PromptInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label: string
  error?: string
  hint?: ReactNode
}

/** Shell-prompt style field: `$ label >` followed by a borderless input. */
export function PromptInput({ label, error, hint, ...rest }: PromptInputProps) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="flex items-center gap-2 w-full">
        <span className="text-muted whitespace-nowrap">
          <span className="text-ok">$</span> {label} &gt;
        </span>
        <input id={id} className="tinput" spellCheck={false} autoComplete="off" {...rest} />
      </label>
      {error ? (
        <p className="text-crit mt-1" role="alert">
          error: {error}
        </p>
      ) : hint ? (
        <div className="text-muted mt-1">{hint}</div>
      ) : null}
    </div>
  )
}

interface PromptSelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'> {
  label: string
}

/** Same prompt styling for a `<select>`. */
export function PromptSelect({ label, ...rest }: PromptSelectProps) {
  const id = useId()
  return (
    <label htmlFor={id} className="flex items-center gap-2 w-full">
      <span className="text-muted whitespace-nowrap">
        <span className="text-ok">$</span> {label} &gt;
      </span>
      <select id={id} className="tinput" {...rest} />
    </label>
  )
}

export default PromptInput
