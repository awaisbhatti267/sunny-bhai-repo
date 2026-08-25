'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useState } from 'react'

import AppShell from '../../../components/AppShell'
import { apiFetch } from '../../../lib/api'

function SuccessBody() {
  const router = useRouter()
  const params = useSearchParams()
  const [message, setMessage] = useState('Confirming your payment...')
  const [error, setError] = useState('')

  useEffect(() => {
    const run = async () => {
      try {
        const demo = params.get('demo')
        const plan = params.get('plan')
        const sessionId = params.get('session_id')
        if (demo && plan) {
          await apiFetch('/api/v1/billing/checkout/demo-complete', {
            method: 'POST',
            body: JSON.stringify({ plan_slug: plan }),
          })
          setMessage('Plan activated. Stripe keys are not connected yet, so this was a demo checkout.')
        } else if (sessionId) {
          await apiFetch(`/api/v1/billing/checkout/session/${sessionId}`)
          setMessage('Payment received. Your credits are ready.')
        } else {
          setMessage('No payment session was found.')
        }
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : 'Could not confirm payment')
      }
    }
    void run()
  }, [params])

  return (
    <AppShell active="credits">
      <section className="panel">
        <span className="eyebrow">Billing</span>
        <h1>Payment status</h1>
        <p className="dashboard-subcopy">{error || message}</p>
        <div className="header-actions">
          <Link href="/credits" className="ghost-btn">Back to credits</Link>
          <button className="primary-btn" type="button" onClick={() => router.push('/batches/new')}>
            Start a batch
          </button>
        </div>
      </section>
    </AppShell>
  )
}

export default function CreditSuccessPage() {
  return (
    <Suspense fallback={<AppShell active="credits"><section className="panel">Loading payment status...</section></AppShell>}>
      <SuccessBody />
    </Suspense>
  )
}
