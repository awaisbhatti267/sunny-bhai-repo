export type VerificationStatus =
  | 'WHATSAPP_AVAILABLE'
  | 'WHATSAPP_NOT_AVAILABLE'
  | 'INVALID_NUMBER'
  | 'DUPLICATE'
  | 'PENDING'
  | 'RETRY'
  | 'UNKNOWN'
  | 'ERROR'

export type BatchState = 'queued' | 'processing' | 'completed' | 'failed'

export type DemoImportRow = {
  originalNumber: string
  name?: string
  country?: string
  customerId?: string
  notes?: string
}

export type DemoBatchItem = DemoImportRow & {
  id: string
  batchId: string
  sourceRow: number
  normalizedNumber: string
  status: VerificationStatus
  provider: string
  providerCode: string
  providerResponse: string
  checkedAt: string
  retryCount: number
}

export type DemoBatch = {
  id: string
  name: string
  provider: string
  fileName: string
  source: 'csv' | 'xlsx' | 'paste'
  notes: string
  createdAt: string
  updatedAt: string
  status: BatchState
  progress: number
  totalUploaded: number
  validCount: number
  duplicateCount: number
  invalidCount: number
  availableCount: number
  notAvailableCount: number
  pendingCount: number
  retryCount: number
  errorCount: number
  creditsUsed: number
  rows: DemoBatchItem[]
}

export type DemoLedgerEntry = {
  id: string
  type: 'PURCHASE' | 'VERIFICATION' | 'REFUND'
  amount: number
  description: string
  batchId?: string
  createdAt: string
}

export type DemoState = {
  user: {
    fullName: string
    email: string
    company: string
  }
  plan: {
    name: string
    monthlyCredits: number
    renewalDate: string
  }
  credits: {
    limit: number
    used: number
    remaining: number
  }
  batches: DemoBatch[]
  ledger: DemoLedgerEntry[]
  providerHealth: Array<{
    name: string
    status: 'healthy' | 'warning' | 'degraded'
    latency: string
    note: string
  }>
  lastSyncedAt: string
}

const STORAGE_KEY = 'whatsapp-checker-demo-state-v1'
const SESSION_KEY = 'whatsapp-checker-demo-session-v1'

const now = () => new Date().toISOString()

const uid = (prefix: string) =>
  `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`

const statusMeta: Record<
  VerificationStatus,
  { providerCode: string; label: string; retryCount: number }
> = {
  WHATSAPP_AVAILABLE: { providerCode: 'WA_AVAILABLE', label: 'Available', retryCount: 0 },
  WHATSAPP_NOT_AVAILABLE: { providerCode: 'WA_NOT_AVAILABLE', label: 'Not available', retryCount: 0 },
  INVALID_NUMBER: { providerCode: 'VALIDATION_ERROR', label: 'Invalid', retryCount: 0 },
  DUPLICATE: { providerCode: 'DUPLICATE_RECORD', label: 'Duplicate', retryCount: 0 },
  PENDING: { providerCode: 'QUEUE_PENDING', label: 'Pending', retryCount: 0 },
  RETRY: { providerCode: 'TEMP_RETRY', label: 'Retry', retryCount: 1 },
  UNKNOWN: { providerCode: 'UNKNOWN_RESULT', label: 'Unknown', retryCount: 0 },
  ERROR: { providerCode: 'PROVIDER_ERROR', label: 'Error', retryCount: 1 },
}

const countryPrefixes: Array<{ prefix: string; country: string }> = [
  { prefix: '+1', country: 'United States' },
  { prefix: '+44', country: 'United Kingdom' },
  { prefix: '+61', country: 'Australia' },
  { prefix: '+65', country: 'Singapore' },
  { prefix: '+92', country: 'Pakistan' },
  { prefix: '+971', country: 'UAE' },
  { prefix: '+965', country: 'Kuwait' },
  { prefix: '+966', country: 'Saudi Arabia' },
  { prefix: '+91', country: 'India' },
]

