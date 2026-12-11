import type { Metadata } from 'next'
import Header from '@/components/Header'
import Footer from '@/components/Footer'
import ContactView from '@/components/contact/ContactView'

export const metadata: Metadata = {
  title: 'Contact | JJI-NE',
  alternates: { canonical: 'https://ne.jji.kr/contact' },
}

export default function ContactPage() {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Header />
      <main style={{ flex: 1, paddingBottom: 0 }}>
        <ContactView />
      </main>
      <Footer />
    </div>
  )
}
