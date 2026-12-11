import type { Metadata } from 'next'
import Header from '@/components/Header'
import Footer from '@/components/Footer'
import WorkGrid from '@/components/WorkGrid'
import ScrollToTop from '@/components/ScrollToTop'

export const metadata: Metadata = {
  title: 'Work | JJI-NE',
  alternates: { canonical: 'https://ne.jji.kr/work' },
}

export default function WorkPage() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <Header />
      <main style={{ flex: 1 }}>
        <WorkGrid />
      </main>
      <Footer />
      <ScrollToTop />
    </div>
  )
}
