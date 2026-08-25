'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'

import AppShell from '../../components/AppShell'
import { apiFetch, downloadBatchCsv, downloadBatchXlsx, type BatchRecord } from '../../lib/api'

const statusClass: Record<string, string> = {
  queued: 'warning',
  processing: 'info',
  completed: 'success',
  failed: 'danger',
}

export default function BatchesPage() {
  const [batches, setBatches] = useState<BatchRecord[]>([])
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<'all' | 'queued' | 'processing' | 'completed' | 'failed'>('all')
  const [error, setError] = useState('')

  const load = async () => {
    try {
      const data = await apiFetch<BatchRecord[]>('/api/v1/batches')
      setBatches(data)
      setError('')
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load batches')
    }
  }

  useEffect(() => {
    void load()
    const timer = window.setInterval(() => void load(), 4000)
    return () => window.clearInterval(timer)
  }, [])

  const filtered = useMemo(() => {
    return batches.filter((batch) => {
      const matchesQuery =
        query.trim().length === 0 ||
        batch.name.toLowerCase().includes(query.toLowerCase()) ||
        (batch.file_name || '').toLowerCase().includes(query.toLowerCase())
      return matchesQuery && (status === 'all' || batch.status === status)
    })
  }, [batches, query, status])

  const uploaded = batches.reduce((sum, batch) => sum + batch.total_uploaded, 0)

  return (
    <AppShell active="batches">
      <header className="dashboard-header hero-header">
        <div>
          <span className="eyebrow">Batch history</span>
          <h1>Track every upload in one place</h1>
          <p className="dashboard-subcopy">All of your verification batches in one place.</p>
        </div>
        <div className="header-actions">
          <Link href="/batches/new" className="primary-btn">New batch</Link>
        </div>
      </header>

      {error ? <section className="panel error-banner">{error}</section> : null}

      <div className="overview-grid">
        <article className="metric-card">
          <span>Uploaded rows</span>
          <strong>{uploaded.toLocaleString()}</strong>
          <small>All batches</small>
        </article>
        <article className="metric-card">
          <span>Completed</span>
          <strong>{batches.filter((batch) => batch.status === 'completed').length}</strong>
          <small>{batches.length} total batches</small>
        </article>
        <article className="metric-card">
          <span>Processing</span>
          <strong>{batches.filter((batch) => batch.status === 'processing' || batch.status === 'queued').length}</strong>
          <small>In progress</small>
        </article>
        <article className="metric-card">
          <span>Batch limit</span>
          <strong>Plan-based</strong>
          <small>Numbers per upload</small>
        </article>
      </div>

      <section className="panel">
        <div className="panel-head">
          <h2>Batch list</h2>
          <div className="filter-row">
            <input className="search-input" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search batches" />
            <select value={status} onChange={(event) => setStatus(event.target.value as typeof status)}>
              <option value="all">All</option>
              <option value="queued">Queued</option>
              <option value="processing">Processing</option>
              <option value="completed">Completed</option>
              <option value="failed">Failed</option>
            </select>
          </div>
        </div>

        <div className="batch-history-grid">
          {filtered.map((batch) => (
            <article key={batch.id} className="batch-history-card">
              <Link href={`/batches/${batch.id}`} className="history-card-link">
              <div className="plan-name-row">
                <div>
                  <h3>{batch.name}</h3>
                  <p>{batch.file_name}</p>
                </div>
                <span className={`status-badge ${statusClass[batch.status] || 'muted'}`}>{batch.status}</span>
              </div>
              <div className="mini-progress">
                <span style={{ width: `${batch.progress}%` }} />
              </div>
              <div className="history-meta">
                <span>{batch.total_uploaded.toLocaleString()} rows</span>
                <span>{batch.available_count} available</span>
                <span>{batch.duplicate_count} duplicates</span>
              </div>
              </Link>
              <div className="history-downloads">
                <button type="button" className="ghost-btn small" onClick={() => void downloadBatchCsv(batch.id, `${batch.name}.csv`)}>Download CSV</button>
                <button type="button" className="ghost-btn small" onClick={() => void downloadBatchXlsx(batch.id, `${batch.name}.xlsx`)}>Download XLSX</button>
              </div>
            </article>
          ))}
        </div>
      </section>
    </AppShell>
  )
}
