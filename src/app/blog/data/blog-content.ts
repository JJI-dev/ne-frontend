export type BlogCategory = 'Article' | 'Study' | 'Video' | 'Design' | 'Ai'

export interface BlogPost {
  id: number
  slug: string            // content/blog/{slug}.mdx 와 매칭
  title: string
  category: BlogCategory
  date: string            // 'YYYY-MM-DD' — 화면엔 미노출, 기록·정렬용으로 유지
  excerpt?: string
  tags?: string[]
  thumbnail?: string
  color?: string          // 상세 상단 배경색 (예: '#B31B1B') — 없으면 기본색
  textColor?: string      // 상단 글자색 (생략 시 배경 밝기로 자동 검정/흰색)
}

/*
  ⚠️ 레이아웃 확인용 샘플 글입니다. 실제 글이 생기면 교체하세요.
  본문은 content/blog/{slug}.mdx 에 작성합니다. (현재 sample-1.mdx 만 존재)
*/
export const posts: BlogPost[] = [
  { id: 1, slug: 'sample-1', title: 'AI 프롬프트는 어떻게 써야할까?', category: 'Ai',      date: '2026-11-20', tags: ['#AI', '#프롬프트'], excerpt: '프롬프트를 잘 쓰기 위한 기본 원칙을 정리합니다.', color: '#B31B1B' },
  { id: 2, slug: 'sample-2', title: 'AI 프롬프트는 어떻게 써야할까?', category: 'Article', date: '2026-11-18' },
  { id: 3, slug: 'sample-3', title: 'AI 프롬프트는 어떻게 써야할까?', category: 'Study',   date: '2026-11-15' },
  { id: 4, slug: 'sample-4', title: 'AI 프롬프트는 어떻게 써야할까?', category: 'Design',  date: '2026-11-12' },
  { id: 5, slug: 'sample-5', title: 'AI 프롬프트는 어떻게 써야할까?', category: 'Video',   date: '2026-11-10' },
  { id: 6, slug: 'sample-6', title: 'AI 프롬프트는 어떻게 써야할까?', category: 'Article', date: '2026-11-08' },
]

export function getPostBySlug(slug: string) {
  return posts.find(p => p.slug === slug)
}

export function getAllPostSlugs() {
  return posts.map(p => ({ slug: p.slug }))
}

/** '2026-11-20' → '2026.11.20' */
export function formatDate(raw?: string) {
  if (!raw) return ''
  const m = raw.trim().match(/^(\d{4})[-.]\s*(\d{1,2})[-.]\s*(\d{1,2})\.?$/)
  return m ? `${m[1]}.${m[2].padStart(2, '0')}.${m[3].padStart(2, '0')}` : raw
}
