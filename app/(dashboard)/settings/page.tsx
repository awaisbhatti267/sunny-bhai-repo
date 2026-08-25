'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

import AppShell from '../../components/AppShell'
import { apiFetch, getCurrentUser } from '../../lib/api'

type Me = {
  email: string
  full_name?: string | null
  company?: string | null
}

type WhatsAppSession = {
  session_status: string
  qr_image?: string | null
  message?: string | null
  connected?: boolean
}

export default function SettingsPage() {
  const router = useRouter()
  const [user, setUser] = useState<Me | null>(getCurrentUser())
  const [error, setError] = useState('')
  const [wa, setWa] = useState<WhatsAppSession | null>(null)
  const [connecting, setConnecting] = useState(false)

  useEffect(() => {
    const load = async () => {
      try {
        const me = await apiFetch<Me>('/api/v1/auth/me')
        setUser(me)
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : 'Unable to load settings')
      }
    }
    void load()
    void refreshWhatsApp()
  }, [])

  const refreshWhatsApp = async () => {
    try {
      const status = await apiFetch<WhatsAppSession>('/api/v1/whatsapp/status')
      setWa(status)
      setError('')
    } catch (loadError) {
      setWa({ session_status: 'disconnected' })
      setError(loadError instanceof Error ? loadError.message : 'Unable to load WhatsApp status')
    }
  }

  useEffect(() => {
    if (!wa || wa.connected || wa.session_status === 'disconnected' || wa.session_status === 'error') {
      return
    }
    const timer = window.setInterval(async () => {
      try {
        const next = await apiFetch<WhatsAppSession>('/api/v1/whatsapp/qr')
        setWa(next)
      } catch {
        // keep showing last QR while checker catches up
      }
    }, 2000)
    return () => window.clearInterval(timer)
  }, [wa?.session_status, wa?.connected])

  const connectWhatsApp = async () => {
    setConnecting(true)
    setError('')
    try {
      const next = await apiFetch<WhatsAppSession>('/api/v1/whatsapp/connect', { method: 'POST' })
      setWa(next)
    } catch (connectError) {
      setError(connectError instanceof Error ? connectError.message : 'Unable to start WhatsApp connect')
    } finally {
      setConnecting(false)
    }
  }

  const logout = async () => {
    try {
      await apiFetch('/api/v1/auth/logout', { method: 'POST' })
    } catch {
      // still clear local session
    }
    localStorage.removeItem('ws-access-token')
    localStorage.removeItem('ws-current-user')
    router.push('/login')
  }

  const statusLabel =
    wa?.connected || wa?.session_status === 'authenticated'
      ? 'Connected'
      : wa?.session_status === 'qr'
        ? 'Scan the QR code'
        : wa?.session_status === 'starting'
          ? 'Preparing QR…'
          : 'Not connected'

  return (
    <AppShell active="settings">
      <header className="dashboard-header hero-header">
        <div>
          <span className="eyebrow">Settings</span>
          <h1>Workspace controls</h1>
          <p className="dashboard-subcopy">Manage your profile, WhatsApp connection, and account access.</p>
        </div>
        <div className="header-actions">
          <button className="ghost-btn" onClick={() => void logout()}>Log out</button>
        </div>
      </header>

      {error ? <section className="panel error-banner">{error}</section> : null}

      <div className="content-grid">
        <section className="panel">
          <div className="panel-head">
            <h2>Connect WhatsApp</h2>
          </div>
          <p className="dashboard-subcopy">Scan once with your phone. Future number checks use this login.</p>
          <div className="settings-list">
            <div className="settings-row"><span>Status</span><strong>{statusLabel}</strong></div>
          </div>
          {wa?.qr_image && !wa.connected ? (
            <div className="whatsapp-qr-wrap">
              <img className="whatsapp-qr" src={wa.qr_image} alt="WhatsApp QR code" />
              <p>Open WhatsApp on your phone → Linked devices → Link a device → scan this code.</p>
            </div>
          ) : null}
          <div className="header-actions" style={{ marginTop: 16 }}>
            <button className="primary-btn" type="button" onClick={() => void connectWhatsApp()} disabled={connecting || wa?.connected}>
              {connecting ? 'Opening WhatsApp…' : wa?.connected ? 'WhatsApp connected' : 'Connect WhatsApp'}
            </button>
            <button className="ghost-btn" type="button" onClick={() => void refreshWhatsApp()}>Refresh status</button>
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>Profile</h2>
          </div>
          <div className="settings-list">
            <div className="settings-row"><span>Name</span><strong>{user?.full_name || '—'}</strong></div>
            <div className="settings-row"><span>Email</span><strong>{user?.email || '—'}</strong></div>
            <div className="settings-row"><span>Company</span><strong>{user?.company || '—'}</strong></div>
          </div>
        </section>
      </div>
    </AppShell>
  )
}
