'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useState } from 'react'

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

function CallbackBody() {
  const router = useRouter()
  const params = useSearchParams()
  const [error, setError] = useState('')

  useEffect(() => {
    const run = async () => {
      const token = params.get('access_token')
      if (!token) {
        setError('Google login did not return a session.')
        return
      }
      localStorage.setItem('ws-access-token', token)
      try {
        const response = await fetch(`${API_BASE_URL}/api/v1/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        const user = await response.json().catch(() => ({}))
        localStorage.setItem('ws-current-user', JSON.stringify(user))
        router.replace('/dashboard')
      } catch {
        setError('Could not finish Google login.')
      }
    }
    void run()
  }, [params, router])

  return (
    <main className="auth-page">
      <section className="auth-card">
        <h2>{error || 'Signing you in...'}</h2>
      </section>
    </main>
  )
}

export default function AuthCallbackPage() {
  return (
    <Suspense fallback={<main className="auth-page">Loading...</main>}>
      <CallbackBody />
    </Suspense>
  )
}
