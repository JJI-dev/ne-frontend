import type { Metadata } from 'next'
import '@jji/ui/styles.css'
import './globals.css'
import { TopButton } from '@jji/ui'
import CursorAnimation from '@/components/CursorAnimation'
import LoadingScreen from '@/components/LoadingScreen'
import ScrollReveal from '@/components/ScrollReveal'

export const metadata: Metadata = {
  title: 'Canvas | JJI-NE',
  description: 'JJI-NE Portfolio',
  metadataBase: new URL('https://ne.jji.kr'),
  alternates: {
    canonical: 'https://ne.jji.kr',
  },
  openGraph: {
    title: 'Canvas | JJI-NE',
    description: 'JJI-NE Portfolio',
    url: 'https://ne.jji.kr',
    siteName: 'JJI-NE',
    type: 'website',
    locale: 'ko_KR',
    images: [
      {
        url: '/about-character.png',
        width: 1200,
        height: 630,
        alt: 'JJI-NE Portfolio',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Canvas | JJI-NE',
    description: 'JJI-NE Portfolio',
    images: ['/about-character.png'],
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <head>
        {/* Pretendard */}
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard/dist/web/static/pretendard.css"
        />
        {/* 영문 폰트 Satoshi (Fontshare 무료 웹폰트) — 한글은 Pretendard로 대체 */}
        <link href="https://api.fontshare.com/v2/css?f[]=satoshi@300,400,500,700,900&display=swap" rel="stylesheet" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500&display=swap" rel="stylesheet" />
        <link href="https://api.fontshare.com/v2/css?f[]=panchang@200,300,400,500,600,700,800&display=swap" rel="stylesheet" />
        {/*
          Panchang: cdnfonts CDN이 가끔 500 반환
          → 실패해도 Noto Sans KR fallback으로 렌더되므로 기능 영향 없음
          → 500 에러 콘솔 억제: onError로 조용히 처리
        */}
        <link
          rel="preconnect"
          href="https://fonts.cdnfonts.com"
          crossOrigin="anonymous"
        />
      </head>
      <body>
        {/* Panchang 동적 로드 - 실패해도 콘솔 에러 없이 fallback */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                var link = document.createElement('link');
                link.rel = 'stylesheet';
                link.href = 'https://fonts.cdnfonts.com/css/panchang';
                link.onerror = function() {}; // suppress 500 error
                document.head.appendChild(link);
              })();
            `,
          }}
        />
        <CursorAnimation />
        <LoadingScreen />
        <ScrollReveal />
        {children}
        <TopButton />
      </body>
    </html>
  )
}
