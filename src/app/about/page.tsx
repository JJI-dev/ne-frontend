import type { Metadata } from 'next'
import Header from '@/components/Header'
import Footer from '@/components/Footer'
import AboutStory from '@/components/about/AboutStory'

export const metadata: Metadata = {
  title: 'About | JJI-NE',
  alternates: { canonical: 'https://ne.jji.kr/about' },
}

export default function AboutPage() {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Header />
      <main style={{ flex: 1, paddingBottom: 0 }}>
        <AboutStory />
      </main>
      <Footer />
    </div>
  )
}
