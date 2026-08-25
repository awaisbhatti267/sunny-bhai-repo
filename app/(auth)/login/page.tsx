'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { FormEvent, Suspense, useEffect, useState } from 'react'

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

function LoginForm() {
  const router = useRouter()
  const params = useSearchParams()
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [theme, setTheme] = useState<'dark' | 'light'>('dark')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [company, setCompany] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [verificationSent, setVerificationSent] = useState(false)

  useEffect(() => {
    const savedTheme = localStorage.getItem('ws-theme') as 'dark' | 'light' | null
    const preferredTheme = savedTheme ?? 'light'
    setTheme(preferredTheme)
    document.body.dataset.theme = preferredTheme
    if (params.get('error') === 'google') {
      setError('Google login failed or is not configured yet.')
    }
  }, [params])

  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark'
    setTheme(nextTheme)
    document.body.dataset.theme = nextTheme
    localStorage.setItem('ws-theme', nextTheme)
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setVerificationSent(false)
    setIsSubmitting(true)

    if (mode === 'signup' && password !== confirmPassword) {
      setError('Passwords do not match.')
      setIsSubmitting(false)
      return
    }

    try {
      const endpoint = mode === 'login' ? '/api/v1/auth/login' : '/api/v1/auth/signup'
      const payload =
        mode === 'login'
          ? { email, password }
          : { email, password, full_name: fullName || company || 'New user', company }

      try {
        const response = await fetch(`${API_BASE_URL}${endpoint}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })

        const data = await response.json().catch(() => ({}))

        if (!response.ok) {
          throw new Error(data.detail || 'Authentication failed')
        }

        localStorage.setItem('ws-access-token', data.access_token || '')
        localStorage.setItem('ws-current-user', JSON.stringify(data.user || {}))
        if (data.verification_required) {
          setVerificationSent(true)
          return
        }
        } catch (submitError) {
          const message = submitError instanceof Error ? submitError.message : 'Authentication failed'
          if (message === 'Failed to fetch' || message === 'NetworkError when attempting to fetch resource.') {
            throw new Error('Cannot reach the API. Start the backend on http://127.0.0.1:8000 and retry.')
          }
          throw new Error(message)
        }

      router.push('/dashboard')
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Something went wrong')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <button
        type="button"
        className="theme-toggle"
        onClick={toggleTheme}
        aria-label="Toggle dark and light mode"
      >
        {theme === 'dark' ? '☀️' : '🌙'}
      </button>

      <div className="auth-shell">
        <aside className="auth-visual">
          <div className="brand-row">
            <div className="brand-mark">W</div>
            <span>WhatsApp Status Pro</span>
          </div>

          <div className="auth-panel">
            <span className="eyebrow light">Verified workflow</span>
            <h1>Verify contacts with confidence.</h1>
            <p>
              Process batches, monitor status, and keep every result audit-ready.
            </p>

            <ul>
              <li>Plan-based numbers per batch</li>
              <li>Live progress tracking</li>
              <li>Smart export and reporting</li>
            </ul>
          </div>
        </aside>

        <section className="auth-card">
          <div className="tab-toggle">
            <button
              className={mode === 'login' ? 'active' : ''}
              onClick={() => setMode('login')}
              type="button"
            >
              Log in
            </button>
            <button
              className={mode === 'signup' ? 'active' : ''}
              onClick={() => setMode('signup')}
              type="button"
            >
              Sign up
            </button>
          </div>

          <div className="form-header">
            <h2>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h2>
            <p>
              {mode === 'login'
                ? 'Sign in to access your batches and reports.'
                : 'Start verifying your contact lists in minutes.'}
            </p>
          </div>

          <form className="auth-form" onSubmit={handleSubmit}>
            {mode === 'signup' && (
              <div className="field-group">
                <label htmlFor="fullName">Full name</label>
                <input
                  id="fullName"
                  type="text"
                  placeholder="John Smith"
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                />
              </div>
            )}

            <div className="field-group">
              <label htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                placeholder="you@company.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </div>

            <div className="field-group">
              <label htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </div>

            {mode === 'signup' && (
              <div className="field-group">
                <label htmlFor="confirmPassword">Confirm password</label>
                <input
                  id="confirmPassword"
                  type="password"
                  placeholder="Repeat your password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  required
                  minLength={6}
                />
              </div>
            )}

            {mode === 'signup' && (
              <div className="field-group">
                <label htmlFor="company">Company</label>
                <input
                  id="company"
                  type="text"
                  placeholder="Acme Ltd."
                  value={company}
                  onChange={(event) => setCompany(event.target.value)}
                />
              </div>
            )}

            {mode === 'login' ? (
              <Link href="/forgot-password" className="link-btn">
                Forgot password?
              </Link>
            ) : null}

            {error ? <div className="error-banner">{error}</div> : null}
            {verificationSent ? <div className="success-banner">Account created. Check your email and click the verification link before signing in.</div> : null}

            <button type="submit" className="primary-btn auth-submit" disabled={isSubmitting}>
              {isSubmitting ? 'Please wait...' : mode === 'login' ? 'Log in' : 'Create account'}
            </button>
          </form>

          <button
            type="button"
            className="ghost-btn auth-submit"
            onClick={async () => {
              setError('')
              try {
                const response = await fetch(`${API_BASE_URL}/api/v1/auth/google/url`)
                const data = await response.json().catch(() => ({}))
                if (!response.ok) {
                  throw new Error(data.detail || 'Google login is not configured yet')
                }
                window.location.href = data.url
              } catch (googleError) {
                setError(googleError instanceof Error ? googleError.message : 'Google login failed')
              }
            }}
          >
            Continue with Google
          </button>

          <div className="auth-footer">
            <span>{mode === 'login' ? 'Need an account?' : 'Already a member?'}</span>
            <button
              type="button"
              className="link-btn"
              onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}
            >
              {mode === 'login' ? 'Sign up' : 'Log in'}
            </button>
          </div>
        </section>
      </div>
    </main>
  )
}

export default function LoginPage() {
  return (
    <Suspense fallback={<main className="auth-page">Loading...</main>}>
      <LoginForm />
    </Suspense>
  )
}
