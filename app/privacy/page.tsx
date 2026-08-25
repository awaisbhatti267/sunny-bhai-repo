import Link from 'next/link'

export default function PrivacyPage() {
  return <main className="page-shell"><section className="panel legal-page"><span className="eyebrow">Privacy</span><h1>Privacy policy</h1><p>Contact data, verification results, uploads, and payment records are used only to provide the service, secure accounts, process requests, and support authorized business operations.</p><p>Access is restricted by account permissions. Payment proofs and uploaded files are stored privately and should be retained only as long as needed.</p><Link href="/" className="primary-btn">Back to home</Link></section></main>
}
