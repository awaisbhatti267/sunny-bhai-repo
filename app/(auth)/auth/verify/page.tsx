'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useState } from 'react'

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

function VerifyBody() {
  const params = useSearchParams()
  const [message, setMessage] = useState('Verifying your email...')
  const [error, setError] = useState('')

  useEffect(() => {
    const token = params.get('token')
    if (!token) {
      setError('Verification link is missing.')
      return
    }
    fetch(`${API_BASE_URL}/api/v1/auth/verify-email?token=${encodeURIComponent(token)}`)
      .then(async (response) => {
        const data = await response.json().catch(() => ({}))
        if (!response.ok) throw new Error(data.detail || 'Verification failed')
        setMessage(data.message || 'Email verified. You can now sign in.')
      })
      .catch((verificationError) => setError(verificationError instanceof Error ? verificationError.message : 'Verification failed'))
  }, [params])

  return (
    <main className="auth-page">
      <section className="auth-card">
        <span className="eyebrow">Email verification</span>
        <h1>{error || message}</h1>
        <Link href="/login" className="primary-btn">Go to login</Link>
      </section>
    </main>
  )
}

export default function VerifyPage() {
  return <Suspense fallback={<main className="auth-page">Verifying...</main>}><VerifyBody /></Suspense>
}