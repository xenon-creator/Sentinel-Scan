import { useState } from 'react'
import { setToken } from '../api/client'
import { useLogin, useRegister } from '../api/hooks'
import Panel from '../components/ui/Panel'
import { PromptInput } from '../components/ui/Inputs'
import { TextButton } from '../components/ui/Buttons'
import { ErrorLine } from '../components/ui/Feedback'
import { ShieldCheck } from 'lucide-react'

interface LoginPageProps {
  onAuthenticated: (token: string) => void
}

/**
 * Login / register gate for /app. The core API requires a bearer token
 * for scans, findings and assets — there is no bypass and no demo mode.
 */
export default function LoginPage({ onAuthenticated }: LoginPageProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [formError, setFormError] = useState<string | null>(null)

  const login = useLogin()
  const register = useRegister()
  const pending = login.isPending || register.isPending

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)
    if (!email.trim() || !password) {
      setFormError('email and password are required')
      return
    }
    try {
      const res =
        mode === 'login'
          ? await login.mutateAsync({ email: email.trim(), password })
          : await register.mutateAsync({ email: email.trim(), password, name: name.trim() })
      setToken(res.access_token)
      onAuthenticated(res.access_token)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : String(err))
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="mb-3 flex items-center gap-2">
          <ShieldCheck size={16} style={{ color: 'var(--accent-hover)' }} aria-hidden />
          <span className="font-sans font-bold tracking-[0.18em] text-body">
            SENTINEL<span style={{ color: 'var(--accent-hover)' }}>-SCAN</span>
          </span>
          <span className="font-mono text-muted text-meta">
            <span className="text-success">sentinel@scan</span>:~$ auth
          </span>
          <span className="cursor" aria-hidden />
        </div>
        <Panel title={mode === 'login' ? 'authenticate' : 'create account'}>
          <form onSubmit={submit} className="p-4 pt-3 space-y-3">
            <PromptInput
              label="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              disabled={pending}
              required
            />
            <PromptInput
              label="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="********"
              disabled={pending}
              required
            />
            {mode === 'register' && (
              <PromptInput
                label="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="optional"
                disabled={pending}
              />
            )}
            {formError && <ErrorLine error={{ message: formError }} />}
            <div className="flex gap-2 pt-1">
              <TextButton
                label={pending ? 'working…' : mode === 'login' ? 'login' : 'register'}
                variant="primary"
                type="submit"
                disabled={pending}
              />
              <TextButton
                label={mode === 'login' ? 'need an account?' : 'have an account?'}
                onClick={() => {
                  setMode(mode === 'login' ? 'register' : 'login')
                  setFormError(null)
                }}
              />
            </div>
            {mode === 'register' && (
              <p className="text-muted font-sans text-meta m-0">
                new accounts get the viewer role — register once, log in, and every
                scan below runs with this session.
              </p>
            )}
          </form>
        </Panel>
        <p className="font-sans text-meta text-muted mt-4 text-center">
          <button type="button" className="tlink" onClick={() => (window.location.href = '/')}>
            back to the landing page
          </button>
        </p>
      </div>
    </main>
  )
}