function buildRow(
  batchId: string,
  sourceRow: number,
  importRow: DemoImportRow,
  normalizedNumber: string,
  status: VerificationStatus,
  provider: string,
): DemoBatchItem {
  const meta = statusMeta[status]

  return {
    id: uid('row'),
    batchId,
    sourceRow,
    originalNumber: importRow.originalNumber,
    name: importRow.name,
    country: importRow.country,
    customerId: importRow.customerId,
    notes: importRow.notes,
    normalizedNumber,
    status,
    provider,
    providerCode: meta.providerCode,
    providerResponse:
      status === 'WHATSAPP_AVAILABLE'
        ? 'Provider confirmed the number is reachable'
        : status === 'WHATSAPP_NOT_AVAILABLE'
          ? 'Provider confirmed the number is not available'
          : status === 'INVALID_NUMBER'
            ? 'Input failed validation or formatting'
            : status === 'DUPLICATE'
              ? 'Number already existed in this batch'
              : status === 'RETRY'
                ? 'Temporary provider failure, scheduled for retry'
                : status === 'ERROR'
                  ? 'Permanent provider error'
                  : 'Result could not be verified safely',
    checkedAt: now(),
    retryCount: meta.retryCount,
  }
}

function normalizePhone(raw: string, fallbackDialCode = '+92') {
  const compact = raw.trim().replace(/[^\d+]/g, '')
  if (!compact) {
    return { normalized: '', valid: false }
  }

  if (compact.startsWith('+')) {
    const normalized = `+${compact.slice(1).replace(/\D/g, '')}`
    return {
      normalized,
      valid: /^\+\d{8,15}$/.test(normalized),
    }
  }

  if (compact.startsWith('00')) {
    const normalized = `+${compact.slice(2).replace(/\D/g, '')}`
    return {
      normalized,
      valid: /^\+\d{8,15}$/.test(normalized),
    }
  }

  const digits = compact.replace(/\D/g, '')
  const normalized = `${fallbackDialCode}${digits}`
  return {
    normalized,
    valid: /^\+\d{8,15}$/.test(normalized),
  }
}

function detectCountry(normalizedNumber: string) {
  const prefix = countryPrefixes.find(({ prefix }) => normalizedNumber.startsWith(prefix))
  return prefix?.country ?? 'International'
}

function pickStatus(index: number, normalizedNumber: string): VerificationStatus {
  const lastDigit = Number(normalizedNumber.slice(-1))
  if (Number.isNaN(lastDigit)) {
    return 'UNKNOWN'
  }

  if (lastDigit === 7) return 'RETRY'
  if (lastDigit === 9) return 'UNKNOWN'
  if (lastDigit === 0 || lastDigit === 2 || lastDigit === 4 || lastDigit === 6 || lastDigit === 8) {
    return 'WHATSAPP_AVAILABLE'
  }

  if (lastDigit === 1 || lastDigit === 3 || lastDigit === 5) {
    return index % 3 === 0 ? 'WHATSAPP_NOT_AVAILABLE' : 'WHATSAPP_AVAILABLE'
  }

  return 'WHATSAPP_NOT_AVAILABLE'
}

function parseDelimitedLine(line: string) {
  const cells: string[] = []
  let current = ''
  let inQuotes = false

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i]
    const next = line[i + 1]

    if (char === '"') {
      if (inQuotes && next === '"') {
        current += '"'
        i += 1
      } else {
        inQuotes = !inQuotes
      }
      continue
    }

    if (char === ',' && !inQuotes) {
      cells.push(current.trim())
      current = ''
      continue
    }

    current += char
  }

  cells.push(current.trim())
  return cells
}

function looksLikeHeader(row: string[]) {
  const normalized = row.map((cell) => cell.toLowerCase().trim())
  return normalized.some((cell) =>
    ['phone', 'phone_number', 'number', 'name', 'country', 'customer_id', 'notes'].includes(cell),
  )
}

export function parseImportText(text: string, fallbackDialCode = '+92'): DemoImportRow[] {
  const cleaned = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)

  if (cleaned.length === 0) {
    return []
  }

  const rows = cleaned.map((line) => parseDelimitedLine(line))
  const headerRow = rows[0]
  const hasHeader = rows.length > 1 && looksLikeHeader(headerRow)

  if (!hasHeader) {
    return rows.map((row) => {
      const originalNumber = row[0] || ''
      return {
        originalNumber,
        country: row[1],
        name: row[2],
        customerId: row[3],
        notes: row[4],
      }
    })
  }

  const headers = headerRow.map((cell) => cell.toLowerCase().trim())
  const mapColumn = (row: string[], key: string) => {
    const index = headers.findIndex((header) => header === key || header.replace(/[^a-z]/g, '') === key.replace(/[^a-z]/g, ''))
    return index >= 0 ? row[index] ?? '' : ''
  }

  return rows.slice(1).map((row) => ({
    originalNumber:
      mapColumn(row, 'phone_number') ||
      mapColumn(row, 'phone') ||
      mapColumn(row, 'number') ||
      row[0] ||
      '',
    name: mapColumn(row, 'name') || undefined,
    country: mapColumn(row, 'country') || undefined,
    customerId: mapColumn(row, 'customer_id') || undefined,
    notes: mapColumn(row, 'notes') || undefined,
  }))
}

