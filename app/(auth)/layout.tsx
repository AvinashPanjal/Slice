import { Brand } from '@/components/layout/Brand'
import { LockKeyhole } from 'lucide-react'

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <main className="access">
    <aside className="print">
      <Brand />
      <p>Your loans,<br/><em>in clear view.</em></p>
    </aside>
    <section className="access-panel">
      {children}
      <small><LockKeyhole size={14}/> Personal ledger · Secure sign-in</small>
    </section>
  </main>
}
