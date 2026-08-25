'use client'

import { useEffect, useState } from 'react'

import AppShell from '../../components/AppShell'
import { apiFetch, type AuthUser } from '../../lib/api'

type AdminUser = {
  id: number
  email: string
  full_name?: string | null
  is_admin: boolean
  is_active: boolean
  credits_remaining: number
  plan_status: string
}

type AdminBatch = {
  id: string
  name: string
  status: string
  total_uploaded: number
  progress: number
}

type AdminPlan = {
  slug: string
  name: string
  price: number
  monthly_credits: number
  max_batch_size: number
  is_active: boolean
}

type AuditRow = {
  id: number
  action: string
  detail?: string | null
  created_at?: string | null
}

type PaymentRow = {
  id: number
  user_id: number
  user_email?: string
  plan_slug: string
  amount: number
  currency: string
  status: string
  provider: string
  raw_payload: { transfer_reference?: string; sender_name?: string; notes?: string }
  proof_available: boolean
  created_at?: string | null
}

type ErrorRow = {
  id: string
  original_number: string
  status: string
  provider_code?: string | null
  provider_response?: string | null
}

export default function AdminPage() {
  const [tab, setTab] = useState<'users' | 'plans' | 'payments' | 'errors' | 'audit'>('users')
  const [summary, setSummary] = useState({ users: 0, batches: 0, payments: 0, active_users: 0 })
  const [users, setUsers] = useState<AdminUser[]>([])
  const [batches, setBatches] = useState<AdminBatch[]>([])
  const [plans, setPlans] = useState<AdminPlan[]>([])
  const [errors, setErrors] = useState<ErrorRow[]>([])
  const [audit, setAudit] = useState<AuditRow[]>([])
  const [payments, setPayments] = useState<PaymentRow[]>([])
  const [error, setError] = useState('')
  const [amount, setAmount] = useState('500')
  const [authorized, setAuthorized] = useState(false)

  const load = async () => {
    try {
      const [summaryData, userData, batchData, planData, errorData, auditData, paymentData] = await Promise.all([
        apiFetch('/api/v1/admin/summary'),
        apiFetch<AdminUser[]>('/api/v1/admin/users'),
        apiFetch<AdminBatch[]>('/api/v1/admin/batches'),
        apiFetch<AdminPlan[]>('/api/v1/admin/plans'),
        apiFetch<ErrorRow[]>('/api/v1/admin/errors'),
        apiFetch<AuditRow[]>('/api/v1/admin/audit'),
        apiFetch<PaymentRow[]>('/api/v1/admin/payments'),
      ])
      setSummary(summaryData)
      setUsers(userData)
      setBatches(batchData)
      setPlans(planData)
      setErrors(errorData)
      setAudit(auditData)
      setPayments(paymentData)
      setError('')
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Admin access required')
    }
  }

  useEffect(() => {
    void apiFetch<AuthUser>('/api/v1/auth/me').then((user) => {
      if (user.is_admin) {
        setAuthorized(true)
        void load()
      }
    }).catch(() => null)
  }, [])

  if (!authorized) {
    return <AppShell active="admin"><section className="panel empty-panel"><h1>Checking access</h1></section></AppShell>
  }

  const grant = async (userId: number) => {
    await apiFetch(`/api/v1/admin/users/${userId}/credits`, {
      method: 'POST',
      body: JSON.stringify({ amount: Number(amount), reason: 'Manual top-up' }),
    })
    await load()
  }

  const togglePlan = async (slug: string, isActive: boolean) => {
    await apiFetch(`/api/v1/admin/plans/${slug}`, {
      method: 'PATCH',
      body: JSON.stringify({ is_active: !isActive }),
    })
    await load()
  }

  const decidePayment = async (id: number, decision: 'approve' | 'reject') => {
    await apiFetch(`/api/v1/admin/payments/${id}/${decision}`, { method: 'POST', body: JSON.stringify({}) })
    await load()
  }

  const viewProof = async (id: number) => {
    const token = localStorage.getItem('ws-access-token') || ''
    const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/v1/admin/payments/${id}/proof`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    if (!response.ok) {
      setError('Unable to open payment proof')
      return
    }
    const url = URL.createObjectURL(await response.blob())
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  return (
    <AppShell active="admin">
      <header className="dashboard-header hero-header">
        <div>
          <span className="eyebrow">Admin</span>
          <h1>Control panel</h1>
          <p className="dashboard-subcopy">Users, plans, errors, and audit logs. This screen is only for you.</p>
        </div>
      </header>

      {error ? <section className="panel error-banner">{error}</section> : null}

      <div className="overview-grid">
        <article className="metric-card"><span>Users</span><strong>{summary.users}</strong><small>{summary.active_users} active</small></article>
        <article className="metric-card"><span>Batches</span><strong>{summary.batches}</strong><small>All accounts</small></article>
        <article className="metric-card"><span>Payments</span><strong>{summary.payments}</strong><small>Stripe + demo</small></article>
        <article className="metric-card"><span>Errors</span><strong>{errors.length}</strong><small>Recent failures</small></article>
      </div>

      <div className="filter-row">
        <button className={tab === 'users' ? 'primary-btn' : 'ghost-btn'} type="button" onClick={() => setTab('users')}>Users</button>
        <button className={tab === 'plans' ? 'primary-btn' : 'ghost-btn'} type="button" onClick={() => setTab('plans')}>Plans</button>
        <button className={tab === 'payments' ? 'primary-btn' : 'ghost-btn'} type="button" onClick={() => setTab('payments')}>Payments</button>
        <button className={tab === 'errors' ? 'primary-btn' : 'ghost-btn'} type="button" onClick={() => setTab('errors')}>Errors</button>
        <button className={tab === 'audit' ? 'primary-btn' : 'ghost-btn'} type="button" onClick={() => setTab('audit')}>Audit</button>
      </div>

      {tab === 'users' ? (
        <section className="panel">
          <div className="panel-head">
            <h2>Users</h2>
            <input className="search-input" value={amount} onChange={(event) => setAmount(event.target.value)} />
          </div>
          <div className="results-table">
            <div className="table-head row results-head">
              <span>Email</span>
              <span>Credits</span>
              <span>Role</span>
              <span>Action</span>
            </div>
            {users.map((user) => (
              <div key={user.id} className="table-row row results-row">
                <span>
                  <strong>{user.email}</strong>
                  <small>{user.full_name || '—'}</small>
                </span>
                <span>{user.credits_remaining}</span>
                <span>{user.is_admin ? 'Admin' : 'User'}</span>
                <span>
                  <button className="ghost-btn small" type="button" onClick={() => void grant(user.id)}>
                    Add credits
                  </button>
                </span>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {tab === 'plans' ? (
        <section className="panel">
          <div className="panel-head">
            <h2>Plans</h2>
          </div>
          <div className="results-table">
            <div className="table-head row results-head">
              <span>Name</span>
              <span>Price</span>
              <span>Credits</span>
              <span>Status</span>
            </div>
            {plans.map((plan) => (
              <div key={plan.slug} className="table-row row results-row">
                <span>{plan.name}</span>
                <span>${plan.price}</span>
                <span>{plan.monthly_credits}</span>
                <span>
                  <button className="ghost-btn small" type="button" onClick={() => void togglePlan(plan.slug, plan.is_active)}>
                    {plan.is_active ? 'Disable' : 'Enable'}
                  </button>
                </span>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {tab === 'errors' ? (
        <section className="panel">
          <div className="panel-head">
            <h2>Errors and retries</h2>
          </div>
          <div className="results-table">
            <div className="table-head row results-head">
              <span>Number</span>
              <span>Status</span>
              <span>Code</span>
              <span>Response</span>
            </div>
            {errors.map((item) => (
              <div key={item.id} className="table-row row results-row">
                <span>{item.original_number}</span>
                <span>{item.status}</span>
                <span>{item.provider_code || '—'}</span>
                <span>{item.provider_response || '—'}</span>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {tab === 'payments' ? (
        <section className="panel">
          <div className="panel-head"><h2>Manual payment requests</h2></div>
          <div className="results-table">
            <div className="table-head row results-head"><span>User</span><span>Plan</span><span>Reference</span><span>Proof</span><span>Status</span><span>Action</span></div>
            {payments.map((payment) => <div key={payment.id} className="table-row row results-row"><span>{payment.user_email || `User #${payment.user_id}`}</span><span>{payment.plan_slug}<small>{payment.amount} {payment.currency}</small></span><span>{payment.raw_payload?.transfer_reference || '—'}</span><span>{payment.proof_available ? <button className="ghost-btn small" onClick={() => void viewProof(payment.id)}>View proof</button> : 'Not uploaded'}</span><span>{payment.status}</span><span>{payment.status === 'pending' ? <><button className="ghost-btn small" onClick={() => void decidePayment(payment.id, 'approve')}>Approve</button> <button className="ghost-btn small" onClick={() => void decidePayment(payment.id, 'reject')}>Reject</button></> : '—'}</span></div>)}
          </div>
        </section>
      ) : null}

      {tab === 'audit' ? (
        <section className="panel">
          <div className="panel-head">
            <h2>Audit log</h2>
          </div>
          <div className="results-table">
            <div className="table-head row results-head">
              <span>Action</span>
              <span>Detail</span>
              <span>When</span>
              <span>ID</span>
            </div>
            {audit.map((item) => (
              <div key={item.id} className="table-row row results-row">
                <span>{item.action}</span>
                <span>{item.detail || '—'}</span>
                <span>{item.created_at ? new Date(item.created_at).toLocaleString() : '—'}</span>
                <span>{item.id}</span>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {tab === 'users' ? (
        <section className="panel">
          <div className="panel-head">
            <h2>Recent batches</h2>
          </div>
          <div className="results-table">
            <div className="table-head row results-head">
              <span>Name</span>
              <span>Status</span>
              <span>Rows</span>
              <span>Progress</span>
            </div>
            {batches.map((batch) => (
              <div key={batch.id} className="table-row row results-row">
                <span>{batch.name}</span>
                <span>{batch.status}</span>
                <span>{batch.total_uploaded}</span>
                <span>{batch.progress}%</span>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </AppShell>
  )
}