function buildBatch(
  batchName: string,
  fileName: string,
  provider: string,
  notes: string,
  source: DemoBatch['source'],
  imports: DemoImportRow[],
  fallbackDialCode = '+92',
): DemoBatch {
  const batchId = uid('batch')
  const rows: DemoBatchItem[] = []
  const seen = new Set<string>()
  let availableCount = 0
  let notAvailableCount = 0
  let invalidCount = 0
  let duplicateCount = 0
  let retryCount = 0
  let errorCount = 0
  let validCount = 0

  imports.forEach((entry, index) => {
    const normalizedInfo = normalizePhone(entry.originalNumber, fallbackDialCode)
    if (!normalizedInfo.valid) {
      invalidCount += 1
      rows.push(
        buildRow(batchId, index + 1, entry, normalizedInfo.normalized || entry.originalNumber, 'INVALID_NUMBER', provider),
      )
      return
    }

    if (seen.has(normalizedInfo.normalized)) {
      duplicateCount += 1
      rows.push(buildRow(batchId, index + 1, entry, normalizedInfo.normalized, 'DUPLICATE', provider))
      return
    }

    seen.add(normalizedInfo.normalized)
    validCount += 1
    const status = pickStatus(index, normalizedInfo.normalized)
    const row = buildRow(batchId, index + 1, entry, normalizedInfo.normalized, status, provider)
    rows.push({
      ...row,
      country: entry.country || detectCountry(normalizedInfo.normalized),
    })

    if (status === 'WHATSAPP_AVAILABLE') availableCount += 1
    else if (status === 'WHATSAPP_NOT_AVAILABLE') notAvailableCount += 1
    else if (status === 'RETRY') retryCount += 1
    else if (status === 'ERROR') errorCount += 1
  })

  const totalUploaded = imports.length
  const pendingCount = Math.max(0, totalUploaded - availableCount - notAvailableCount - invalidCount - duplicateCount - retryCount - errorCount)
  const completedRows = availableCount + notAvailableCount + invalidCount + duplicateCount + retryCount + errorCount
  const progress = totalUploaded === 0 ? 0 : Math.min(100, Math.round((completedRows / totalUploaded) * 100))

  return {
    id: batchId,
    name: batchName,
    provider,
    fileName,
    source,
    notes,
    createdAt: now(),
    updatedAt: now(),
    status: totalUploaded > 0 ? 'completed' : 'queued',
    progress,
    totalUploaded,
    validCount,
    duplicateCount,
    invalidCount,
    availableCount,
    notAvailableCount,
    pendingCount,
    retryCount,
    errorCount,
    creditsUsed: validCount,
    rows,
  }
}

function makeSeedRows() {
  return buildBatch(
    'Campaign Q3 - UAE',
    'q3-uae.csv',
    'Status API',
    'Priority retail list for regional outreach and sales follow-ups.',
    'csv',
    [
      { originalNumber: '+923001234567', name: 'Ayesha Khan', country: 'Pakistan', customerId: 'PK-1001' },
      { originalNumber: '+971501234567', name: 'Sara Ali', country: 'UAE', customerId: 'AE-1002' },
      { originalNumber: '+96550012345', name: 'Noura Al Khalid', country: 'Kuwait', customerId: 'KW-1003' },
      { originalNumber: '+61412345678', name: 'Emma Wilson', country: 'Australia', customerId: 'AU-1004' },
      { originalNumber: '+447700900123', name: 'Oliver Smith', country: 'United Kingdom', customerId: 'UK-1005' },
      { originalNumber: '+966500123456', name: 'Fahad Noor', country: 'Saudi Arabia', customerId: 'SA-1006' },
      { originalNumber: '+971551234567', name: 'Mina Hassan', country: 'UAE', customerId: 'AE-1007' },
      { originalNumber: '+923001234567', name: 'Duplicate Entry', country: 'Pakistan', customerId: 'PK-1008' },
      { originalNumber: '00966500123457', name: 'Raw Input', country: 'Saudi Arabia', customerId: 'SA-1009' },
      { originalNumber: '12345', name: 'Broken Row', country: 'Unknown', customerId: 'ERR-1010' },
    ],
  )
}

