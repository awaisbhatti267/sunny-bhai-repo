'use client'

import Link from 'next/link'
import { FormEvent, useState } from 'react'

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [resetUrl, setResetUrl] = useState('')
  const [error, setError] = useState('')
  const [working, setWorking] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setWorking(true)
    setError('')
    setMessage('')
    setResetUrl('')
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(data.detail || 'Unable to start reset')
      }
      setMessage(data.message || 'Check your email for a reset link.')
      if (data.reset_url) {
        setResetUrl(data.reset_url)
      }
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to start reset')
    } finally {
      setWorking(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="form-header">
          <h2>Reset password</h2>
          <p>Enter your account email. If SMTP is not set, a local link will appear here.</p>
        </div>
        <form className="auth-form" onSubmit={submit}>
          <div className="field-group">
            <label htmlFor="email">Email</label>
            <input id="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
          </div>
          {error ? <div className="error-banner">{error}</div> : null}
          {message ? <p className="dashboard-subcopy">{message}</p> : null}
          {resetUrl ? (
            <Link href={resetUrl} className="primary-btn auth-submit">
              Open reset link
            </Link>
          ) : null}
          <button type="submit" className="primary-btn auth-submit" disabled={working}>
            {working ? 'Sending...' : 'Send reset link'}
          </button>
        </form>
        <div className="auth-footer">
          <Link href="/login" className="link-btn">Back to login</Link>
        </div>
      </section>
    </main>
  )
}
