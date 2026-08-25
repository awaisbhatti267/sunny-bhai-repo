'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { FormEvent, Suspense, useState } from 'react'

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

function ResetForm() {
  const router = useRouter()
  const params = useSearchParams()
  const token = params.get('token') || ''
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [working, setWorking] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setWorking(true)
    setError('')
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(data.detail || 'Reset failed')
      }
      router.push('/login')
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Reset failed')
    } finally {
      setWorking(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="form-header">
          <h2>Set a new password</h2>
          <p>Choose a password with at least 6 characters.</p>
        </div>
        <form className="auth-form" onSubmit={submit}>
          <div className="field-group">
            <label htmlFor="password">New password</label>
            <input id="password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} required minLength={6} />
          </div>
          {error ? <div className="error-banner">{error}</div> : null}
          <button type="submit" className="primary-btn auth-submit" disabled={working || !token}>
            {working ? 'Saving...' : 'Save password'}
          </button>
        </form>
        <div className="auth-footer">
          <Link href="/login" className="link-btn">Back to login</Link>
        </div>
      </section>
    </main>
  )
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<main className="auth-page">Loading...</main>}>
      <ResetForm />
    </Suspense>
  )
}
