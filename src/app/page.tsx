import Header from '@/components/Header'
import Footer from '@/components/Footer'
import HomeSlides from '@/components/home/HomeSlides'

// Main — 3D 오브젝트 3장 슬라이드 (스크롤 1 → 2 → 3) 후 푸터
export default function MainPage() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <Header />
      <main style={{ flex: 1, paddingBottom: 0 }}>
        <HomeSlides />
      </main>
      <Footer />
    </div>
  )
}
