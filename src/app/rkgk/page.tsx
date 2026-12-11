import type { Metadata } from 'next'
import Header from '@/components/Header'
import Footer from '@/components/Footer'
import RkgkGallery from '@/components/rkgk/RkgkGallery'

export const metadata: Metadata = {
  title: 'Rkgk | JJI-NE',
  alternates: { canonical: 'https://ne.jji.kr/rkgk' },
}

export default function RkgkPage() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <Header />
      <main style={{ flex: 1, paddingBottom: 0 }}>
        <RkgkGallery />
      </main>
      <Footer />
    </div>
  )
}
