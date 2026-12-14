/*
  Rkgk(낙서 · 팬아트) 목록
  - image 경로만 채우면 회색 자리표시 대신 그림이 보여요 (예: '/images/rkgk/kuroshitsuji.png')
  - 크기는 따로 적지 않아요: 목록은 칸 폭에 맞춰 그림 원본 비율대로, 팝업은 원본 크기(화면보다 크면 화면에 맞춤)로 보여줘요
  - 표시 순서 = 배열 순서 (최신순, 위가 최신)
*/
export type RkgkCategory = 'Illustration' | 'Graphic' | 'Video' | 'Design' | 'Ai'

export interface RkgkItem {
  id: string
  title: string
  category: RkgkCategory
  year?: string
  image?: string
}

// 최신순 (위가 최신)
export const rkgkItems: RkgkItem[] = [
  { id: 'elsword-exitus', title: '엘소드 - 엑시투스 (2026)', category: 'Illustration', image: '/images/rkgk/elsword-exitus.jpg' },
  { id: 'silver-palace-detective', title: '실버팰리스 - 탐정 (2026)', category: 'Illustration', image: '/images/rkgk/silver-palace-detective.jpg' },
  { id: 'palm-sul', title: 'PUKEY GODDESS SHOT TRICK - 팜 술 (2026)', category: 'Illustration', image: '/images/rkgk/palm-sul.jpg' },
  { id: 'zzz-namgung-woo', title: '젠레스 존 제로 - 남궁우 (2026)', category: 'Illustration', image: '/images/rkgk/zzz-namgung-woo.jpg' },
  { id: 'zzz-suna', title: '젠레스 존 제로 - 수나 (2026)', category: 'Illustration', image: '/images/rkgk/zzz-suna.jpg' },
  { id: 'zzz-aria', title: '젠레스 존 제로 - 아리아 (2026)', category: 'Illustration', image: '/images/rkgk/zzz-aria.jpg' },
  { id: 'vocaloid-seeu', title: '보컬로이드 - 시유 (2026)', category: 'Illustration', image: '/images/rkgk/vocaloid-seeu.jpg' },
  { id: 'fgo-ereshkigal', title: '페이트 그랜드 오더 - 에레쉬키갈 (2026)', category: 'Illustration', image: '/images/rkgk/fgo-ereshkigal.jpg' },
  { id: 'genshin-sandrone', title: '원신 - 산드로네 (2026)', category: 'Illustration', image: '/images/rkgk/genshin-sandrone.jpg' },
  { id: 'hsr-nova-himeko', title: '붕괴 스타레일 - 노바 히메코 (2026)', category: 'Illustration', image: '/images/rkgk/hsr-nova-himeko.jpg' },
  { id: 'rezero-julius', title: 'Re:제로부터 시작하는 이세계 생활 - 율리우스 (2026)', category: 'Illustration', image: '/images/rkgk/rezero-julius.jpg' },
  { id: 'cho-kaguya', title: '초 카구야 - 카구야 (2026)', category: 'Illustration', image: '/images/rkgk/cho-kaguya.jpg' },
  { id: 'maplestory-rete', title: '메이플스토리 - 레테 (2026)', category: 'Illustration', image: '/images/rkgk/maplestory-rete.jpg' },
  { id: 'magi-ren-kouha', title: '마기 - 연홍패 (2026)', category: 'Illustration', image: '/images/rkgk/magi-ren-kouha.jpg' },
  { id: 'fairytail-lucy', title: '페어리테일 - 루시 (2026)', category: 'Illustration', image: '/images/rkgk/fairytail-lucy.jpg' },
]

export const RKGK_CATEGORIES = ['All', 'Illustration', 'Graphic', 'Video', 'Design', 'Ai'] as const
