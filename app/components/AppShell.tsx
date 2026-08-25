'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState, type ReactNode } from 'react'

import { apiFetch, getCurrentUser, getToken } from '../lib/api'

type AppShellProps = {
  active: 'overview' | 'batches' | 'upload' | 'results' | 'credits' | 'settings' | 'admin'
  children: ReactNode
}

const navItems = [
  { label: 'Overview', href: '/dashboard', key: 'overview' },
  { label: 'Batches', href: '/batches', key: 'batches' },
  { label: 'Upload', href: '/batches/new', key: 'upload' },
  { label: 'Results', href: '/results', key: 'results' },
  { label: 'Credits', href: '/credits', key: 'credits' },
  { label: 'Settings', href: '/settings', key: 'settings' },
] as const

export default function AppShell({ active, children }: AppShellProps) {
  const router = useRouter()
  const [isAdmin, setIsAdmin] = useState(false)
  const [authResolved, setAuthResolved] = useState(false)

  useEffect(() => {
    if (!getToken()) {
      router.replace('/login')
      return
    }
    const user = getCurrentUser()
    setIsAdmin(Boolean(user?.is_admin))
    apiFetch<{ is_admin?: boolean }>('/api/v1/auth/me')
      .then((me) => {
        setIsAdmin(Boolean(me.is_admin))
        setAuthResolved(true)
        localStorage.setItem(
          'ws-current-user',
          JSON.stringify({ ...(user || {}), ...me }),
        )
      })
      .catch(() => {
        setAuthResolved(true)
      })
  }, [router])

  useEffect(() => {
    if (active === 'admin' && authResolved && !isAdmin) {
      router.replace('/dashboard')
    }
  }, [active, authResolved, isAdmin, router])

  if (active === 'admin' && (!authResolved || !isAdmin)) {
    return null
  }

  return (
    <main className="dashboard-page batch-page">
      <aside className="sidebar">
        <div className="brand-wrap">
          <Link href="/" className="brand-wrap">
            <div className="brand-mark">W</div>
            <span>WhatsApp Status Pro</span>
          </Link>
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item) => (
            <Link
              key={item.key}
              href={item.href}
              className={active === item.key ? 'active' : ''}
            >
              {item.label}
            </Link>
          ))}
          {isAdmin ? (
            <Link href="/admin" className={active === 'admin' ? 'active' : ''}>
              Admin
            </Link>
          ) : null}
        </nav>

        <div className="sidebar-card">
          <span className="eyebrow light">Ready</span>
          <h3>Fast checks</h3>
          <p>Upload a list, verify WhatsApp status, and export clean results.</p>
        </div>
      </aside>

      <section className="dashboard-main">{children}</section>
    </main>
  )
}
