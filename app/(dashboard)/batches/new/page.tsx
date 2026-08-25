'use client'

import { useRouter } from 'next/navigation'
import { ChangeEvent, useMemo, useState } from 'react'

import AppShell from '../../../components/AppShell'
import { apiFetch } from '../../../lib/api'
import { parseImportText, type DemoImportRow } from '../../../lib/demo-data'

const templates = ['Sales leads', 'Customer support list', 'Regional campaign', 'VIP contacts']
const countryCodes = ['+1', '+44', '+61', '+65', '+91', '+92', '+965', '+966', '+971']

function sampleRows(label: string): DemoImportRow[] {
  return [
    { originalNumber: '+923001234567', name: `${label} 1`, country: 'Pakistan' },
    { originalNumber: '+971501234567', name: `${label} 2`, country: 'UAE' },
    { originalNumber: '+96550012345', name: `${label} 3`, country: 'Kuwait' },
    { originalNumber: '+447700900123', name: `${label} 4`, country: 'United Kingdom' },
    { originalNumber: '12345', name: 'Broken row', country: 'Unknown' },
    { originalNumber: '+923001234567', name: 'Duplicate', country: 'Pakistan' },
  ]
}

export default function NewBatchPage() {
  const router = useRouter()
  const [batchName, setBatchName] = useState('Campaign Q3 - UAE')
  const [notes, setNotes] = useState('Authorized business list for verification.')
  const [fallbackDialCode, setFallbackDialCode] = useState('+92')
  const [selectedFileName, setSelectedFileName] = useState('q3-uae.csv')
  const [previewRows, setPreviewRows] = useState<DemoImportRow[]>(sampleRows('Contact'))
  const [pasteText, setPasteText] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [attested, setAttested] = useState(true)
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState('')

  const summary = useMemo(() => {
    const total = previewRows.length
    const blanks = previewRows.filter((row) => !row.originalNumber.trim()).length
    const unique = new Set(previewRows.map((row) => row.originalNumber.trim()).filter(Boolean)).size
    return { total, unique, blanks }
  }, [previewRows])

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const nextFile = event.target.files?.[0]
    if (!nextFile) return
    setFile(nextFile)
    setSelectedFileName(nextFile.name)
    setPasteText('')
    const extension = nextFile.name.split('.').pop()?.toLowerCase()
    if (extension === 'csv' || extension === 'txt') {
      const text = await nextFile.text()
      const parsed = parseImportText(text, fallbackDialCode)
      setPreviewRows(parsed.length > 0 ? parsed : sampleRows(nextFile.name))
      return
    }
    setPreviewRows([])
  }

  const handleStart = async () => {
    setIsProcessing(true)
    setError('')
    try {
      const extension = selectedFileName.split('.').pop()?.toLowerCase()
      let batch: { id: string }
      if (file && (extension === 'xlsx' || extension === 'xlxs' || extension === 'xls')) {
        const form = new FormData()
        form.append('file', file)
        form.append('name', batchName)
        form.append('notes', notes)
        form.append('fallback_dial_code', fallbackDialCode)
        form.append('attested', attested ? 'true' : 'false')
        batch = await apiFetch('/api/v1/batches/upload', { method: 'POST', body: form })
      } else {
        const rows = previewRows.map((row) => ({
          phone_number: row.originalNumber,
          name: row.name,
          country: row.country,
          customer_id: row.customerId,
          notes: row.notes,
        }))
        batch = await apiFetch('/api/v1/batches', {
          method: 'POST',
          body: JSON.stringify({
            name: batchName,
            file_name: selectedFileName,
            source: pasteText.trim() ? 'paste' : 'csv',
            notes,
            fallback_dial_code: fallbackDialCode,
            attested,
            rows,
          }),
        })
      }
      router.push(`/batches/${batch.id}`)
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to create batch')
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <AppShell active="upload">
      <header className="dashboard-header hero-header">
        <div>
          <span className="eyebrow">New batch</span>
          <h1>Upload contact list</h1>
          <p className="dashboard-subcopy">
            Upload a CSV, XLSX, or pasted list. Invalid and duplicate numbers are filtered automatically.
          </p>
        </div>
        <div className="header-actions">
          <button className="ghost-btn" type="button" onClick={() => { setFile(null); setPasteText(''); setPreviewRows(sampleRows('Sample')) }}>
            Load sample
          </button>
          <button className="primary-btn" type="button" onClick={handleStart} disabled={isProcessing || !attested}>
            {isProcessing ? 'Starting...' : 'Start verification'}
          </button>
        </div>
      </header>

      {error ? <section className="panel error-banner">{error}</section> : null}

      <section className="panel upload-panel">
        <div className="panel-head">
          <h2>Import your file</h2>
          <span className="muted-label">CSV or XLSX · plan limit applies</span>
        </div>
        <label className="upload-box" htmlFor="batch-file">
          <div className="upload-icon">↑</div>
          <h3>Drop your file here</h3>
          <p>CSV or Excel with phone numbers</p>
          <span className="primary-btn">Choose file</span>
          <input id="batch-file" type="file" accept=".csv,.txt,.xlsx,.xlxs,.xls" onChange={handleFileChange} hidden />
        </label>

        <div className="template-row">
          {templates.map((template) => (
            <button
              key={template}
              className="template-pill"
              type="button"
              onClick={() => {
                setSelectedFileName(`${template.toLowerCase().replace(/\s+/g, '-')}.csv`)
                setBatchName(template)
                setPasteText('')
                setFile(null)
                setPreviewRows(sampleRows(template))
              }}
            >
              {template}
            </button>
          ))}
        </div>

        <div className="form-grid">
          <div className="field-group">
            <label htmlFor="batchName">Batch name</label>
            <input id="batchName" type="text" value={batchName} onChange={(event) => setBatchName(event.target.value)} />
          </div>
          <div className="field-group">
            <label htmlFor="fallbackDialCode">Default country code</label>
            <select id="fallbackDialCode" value={fallbackDialCode} onChange={(event) => setFallbackDialCode(event.target.value)}>
              {countryCodes.map((code) => (
                <option key={code} value={code}>{code}</option>
              ))}
            </select>
          </div>
          <div className="field-group">
            <label htmlFor="selectedFileName">Selected file</label>
            <input id="selectedFileName" type="text" value={selectedFileName} readOnly />
          </div>
          <div className="field-group full">
            <label htmlFor="notes">Notes</label>
            <textarea id="notes" rows={4} value={notes} onChange={(event) => setNotes(event.target.value)} />
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>Paste or preview rows</h2>
          <span className="muted-label">{summary.total} rows ready</span>
        </div>
        <textarea
          className="paste-area"
          rows={8}
          placeholder="Paste CSV rows or one phone number per line"
          value={pasteText}
          onChange={(event) => {
            setPasteText(event.target.value)
            setFile(null)
            setPreviewRows(event.target.value.trim() ? parseImportText(event.target.value, fallbackDialCode) : sampleRows('Contact'))
          }}
        />
        <div className="summary-grid">
          <article className="metric-card compact"><span>Total rows</span><strong>{summary.total}</strong></article>
          <article className="metric-card compact"><span>Unique rows</span><strong>{summary.unique}</strong></article>
          <article className="metric-card compact"><span>Empty rows</span><strong>{summary.blanks}</strong></article>
          <article className="metric-card compact"><span>Ready</span><strong>Yes</strong></article>
        </div>
      </section>

      <section className="panel">
        <label className="toggle-card">
          <input type="checkbox" checked={attested} onChange={(event) => setAttested(event.target.checked)} />
          <div>
            <strong>Authorized use</strong>
            <p>I confirm these numbers are for legitimate business verification and I have the right to check them.</p>
          </div>
        </label>
      </section>
    </AppShell>
  )
}
