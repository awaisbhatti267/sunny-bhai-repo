'use client'

import Link from 'next/link'
import React, { useEffect, useState } from 'react'

const stats = [
  { label: 'Batches processed', value: '24.8K' },
  { label: 'Verification accuracy', value: '99.2%' },
  { label: 'Avg. processing time', value: '12 sec' },
  { label: 'Global coverage', value: '180+' },
]

const features = [
  {
    title: 'Smart validation',
    text: 'Normalize international numbers, remove duplicates, and flag invalid entries before verification starts.',
  },
  {
    title: 'Async batch engine',
    text: 'Process 10K+ numbers in the background with retries and live progress.',
  },
  {
    title: 'Live progress',
    text: 'Track throughput, remaining retries, and batch completion in real time without refreshing the page.',
  },
  {
    title: 'Compliance-ready',
    text: 'Built for authorized business use with audit logs, secure access, export controls and clear error states.',
  },
  {
    title: 'Reliable checks',
    text: 'Verify large lists with retries and clear status for every number.',
  },
  {
    title: 'Rich exports',
    text: 'Download CSV/XLSX with status, country data, normalized values, retry count, and custom metadata.',
  },
]

const steps = [
  'Upload your CSV or XLSX file',
  'Normalize and deduplicate numbers',
  'Queue numbers for verification',
  'Monitor live batch progress',
  'Review results and export instantly',
]

const plans = [
  {
    name: 'Free trial',
    price: '$0',
    description: 'Try the product with a small monthly allowance.',
    points: ['10 credits / month', '10 numbers per batch', 'Live batch progress', 'Email verification'],
    featured: false,
  },
  {
    name: 'Starter',
    price: '$29',
    description: 'Perfect for early testing and small campaigns.',
    points: ['2,500 credits / month', 'CSV export', 'Basic dashboard', 'Email support'],
    featured: false,
  },
  {
    name: 'Growth',
    price: '$99',
    description: 'Built for scaling teams and higher-volume operations.',
    points: ['25,000 credits / month', 'Priority queue', 'Advanced filters', 'Team seats'],
    featured: true,
  },
  {
    name: 'Enterprise',
    price: 'Custom',
    description: 'For high-volume, regulated, and white-glove deployments.',
    points: ['Custom limits', 'Private deployment', 'Priority SLA', 'Dedicated support'],
    featured: false,
  },
]