export function createSeedState(): DemoState {
  const firstBatch = makeSeedRows()
  const secondBatch = buildBatch(
    'Retail leads import',
    'retail-leads.xlsx',
    'Provider v2',
    'Retail export for weekend follow-up.',
    'xlsx',
    [
      { originalNumber: '+923112223334', name: 'Hina', country: 'Pakistan', customerId: 'RL-2001' },
      { originalNumber: '+923112223335', name: 'Ahmed', country: 'Pakistan', customerId: 'RL-2002' },
      { originalNumber: '+923112223336', name: 'Noor', country: 'Pakistan', customerId: 'RL-2003' },
      { originalNumber: '+923112223337', name: 'Saad', country: 'Pakistan', customerId: 'RL-2004' },
    ],
  )

  const thirdBatch = buildBatch(
    'VIP contacts',
    'vip-contacts.csv',
    'Validation only',
    'Demo batch for high-value contact checks.',
    'paste',
    [
      { originalNumber: '+918888777666', name: 'Zara', country: 'India', customerId: 'VIP-3001' },
      { originalNumber: '+918888777667', name: 'Adeel', country: 'India', customerId: 'VIP-3002' },
      { originalNumber: '+918888777668', name: 'Maya', country: 'India', customerId: 'VIP-3003' },
    ],
  )

  const batches = [firstBatch, secondBatch, thirdBatch].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
  const creditsUsed = batches.reduce((sum, batch) => sum + batch.creditsUsed, 0)
  const plan = {
    name: 'Growth',
    monthlyCredits: 25000,
    renewalDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 14).toISOString(),
  }

  return {
    user: {
      fullName: 'Aisha Rahman',
      email: 'aisha@acme.co',
      company: 'Acme Growth Labs',
    },
    plan,
    credits: {
      limit: plan.monthlyCredits,
      used: creditsUsed,
      remaining: Math.max(0, plan.monthlyCredits - creditsUsed),
    },
    batches,
    ledger: [
      {
        id: uid('ledger'),
        type: 'PURCHASE',
        amount: 25000,
        description: 'Growth plan monthly credits',
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 18).toISOString(),
      },
      {
        id: uid('ledger'),
        type: 'VERIFICATION',
        amount: -firstBatch.creditsUsed,
        description: 'Campaign Q3 - UAE verification run',
        batchId: firstBatch.id,
        createdAt: firstBatch.createdAt,
      },
      {
        id: uid('ledger'),
        type: 'VERIFICATION',
        amount: -secondBatch.creditsUsed,
        description: 'Retail leads import verification run',
        batchId: secondBatch.id,
        createdAt: secondBatch.createdAt,
      },
      {
        id: uid('ledger'),
        type: 'REFUND',
        amount: 38,
        description: 'Duplicate verification credit refund',
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 7).toISOString(),
      },
    ],
    providerHealth: [
      {
        name: 'Status API',
        status: 'healthy',
        latency: '1.2s',
        note: 'Primary provider responding normally.',
      },
      {
        name: 'Provider v2',
        status: 'warning',
        latency: '3.4s',
        note: 'Approaching rate threshold on heavy batches.',
      },
      {
        name: 'Validation',
        status: 'healthy',
        latency: '210ms',
        note: 'Normalization and filtering active.',
      },
    ],
    lastSyncedAt: now(),
  }
}

export function loadDemoState(): DemoState {
  if (typeof window === 'undefined') {
    return createSeedState()
  }

  const raw = window.localStorage.getItem(STORAGE_KEY)
  if (!raw) {
    const seed = createSeedState()
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed))
    return seed
  }

  try {
    return JSON.parse(raw) as DemoState
  } catch {
    const seed = createSeedState()
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed))
    return seed
  }
}

export function saveDemoState(state: DemoState) {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, lastSyncedAt: now() }))
}

export function resetDemoState() {
  if (typeof window === 'undefined') return
  window.localStorage.removeItem(STORAGE_KEY)
  window.localStorage.removeItem(SESSION_KEY)
}

