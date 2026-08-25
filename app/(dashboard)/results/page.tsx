'use client'

import { useEffect, useState } from 'react'

import AppShell from '../../components/AppShell'
import { apiFetch, downloadExport, type BatchRecord, type ResultRow } from '../../lib/api'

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

const pageSize = 10

type ResultsResponse = {
  total: number
  page: number
  rows: ResultRow[]
  summary: {
    available: number
    not_available: number
    invalid: number
    retry: number
    pending?: number
    errors?: number
  }
}

export default function ResultsTablePage() {
  const [batches, setBatches] = useState<BatchRecord[]>([])
  const [data, setData] = useState<ResultsResponse | null>(null)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const [batchId, setBatchId] = useState('all')
  const [page, setPage] = useState(1)
  const [sortBy, setSortBy] = useState('id')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')
  const [error, setError] = useState('')

  const queryString = `q=${encodeURIComponent(query)}&status=${status}&batch_id=${batchId}&page=${page}&page_size=${pageSize}&sort_by=${sortBy}&sort_dir=${sortDir}`

  const load = async () => {
    try {
      const [batchList, results] = await Promise.all([
        apiFetch<BatchRecord[]>('/api/v1/batches'),
        apiFetch<ResultsResponse>(`/api/v1/dashboard/results?${queryString}`),
      ])
      setBatches(batchList)
      setData(results)
      setError('')
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load results')
    }
  }

  useEffect(() => {
    void load()
  }, [query, status, batchId, page, sortBy, sortDir])

  useEffect(() => {
    const timer = window.setInterval(() => void load(), 2500)
    return () => window.clearInterval(timer)
  }, [query, status, batchId, page, sortBy, sortDir])

  useEffect(() => {
    setPage(1)
  }, [query, status, batchId])

  const toggleSort = (column: string) => {
    if (sortBy === column) {
      setSortDir((current) => (current === 'asc' ? 'desc' : 'asc'))
      return
    }
    setSortBy(column)
    setSortDir('asc')
  }

  const exportCurrent = (format: 'csv' | 'xlsx') => {
    const path = `/api/v1/dashboard/results/export?q=${encodeURIComponent(query)}&status=${status}&batch_id=${batchId}&format=${format}`
    void downloadExport(path, `results.${format}`)
  }

  const totalPages = Math.max(1, Math.ceil((data?.total || 0) / pageSize))
  const summary = data?.summary || { available: 0, not_available: 0, invalid: 0, retry: 0 }

  return (
    <AppShell active="results">
      <header className="dashboard-header hero-header">
        <div>
          <span className="eyebrow">Results</span>
          <h1>Contact verification results</h1>
          <p className="dashboard-subcopy">Search, filter, sort, and export verified contact results.</p>
        </div>
        <div className="header-actions">
          <button className="ghost-btn" type="button" onClick={() => exportCurrent('csv')}>Export CSV</button>
          <button className="primary-btn" type="button" onClick={() => exportCurrent('xlsx')}>Export XLSX</button>
        </div>
      </header>

      {error ? <section className="panel error-banner">{error}</section> : null}

      <div className="overview-grid">
        <article className="metric-card"><span>Available</span><strong>{summary.available.toLocaleString()}</strong><small>On WhatsApp</small></article>
        <article className="metric-card"><span>Not available</span><strong>{summary.not_available.toLocaleString()}</strong><small>Not on WhatsApp</small></article>
        <article className="metric-card"><span>Invalid</span><strong>{summary.invalid.toLocaleString()}</strong><small>Bad or incomplete numbers</small></article>
        <article className="metric-card"><span>Retry queue</span><strong>{summary.retry.toLocaleString()}</strong><small>Temporary failures</small></article>
      </div>

      <section className="panel">
        <div className="panel-head">
          <h2>Results table</h2>
          <div className="filter-row">
            <input className="search-input" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by number, name, batch..." />
            <select value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="all">All statuses</option>
              {Object.keys(statusMeta).map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
            <select value={batchId} onChange={(event) => setBatchId(event.target.value)}>
              <option value="all">All batches</option>
              {batches.map((batch) => (
                <option key={batch.id} value={batch.id}>{batch.name}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="table-toolbar">
          <span>{(data?.total || 0).toLocaleString()} matching rows</span>
          <span>Page {page} of {totalPages}</span>
        </div>

        <div className="results-table">
          <div className="table-head row results-head results-wide">
            <button type="button" onClick={() => toggleSort('original_number')}>Number</button>
            <button type="button" onClick={() => toggleSort('name')}>Name</button>
            <span>Customer</span>
            <button type="button" onClick={() => toggleSort('country')}>Country</button>
            <button type="button" onClick={() => toggleSort('status')}>Status</button>
            <button type="button" onClick={() => toggleSort('retry_count')}>Retries</button>
            <span>Code</span>
            <span>Response</span>
            <button type="button" onClick={() => toggleSort('checked_at')}>Checked</button>
          </div>
          {(data?.rows || []).map((row) => (
            <div key={row.id} className="table-row row results-row results-wide">
              <span>
                <strong>{row.original_number}</strong>
                <small>{row.normalized_number}</small>
              </span>
              <span>{row.name || '—'}</span>
              <span>{row.customer_id || '—'}</span>
              <span>{row.country || 'International'}</span>
              <span className={`status-text ${statusMeta[row.status] || 'muted'}`}>{row.status}</span>
              <span>{row.retry_count}</span>
              <span>{row.provider_code || '—'}</span>
              <span>
                <strong>{row.notes || '—'}</strong>
                <small>{row.provider_response || '—'}</small>
              </span>
              <span>{row.checked_at ? new Date(row.checked_at).toLocaleString() : 'Pending'}</span>
            </div>
          ))}
        </div>

        <div className="pagination-row">
          <button className="ghost-btn small" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page === 1}>Previous</button>
          <span>{page} / {totalPages}</span>
          <button className="ghost-btn small" onClick={() => setPage((current) => Math.min(totalPages, current + 1))} disabled={page === totalPages}>Next</button>
        </div>
      </section>
    </AppShell>
  )
}
