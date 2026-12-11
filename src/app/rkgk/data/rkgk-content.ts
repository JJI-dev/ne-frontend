/*
  Rkgk(낙서 · 팬아트) 목록
  - image 경로만 채우면 회색 자리표시 대신 그림이 보여요 (예: '/images/rkgk/kuroshitsuji.png')
  - 크기는 따로 적지 않아요: 목록은 칸 폭에 맞춰 그림 원본 비율대로, 팝업은 원본 크기(화면보다 크면 화면에 맞춤)로 보여줘요
  - 표시 순서 = 배열 순서
*/
export type RkgkCategory = 'Illustration' | 'Graphic' | 'Video' | 'Design' | 'Ai'

export interface RkgkItem {
  id: string
  title: string
  category: RkgkCategory
  year?: string
  image?: string
}

// 아래는 시안의 자리표시
export const rkgkItems: RkgkItem[] = [
  { id: 'rk-1', title: '흑집사', category: 'Illustration' },
  { id: 'rk-2', title: '젠레스 존 제로', category: 'Illustration' },
  { id: 'rk-3', title: '엘소드', category: 'Illustration' },
  { id: 'rk-4', title: '메이플', category: 'Illustration' },
  { id: 'rk-5', title: '제목 미정', category: 'Illustration' },
  { id: 'rk-6', title: '제목 미정', category: 'Illustration' },
  { id: 'rk-7', title: '제목 미정', category: 'Illustration' },
]

export const RKGK_CATEGORIES = ['All', 'Illustration', 'Graphic', 'Video', 'Design', 'Ai'] as const
