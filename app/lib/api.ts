export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

export type BatchRecord = {
  id: string
  name: string
  provider: string
  routing_mode: string
  provider_split: Record<string, number>
  file_name: string
  source: string
  notes?: string | null
  created_at?: string | null
  updated_at?: string | null
  status: 'queued' | 'processing' | 'completed' | 'failed' | string
  progress: number
  total_uploaded: number
  valid_count: number
  duplicate_count: number
  invalid_count: number
  available_count: number
  not_available_count: number
  pending_count: number
  retry_count: number
  error_count: number
  unknown_count?: number
  credits_used: number
  rows?: ResultRow[]
}

export type AuthUser = {
  id: number
  email: string
  full_name?: string | null
  company?: string | null
  is_admin?: boolean
}

export type ResultRow = {
  id: string
  batch_id: string
  batch_name?: string | null
  original_number: string
  normalized_number: string
  country?: string | null
  name?: string | null
  customer_id?: string | null
  notes?: string | null
  status: string
  provider?: string | null
  provider_code?: string | null
  provider_response?: string | null
  retry_count: number
  checked_at?: string | null
}

export type ProviderHealth = {
  slot: number
  slug: string
  name: string
  status: string
  mode: string
  latency_ms?: number | null
  note?: string
  weight: number
  rate_limit: number
  enabled: boolean
}

export type ProvidersResponse = {
  active_engine: string
  routing_mode: string
  provider_count: number
  live_count: number
  sandbox_count: number
  note: string
  providers: ProviderHealth[]
}

function detailMessage(data: any, fallback: string) {
  if (!data?.detail) return fallback
  if (typeof data.detail === 'string') return data.detail
  if (Array.isArray(data.detail)) return data.detail.map((item: any) => item.msg || item).join(', ')
  return fallback
}

export function getToken() {
  if (typeof window === 'undefined') return ''
  return localStorage.getItem('ws-access-token') || ''
}

export function getCurrentUser() {
  if (typeof window === 'undefined') return null
  try {
    return JSON.parse(localStorage.getItem('ws-current-user') || 'null')
  } catch {
    return null
  }
}

export async function apiFetch<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken()
  const headers = new Headers(options.headers)
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers })
  if (response.status === 401 && typeof window !== 'undefined') {
    localStorage.removeItem('ws-access-token')
    window.location.href = '/login'
    throw new Error('Please sign in first')
  }

  if (path.includes('/export') && response.ok) {
    return (await response.blob()) as T
  }

  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(detailMessage(data, 'Request failed'))
  }
  return data as T
}

export async function downloadExport(path: string, filename: string) {
  const blob = await apiFetch<Blob>(path)
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

export async function downloadBatchCsv(batchId: string, filename: string) {
  await downloadExport(`/api/v1/batches/${batchId}/export?format=csv`, filename)
}

export async function downloadBatchXlsx(batchId: string, filename: string) {
  await downloadExport(`/api/v1/batches/${batchId}/export?format=xlsx`, filename)
}

export async function getProviders() {
  return apiFetch<ProvidersResponse>('/api/v1/providers')
}