export function setDemoSession(session: { email: string; token: string }) {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(session))
}

export function getDemoSession() {
  if (typeof window === 'undefined') {
    return null
  }

  const raw = window.localStorage.getItem(SESSION_KEY)
  if (!raw) return null

  try {
    return JSON.parse(raw) as { email: string; token: string }
  } catch {
    return null
  }
}

export function deriveDashboardMetrics(state: DemoState) {
  const totals = state.batches.reduce(
    (acc, batch) => {
      acc.uploaded += batch.totalUploaded
      acc.valid += batch.validCount
      acc.duplicates += batch.duplicateCount
      acc.processed += batch.availableCount + batch.notAvailableCount + batch.invalidCount + batch.retryCount + batch.errorCount
      acc.available += batch.availableCount
      acc.notAvailable += batch.notAvailableCount
      acc.pending += batch.pendingCount
      acc.errors += batch.errorCount + batch.invalidCount
      return acc
    },
    {
      uploaded: 0,
      valid: 0,
      duplicates: 0,
      processed: 0,
      available: 0,
      notAvailable: 0,
      pending: 0,
      errors: 0,
    },
  )

  const averageProgress =
    state.batches.length === 0
      ? 0
      : Math.round(state.batches.reduce((sum, batch) => sum + batch.progress, 0) / state.batches.length)

  return {
    ...totals,
    remainingCredits: state.credits.remaining,
    averageProgress,
    batchCount: state.batches.length,
    totalCreditsUsed: state.credits.used,
  }
}

export function flattenResults(state: DemoState) {
  return state.batches
    .flatMap((batch) =>
      batch.rows.map((row) => ({
        ...row,
        batchId: batch.id,
        batchName: batch.name,
        batchStatus: batch.status,
        batchProgress: batch.progress,
        createdAt: batch.createdAt,
      })),
    )
    .sort((a, b) => +new Date(b.checkedAt) - +new Date(a.checkedAt))
}

export function getBatchById(state: DemoState, batchId: string) {
  return state.batches.find((batch) => batch.id === batchId)
}

export function createBatchFromText(args: {
  batchName: string
  fileName: string
  provider: string
  notes: string
  source: DemoBatch['source']
  rawText: string
  fallbackDialCode?: string
}) {
  const rows = parseImportText(args.rawText, args.fallbackDialCode ?? '+92')
  return createBatchFromRows({ ...args, rows })
}

export function createBatchFromRows(args: {
  batchName: string
  fileName: string
  provider: string
  notes: string
  source: DemoBatch['source']
  rows: DemoImportRow[]
  fallbackDialCode?: string
}) {
  const batch = buildBatch(
    args.batchName,
    args.fileName,
    args.provider,
    args.notes,
    args.source,
    args.rows,
    args.fallbackDialCode ?? '+92',
  )

  const state = loadDemoState()
  const batches = [batch, ...state.batches].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
  const updatedCreditsUsed = state.credits.used + batch.creditsUsed
  const nextState: DemoState = {
    ...state,
    credits: {
      ...state.credits,
      used: updatedCreditsUsed,
      remaining: Math.max(0, state.credits.limit - updatedCreditsUsed),
    },
    batches,
    ledger: [
      {
        id: uid('ledger'),
        type: 'VERIFICATION',
        amount: -batch.creditsUsed,
        description: `${batch.name} verification run`,
        batchId: batch.id,
        createdAt: batch.createdAt,
      },
      ...state.ledger,
    ],
    lastSyncedAt: now(),
  }

  saveDemoState(nextState)
  return { batch, state: nextState }
}

export function exportRowsToCsv(rows: Array<Record<string, unknown>>) {
  if (rows.length === 0) {
    return ''
  }

  const headers = Array.from(
    rows.reduce((set, row) => {
      Object.keys(row).forEach((key) => set.add(key))
      return set
    }, new Set<string>()),
  )

  const escape = (value: unknown) => {
    const text = value === null || value === undefined ? '' : String(value)
    const safe = text.replace(/"/g, '""')
    return /[",\n]/.test(safe) ? `"${safe}"` : safe
  }

  return [headers.join(','), ...rows.map((row) => headers.map((header) => escape(row[header])).join(','))].join('\n')
}

export function downloadCsv(filename: string, csv: string) {
  if (typeof window === 'undefined') return

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

