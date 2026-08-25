'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'

import AppShell from '../../components/AppShell'

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

type Plan = {
  slug: string
  name: string
  description?: string | null
  price: number
  monthly_credits: number
  max_batch_size: number
  featured: boolean
  is_active: boolean
}

type CreditsState = {
  current_plan: Plan | null
  subscription: {
    plan: Plan
    status: string
    monthly_credits: number
    credits_used: number
    credits_remaining: number
    renews_at: string | null
  } | null
  available_credits: number
  used_credits: number
}

export default function CreditsPage() {
  const [plans, setPlans] = useState<Plan[]>([])
  const [state, setState] = useState<CreditsState | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [workingPlan, setWorkingPlan] = useState<string | null>(null)
  const [token, setToken] = useState('')
  const [manualPlan, setManualPlan] = useState<Plan | null>(null)
  const [transferReference, setTransferReference] = useState('')
  const [manualMessage, setManualMessage] = useState('')
  const [proofFile, setProofFile] = useState<File | null>(null)
  const [bankDetails, setBankDetails] = useState<{ bank_name: string; account_name: string; account_number: string; iban: string; instructions: string } | null>(null)

  useEffect(() => {
    setToken(localStorage.getItem('ws-access-token') || '')
  }, [])

  const loadData = async () => {
    if (!token) {
      return
    }

    setLoading(true)
    setError('')

    try {
      const [plansRes, creditsRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/v1/billing/plans`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API_BASE_URL}/api/v1/billing/me`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ])

      const plansData = await plansRes.json().catch(() => [])
      const creditsData = await creditsRes.json().catch(() => null)

      if (!plansRes.ok) {
        throw new Error(plansData.detail || 'Unable to load plans')
      }

      if (!creditsRes.ok) {
        throw new Error(creditsData?.detail || 'Unable to load billing data')
      }

      setPlans(plansData)
      setState(creditsData)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load billing data')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!token) {
      setLoading(false)
      setError('Please sign in first.')
      return
    }

    void loadData()
  }, [token])

  const currentPlan = state?.current_plan
  const remaining = state?.available_credits ?? 0
  const used = state?.used_credits ?? 0

  const metrics = useMemo(
    () => [
      { label: 'Plan', value: currentPlan?.name ?? 'No plan' },
      { label: 'Monthly limit', value: currentPlan ? currentPlan.monthly_credits.toLocaleString() : '0' },
      { label: 'Credits used', value: used.toLocaleString() },
      { label: 'Remaining', value: remaining.toLocaleString() },
    ],
    [currentPlan, remaining, used],
  )

  const purchasePlan = async (slug: string) => {
    if (!token) {
      setError('Please sign in first.')
      return
    }

    setWorkingPlan(slug)
    setError('')

    try {
      const selectedPlan = plans.find((plan) => plan.slug === slug)
      if (!selectedPlan) throw new Error('Plan not found')
      if (selectedPlan.price <= 0) {
        const response = await fetch(`${API_BASE_URL}/api/v1/billing/checkout`, {
          method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ plan_slug: slug }),
        })
        const data = await response.json().catch(() => ({}))
        if (!response.ok) throw new Error(data.detail || 'Plan activation failed')
        await loadData()
        return
      }
      setManualPlan(selectedPlan)
      const details = await fetch(`${API_BASE_URL}/api/v1/billing/manual-payment/details/${selectedPlan.slug}`, { headers: { Authorization: `Bearer ${token}` } })
      const detailsData = await details.json().catch(() => ({}))
      if (!details.ok) throw new Error(detailsData.detail || 'Unable to load bank details')
      setBankDetails(detailsData)
      setManualMessage('')
    } catch (purchaseError) {
      setError(purchaseError instanceof Error ? purchaseError.message : 'Checkout failed')
    } finally {
      setWorkingPlan(null)
    }
  }

  const submitManualPayment = async () => {
    if (!manualPlan || !token) return
    setWorkingPlan(manualPlan.slug)
    setError('')
    try {
      const form = new FormData()
      form.append('plan_slug', manualPlan.slug)
      form.append('transfer_reference', transferReference)
      if (proofFile) form.append('proof', proofFile)
      const response = await fetch(`${API_BASE_URL}/api/v1/billing/manual-payment`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(data.detail || 'Payment request failed')
      }
      setManualMessage(`Payment request #${data.payment_id} submitted. Admin approval is pending.`)
      setTransferReference('')
      setProofFile(null)
    } catch (paymentError) {
      setError(paymentError instanceof Error ? paymentError.message : 'Payment request failed')
    } finally {
      setWorkingPlan(null)
    }
  }

  return (
    <AppShell active="credits">
      <header className="dashboard-header hero-header">
        <div>
          <span className="eyebrow">Billing</span>
          <h1>Credits and usage</h1>
          <p className="dashboard-subcopy">Choose a plan. Payment is processed with Stripe.</p>
        </div>
        <div className="header-actions">
          <Link href="/batches/new" className="ghost-btn">
            Start batch
          </Link>
          <button className="primary-btn" onClick={() => void loadData()} disabled={loading}>
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </header>

      {error ? <section className="panel error-banner">{error}</section> : null}
      {manualPlan ? (
        <section className="panel">
          <div className="panel-head"><h2>Bank transfer: {manualPlan.name}</h2></div>
          <p>Send ${manualPlan.price} USD to the bank account configured by the administrator, then submit your transfer reference.</p>
          <div className="settings-list">
            <div className="settings-row"><span>Bank</span><strong>{bankDetails?.bank_name || 'Loading...'}</strong></div>
            <div className="settings-row"><span>Account name</span><strong>{bankDetails?.account_name || 'Loading...'}</strong></div>
            <div className="settings-row"><span>Account number</span><strong>{bankDetails?.account_number || 'Loading...'}</strong></div>
            {bankDetails?.iban ? <div className="settings-row"><span>IBAN</span><strong>{bankDetails.iban}</strong></div> : null}
            <p>{bankDetails?.instructions}</p>
          </div>
          <input value={transferReference} onChange={(event) => setTransferReference(event.target.value)} placeholder="Transfer reference / transaction ID" />
          <label className="field-group"><span>Payment proof screenshot</span><input type="file" accept="image/png,image/jpeg,image/webp,application/pdf" onChange={(event) => setProofFile(event.target.files?.[0] || null)} /></label>
          <div className="header-actions"><button className="primary-btn" onClick={() => void submitManualPayment()} disabled={!transferReference.trim() || workingPlan === manualPlan.slug}>Submit payment request</button><button className="ghost-btn" onClick={() => setManualPlan(null)}>Cancel</button></div>
          {manualMessage ? <p className="dashboard-subcopy">{manualMessage}</p> : null}
        </section>
      ) : null}

      <div className="overview-grid">
        {metrics.map((item) => (
          <article key={item.label} className="metric-card">
            <span>{item.label}</span>
            <strong>{item.value}</strong>
            <small>{item.label === 'Plan' ? 'Stored in database' : 'Live billing data'}</small>
          </article>
        ))}
      </div>

      <section className="panel">
        <div className="panel-head">
          <h2>Available plans</h2>
          <span className="muted-label">Pay securely with Stripe</span>
        </div>

        <div className="pricing-grid">
          {plans.map((plan) => (
            <article key={plan.slug} className={`price-card ${plan.featured ? 'featured' : ''}`}>
              <div className="plan-name-row">
                <h3>{plan.name}</h3>
                {plan.featured && <span className="popular-tag">Most popular</span>}
              </div>
              <div className="price">{plan.price === 0 ? (plan.slug === 'trial' ? 'Free' : 'Custom') : `$${plan.price}`}</div>
              <p>{plan.description}</p>
              <ul>
                <li>{plan.monthly_credits.toLocaleString()} credits / month</li>
                <li>{plan.max_batch_size.toLocaleString()} numbers per batch</li>
                <li>Database-backed subscription</li>
                <li>Export and batch tracking</li>
              </ul>
              <button
                className={plan.featured ? 'primary-btn' : 'ghost-btn'}
                onClick={() => void purchasePlan(plan.slug)}
                disabled={loading || workingPlan === plan.slug}
              >
                {workingPlan === plan.slug ? 'Redirecting...' : plan.slug === currentPlan?.slug ? 'Current plan' : plan.price === 0 ? 'Activate free plan' : plan.slug === 'enterprise' ? 'Contact sales' : 'Pay with Stripe'}
              </button>
            </article>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>Subscription</h2>
          <span className="muted-label">Backend data</span>
        </div>

        {state?.subscription ? (
          <div className="ledger-list">
            <div className="ledger-row">
              <div>
                <strong>{state.subscription.plan.name}</strong>
                <small>Status: {state.subscription.status}</small>
              </div>
              <div className="ledger-amount success">{state.subscription.credits_remaining.toLocaleString()} remaining</div>
            </div>
            <div className="ledger-row">
              <div>
                <strong>Credits used</strong>
                <small>Current billing cycle</small>
              </div>
              <div className="ledger-amount">{state.subscription.credits_used.toLocaleString()}</div>
            </div>
          </div>
        ) : (
          <p className="dashboard-subcopy">No active subscription yet.</p>
        )}
      </section>
    </AppShell>
  )
}
