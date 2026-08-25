'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'

import AppShell from '../../components/AppShell'
import { apiFetch, getProviders, type BatchRecord, type ResultRow, type ProvidersResponse } from '../../lib/api'

const statusClass: Record<string, string> = {
  queued: 'warning',
  processing: 'info',
  completed: 'success',
  failed: 'danger',
  WHATSAPP_AVAILABLE: 'success',
  WHATSAPP_NOT_AVAILABLE: 'muted',
  INVALID_NUMBER: 'danger',
  DUPLICATE: 'warning',
  PENDING: 'info',
  RETRY: 'warning',
  UNKNOWN: 'muted',
  ERROR: 'danger',
}

type SummaryResponse = {
  metrics: {
    uploaded: number
    valid: number
    duplicates: number
    processed: number
    available: number
    not_available: number
    pending: number
    errors: number
    remaining_credits: number
    used_credits: number
    batch_count: number
    average_progress: number
  }
  batches: BatchRecord[]
  latest_results: ResultRow[]
  chart: number[]
}

export default function DashboardPage() {
  const [summary, setSummary] = useState<SummaryResponse | null>(null)
  const [providers, setProviders] = useState<ProvidersResponse | null>(null)
  const [error, setError] = useState('')

  const load = async () => {
    try {
      const summaryData = await apiFetch<SummaryResponse>('/api/v1/dashboard/summary')
      setSummary(summaryData)
      const providerData = await getProviders()
      setProviders(providerData)
      setError('')
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load dashboard')
    }
  }

  useEffect(() => {
    void load()
    const timer = window.setInterval(() => void load(), 4000)
    return () => window.clearInterval(timer)
  }, [])

  if (!summary) {
    return (
      <AppShell active="overview">
        <section className="panel empty-panel">
          <span className="eyebrow">Loading</span>
          <h1>Preparing your dashboard</h1>
          <p>{error || 'Loading your batches, credits, and recent results.'}</p>
        </section>
      </AppShell>
    )
  }

  const metrics = summary.metrics
  const chartValues = summary.chart.length ? summary.chart : [18, 32, 44, 58, 62, 70, 81]

  return (
    <AppShell active="overview">
      <header className="dashboard-header hero-header">
        <div>
          <span className="eyebrow">Live dashboard</span>
          <h1>Operations overview</h1>
          <p className="dashboard-subcopy">
            Track uploads, credits, and verification results in one place.
          </p>
        </div>
        <div className="header-actions">
          <Link href="/results" className="ghost-btn">Export view</Link>
          <Link href="/batches/new" className="primary-btn">New batch</Link>
        </div>
      </header>

      {error ? <section className="panel error-banner">{error}</section> : null}

      <div className="overview-grid">
        <article className="metric-card">
          <span>Total uploaded</span>
          <strong>{metrics.uploaded.toLocaleString()}</strong>
          <small>Across all batches</small>
        </article>
        <article className="metric-card">
          <span>Processed</span>
          <strong>{metrics.processed.toLocaleString()}</strong>
          <small>{metrics.valid.toLocaleString()} valid numbers</small>
        </article>
        <article className="metric-card">
          <span>Available</span>
          <strong>{metrics.available.toLocaleString()}</strong>
          <small>On WhatsApp</small>
        </article>
        <article className="metric-card">
          <span>Not available</span>
          <strong>{metrics.not_available.toLocaleString()}</strong>
          <small>Not on WhatsApp</small>
        </article>
        <article className="metric-card">
          <span>Pending</span>
          <strong>{metrics.pending.toLocaleString()}</strong>
          <small>Still in queue</small>
        </article>
        <article className="metric-card">
          <span>Errors</span>
          <strong>{metrics.errors.toLocaleString()}</strong>
          <small>{metrics.duplicates.toLocaleString()} duplicates</small>
        </article>
        <article className="metric-card">
          <span>Credits left</span>
          <strong>{metrics.remaining_credits.toLocaleString()}</strong>
          <small>{metrics.used_credits.toLocaleString()} used</small>
        </article>
        <article className="metric-card">
          <span>Batches</span>
          <strong>{metrics.batch_count.toLocaleString()}</strong>
          <small>{metrics.average_progress}% average progress</small>
        </article>
      </div>

      <div className="content-grid">
        <section className="panel panel-large">
          <div className="panel-head">
            <h2>Batch performance</h2>
            <Link href="/batches" className="ghost-btn small">Batch history</Link>
          </div>
          <div className="chart-bars" aria-label="batch performance chart">
            {chartValues.map((value, index) => (
              <div key={`${value}-${index}`} className="bar-group">
                <span className="bar" style={{ height: `${value}%` }} />
                <small>{['M', 'T', 'W', 'T', 'F', 'S', 'S'][index]}</small>
              </div>
            ))}
          </div>
        </section>

        <section className="panel panel-small">
          <div className="panel-head">
            <h2>Service status</h2>
          </div>
          <div className="provider-list">
            <div className="provider-row">
              <div>
                <strong>Verification engine</strong>
                <small>Checking numbers and updating results</small>
              </div>
              <div className={`status-badge ${providers?.providers[0]?.status === 'healthy' ? 'success' : 'warning'}`}>
                {providers?.providers[0]?.status || 'Checking'}
              </div>
            </div>
            <div className="provider-row">
              <div>
                <strong>Export</strong>
                <small>{providers?.note || 'CSV download is available for completed batches'}</small>
              </div>
              <div className="status-badge success">Ready</div>
            </div>
          </div>
        </section>
      </div>

      <div className="panel">
        <div className="panel-head">
          <h2>Recent batches</h2>
          <Link href="/batches">View all</Link>
        </div>
        <div className="batch-list">
          {summary.batches.map((batch) => (
            <Link key={batch.id} href={`/batches/${batch.id}`} className="batch-row">
              <div>
                <h3>{batch.name}</h3>
                <small>{batch.file_name}</small>
              </div>
              <div className="batch-progress-wrap">
                <div className="mini-progress">
                  <span style={{ width: `${batch.progress}%` }} />
                </div>
                <small>{batch.progress}%</small>
              </div>
              <span className={`status-badge ${statusClass[batch.status] ?? 'muted'}`}>{batch.status}</span>
            </Link>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-head">
          <h2>Latest results</h2>
          <Link href="/results">Open table</Link>
        </div>
        <div className="results-table">
          <div className="table-head row">
            <span>Number</span>
            <span>Country</span>
            <span>Status</span>
            <span>Checked</span>
            <span>Time</span>
          </div>
          {summary.latest_results.map((result) => (
            <div key={result.id} className="table-row row">
              <span>{result.original_number}</span>
              <span>{result.country || 'International'}</span>
              <span className={`status-text ${statusClass[result.status] || 'muted'}`}>{result.status}</span>
              <span>{result.checked_at ? 'Done' : 'Queued'}</span>
              <span>{result.checked_at ? new Date(result.checked_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : 'Queued'}</span>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  )
}
