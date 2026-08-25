'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useEffect, useState } from 'react'

import AppShell from '../../../components/AppShell'
import { apiFetch, downloadBatchCsv, downloadBatchXlsx, type BatchRecord } from '../../../lib/api'

const statusMeta: Record<string, string> = {
  WHATSAPP_AVAILABLE: 'success',
  WHATSAPP_NOT_AVAILABLE: 'muted',
  INVALID_NUMBER: 'danger',
  DUPLICATE: 'warning',
  PENDING: 'info',
  RETRY: 'warning',
  UNKNOWN: 'muted',
  ERROR: 'danger',
}

export default function BatchDetailPage() {
  const params = useParams<{ id: string }>()
  const batchId = Array.isArray(params.id) ? params.id[0] : params.id
  const [batch, setBatch] = useState<BatchRecord | null>(null)
  const [error, setError] = useState('')

  const load = async () => {
    try {
      const data = await apiFetch<BatchRecord>(`/api/v1/batches/${batchId}`)
      setBatch(data)
      setError('')
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Batch not found')
    }
  }

  useEffect(() => {
    void load()
    const timer = window.setInterval(() => void load(), 2500)
    return () => window.clearInterval(timer)
  }, [batchId])

  if (error && !batch) {
    return (
      <AppShell active="batches">
        <section className="panel empty-panel">
          <span className="eyebrow">Missing batch</span>
          <h1>{error}</h1>
          <Link href="/batches/new" className="primary-btn">Create batch</Link>
        </section>
      </AppShell>
    )
  }

  if (!batch) {
    return (
      <AppShell active="batches">
        <section className="panel empty-panel">
          <span className="eyebrow">Loading</span>
          <h1>Preparing batch details</h1>
          <p>Fetching live progress from the backend worker.</p>
        </section>
      </AppShell>
    )
  }

  const completed = batch.available_count + batch.not_available_count + batch.invalid_count + batch.duplicate_count + batch.retry_count + batch.error_count

  return (
    <AppShell active="batches">
      <header className="dashboard-header hero-header">
        <div>
          <span className="eyebrow">Batch tracking</span>
          <h1>{batch.name}</h1>
          <p className="dashboard-subcopy">{batch.notes || 'Numbers are being validated and verified.'}</p>
        </div>
        <div className="header-actions">
          <button className="ghost-btn" onClick={() => void downloadBatchCsv(batch.id, `${batch.name}.csv`)}>
            Export CSV
          </button>
          <button className="primary-btn" onClick={() => void downloadBatchXlsx(batch.id, `${batch.name}.xlsx`)}>
            Export XLSX
          </button>
          <Link href="/results" className="primary-btn">View results</Link>
        </div>
      </header>

      <section className="panel progress-panel">
        <div className="panel-head">
          <h2>Processing progress</h2>
          <span className={`status-badge ${batch.status === 'completed' ? 'success' : batch.status === 'failed' ? 'danger' : 'info'}`}>
            {batch.status}
          </span>
        </div>
        <div className="progress-total">
          <div>
            <strong>{completed.toLocaleString()}</strong>
            <span>of {batch.total_uploaded.toLocaleString()} rows</span>
          </div>
          <span>{batch.progress}%</span>
        </div>
        <div className="progressbar large-bar">
          <span style={{ width: `${batch.progress}%` }} />
        </div>
        <div className="progress-grid">
          <article className="metric-card compact"><span>Available</span><strong>{batch.available_count}</strong></article>
          <article className="metric-card compact"><span>Not available</span><strong>{batch.not_available_count}</strong></article>
          <article className="metric-card compact"><span>Invalid</span><strong>{batch.invalid_count}</strong></article>
          <article className="metric-card compact"><span>Duplicates</span><strong>{batch.duplicate_count}</strong></article>
        </div>
      </section>

      <div className="content-grid tracking-grid">
        <section className="panel">
          <div className="panel-head">
            <h2>Batch summary</h2>
          </div>
          <div className="status-box">
            <div><small>Uploaded</small><strong>{batch.total_uploaded.toLocaleString()}</strong></div>
            <div><small>Valid</small><strong>{batch.valid_count.toLocaleString()}</strong></div>
            <div><small>Pending</small><strong>{batch.pending_count.toLocaleString()}</strong></div>
          </div>
        </section>
        <section className="panel">
          <div className="panel-head">
            <h2>Live status</h2>
          </div>
          <div className="status-box">
            <div><small>Status</small><strong>{batch.status}</strong></div>
            <div><small>Last update</small><strong>{batch.updated_at ? new Date(batch.updated_at).toLocaleString() : '—'}</strong></div>
            <div><small>Credits used</small><strong>{batch.credits_used}</strong></div>
          </div>
        </section>
      </div>

      <section className="panel">
        <div className="panel-head">
          <h2>Sample results</h2>
          <Link href="/results">View all</Link>
        </div>
        <div className="results-table">
          <div className="table-head row results-head">
            <span>Original</span>
            <span>Normalized</span>
            <span>Country</span>
            <span>Status</span>
            <span>Checked</span>
          </div>
          {(batch.rows || []).map((result) => (
            <div key={result.id} className="table-row row results-row">
              <span>
                <strong>{result.original_number}</strong>
                <small>{result.name || 'Unnamed contact'}</small>
              </span>
              <span>{result.normalized_number}</span>
              <span>{result.country || 'International'}</span>
              <span className={`status-text ${statusMeta[result.status] || 'muted'}`}>{result.status}</span>
              <span>{result.checked_at ? 'Done' : 'Queued'}</span>
            </div>
          ))}
        </div>
      </section>
    </AppShell>
  )
}
