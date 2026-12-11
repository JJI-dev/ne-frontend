import type { Metadata } from 'next'
import Header from '@/components/Header'
import Footer from '@/components/Footer'
import BlogList from '@/components/BlogList'
import ScrollToTop from '@/components/ScrollToTop'

export const metadata: Metadata = {
  title: 'Blog | JJI-NE',
  alternates: { canonical: 'https://ne.jji.kr/blog' },
}

export default function BlogPage() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <Header />
      <main style={{ paddingTop: 'var(--header-h)', flex: 1 }}>
        <BlogList />
      </main>
      <Footer />
      <ScrollToTop />
    </div>
  )
}