export default function Page() {
  const [theme, setTheme] = useState<'dark' | 'light'>('dark')

  useEffect(() => {
    const savedTheme = localStorage.getItem('ws-theme') as 'dark' | 'light' | null
    const nextTheme = savedTheme ?? 'dark'
    setTheme(nextTheme)
    document.body.dataset.theme = nextTheme
  }, [])

  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark'
    setTheme(nextTheme)
    document.body.dataset.theme = nextTheme
    localStorage.setItem('ws-theme', nextTheme)
  }

  return (
    <main className="page-shell landing-page">
      <button className="theme-toggle landing-theme-toggle" type="button" onClick={toggleTheme} aria-label="Toggle dark and light mode">
        {theme === 'dark' ? '☀' : '☾'}
      </button>
      <header className="topbar">
        <div className="brand-wrap">
          <div className="brand-mark">W</div>
          <span>WhatsApp Status Pro</span>
        </div>

        <nav className="nav">
          <a href="#features">Features</a>
          <a href="#workflow">Workflow</a>
          <a href="#pricing">Pricing</a>
          <a href="#docs">Docs</a>
        </nav>

        <div className="header-actions">
          <Link href="/login" className="ghost-btn">Log in</Link>
          <Link href="/login" className="primary-btn">Start free</Link>
        </div>
      </header>

      <section className="hero section">
        <div className="hero-copy">
          <div className="eyebrow">SaaS verification platform</div>
          <h1>Verify WhatsApp numbers at enterprise scale.</h1>
          <p>
            Upload large contact lists, clean them instantly, and detect WhatsApp availability with a workflow built for serious businesses.
          </p>

          <div className="cta-row">
            <Link href="/login" className="primary-btn large">Get started</Link>
            <Link href="/login" className="ghost-btn large">Book demo</Link>
          </div>

          <div className="proof-row">
            <span>Trusted by sales, support, and ops teams</span>
            <div className="proof-badges">
              <span>Stripe</span>
              <span>Salesforce</span>
              <span>HubSpot</span>
            </div>
          </div>
        </div>

        <div className="hero-visual">
          <div className="glass-panel dashboard-card">
            <div className="panel-header">
              <span className="status-pill live">Live</span>
              <span>Batch #4821</span>
            </div>

            <div className="metric-row">
              <div>
                <small>Processed</small>
                <strong>8,420</strong>
              </div>
              <div>
                <small>Remaining</small>
                <strong>1,580</strong>
              </div>
            </div>

            <div className="progressbar">
              <span style={{ width: '84%' }} />
            </div>

            <div className="mini-stats">
              <div>
                <span>Available</span>
                <strong>4,126</strong>
              </div>
              <div>
                <span>Invalid</span>
                <strong>312</strong>
              </div>
              <div>
                <span>Pending</span>
                <strong>1,240</strong>
              </div>
            </div>

            <div className="result-table">
              <div className="row head">
                <span>Number</span>
                <span>Status</span>
              </div>
              <div className="row">
                <span>+92300••••567</span>
                <span className="good">Available</span>
              </div>
              <div className="row">
                <span>+97150••••123</span>
                <span className="warn">Retry</span>
              </div>
              <div className="row">
                <span>+9655•••••••</span>
                <span className="bad">Invalid</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="stats-strip section">
        {stats.map((item) => (
          <div key={item.label} className="stat-box">
            <strong>{item.value}</strong>
            <span>{item.label}</span>
          </div>
        ))}
      </section>

      <section id="features" className="section">
        <div className="section-heading">
          <span className="eyebrow">Why teams choose us</span>
          <h2>Built for speed, control, and business compliance.</h2>
        </div>

        <div className="features-grid">
          {features.map((feature) => (
            <article key={feature.title} className="feature-card">
              <div className="feature-icon">✦</div>
              <h3>{feature.title}</h3>
              <p>{feature.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="workflow" className="section workflow-section">
        <div className="section-heading left">
          <span className="eyebrow">How it works</span>
          <h2>From upload to verified status in one clean flow.</h2>
        </div>

        <div className="workflow-grid">
          {steps.map((step, index) => (
            <div key={step} className="workflow-step">
              <span className="step-number">0{index + 1}</span>
              <p>{step}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="docs" className="section docs-panel">
        <div className="docs-copy">
          <span className="eyebrow">Built for teams</span>
          <h2>From upload to verified results in one clean product.</h2>
          <ul>
            <li>Secure login and credit-based plans</li>
            <li>Batch history with live progress</li>
            <li>Searchable results and CSV export</li>
            <li>Clear statuses for every number</li>
          </ul>
        </div>

        <div className="architecture-card">
          <div className="chip-line">
            <span>Browser</span>
            <span>API</span>
            <span>Queue</span>
            <span>Workers</span>
          </div>
          <div className="flow-box">
            <div className="node green">Upload</div>
            <div className="node blue">Normalize</div>
            <div className="node purple">Verify</div>
            <div className="node gold">Export</div>
          </div>
        </div>
      </section>

      <section id="pricing" className="section pricing-section">
        <div className="section-heading center">
          <span className="eyebrow">Simple pricing</span>
          <h2>Choose the plan that matches your volume.</h2>
        </div>

        <div className="pricing-grid">
          {plans.map((plan) => (
            <article key={plan.name} className={`price-card ${plan.featured ? 'featured' : ''}`}>
              <div className="plan-name-row">
                <h3>{plan.name}</h3>
                {plan.featured && <span className="popular-tag">Most popular</span>}
              </div>
              <div className="price">{plan.price}</div>
              <p>{plan.description}</p>
              <ul>
                {plan.points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
              <Link href="/login" className={plan.featured ? 'primary-btn' : 'ghost-btn'}>
                {plan.featured ? 'Start growth plan' : 'Choose plan'}
              </Link>
            </article>
          ))}
        </div>
      </section>

      <section className="section final-cta">
        <div className="final-card">
          <div>
            <span className="eyebrow">Ready to launch</span>
            <h2>Turn verification workflows into a premium SaaS experience.</h2>
          </div>
          <button className="primary-btn large">Request a demo</button>
        </div>
      </section>

      <footer className="site-footer">
        <div className="footer-main">
          <div className="footer-brand">
            <div className="brand-mark">W</div>
            <div>
              <strong>WhatsApp Status Pro</strong>
              <span>Clean verification workflows for modern teams.</span>
            </div>
          </div>
          <div className="footer-column">
            <strong>Product</strong>
            <a href="#features">Features</a>
            <a href="#workflow">How it works</a>
            <a href="#pricing">Pricing</a>
          </div>
          <div className="footer-column">
            <strong>Company</strong>
            <Link href="/about">About us</Link>
            <Link href="/contact">Contact</Link>
            <Link href="/login">Sign in</Link>
          </div>
          <div className="footer-column">
            <strong>Legal</strong>
            <Link href="/privacy">Privacy policy</Link>
            <Link href="/terms">Terms of service</Link>
            <span>Authorized business use only</span>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© 2026 WhatsApp Status Pro. All rights reserved.</span>
        </div>
      </footer>
    </main>
  )
}
