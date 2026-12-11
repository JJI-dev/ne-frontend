export interface Work {
  id: string
  slug: string
  title: string
  firstImpression?: string
  coverUrl?: string
  description: string
  excerpt: string
  category: 'Illustration' | 'Graphics' | 'Design' | 'Video' | 'Ai' | '.'
  client?: string
  year: string
  duration: string
  team: string[]
  tags: string[]
  images: string[]
  liveUrl?: string
  githubUrl?: string
  featured: boolean
  type?: string
  thumbnail?: string
  hasTbu?: boolean
}

const rawProjects: Work[] = [
  {
    id: '1',
    slug: 'past-archive',
    title: '과거 기록',
    firstImpression: '고등학교 시절부터 최근까지의 그림 기록을 모은 아카이브',
    coverUrl: '/images/projects/past/file1.png',
    description: '고등학교 때 그린 그림 공개',
    excerpt: '',
    category: 'Illustration',
    client: '-',
    year: '2019 ~ 2025',
    duration: '',
    team: [''],
    tags: [''],
    images: ['/images/projects/past/file1.png'],
    type: 'ETC',
    thumbnail:'/images/projects/past/file1.png',
    featured: true,
    hasTbu: false,
  },
  {
    id: '2',
    slug: '2026-100-day-challenge',
    title: '100일 챌린지',
    firstImpression: '2026년 100일 챌린지',
    coverUrl: '',
    description: '고등학교 때 그린 그림 공개',
    excerpt: '',
    category: 'Illustration',
    client: '-',
    year: '2026 ~ 2026',
    duration: '100일',
    team: [''],
    tags: [''],
    images: [''],
    type: 'ETC',
    thumbnail:'',
    featured: true,
    hasTbu: false,
  },
]

function getSortYear(year: string) {
  const matches = year.match(/\d{4}/g)
  if (!matches?.length) return 0
  return Math.max(...matches.map(value => Number(value)))
}

export const projects: Work[] = [...rawProjects].sort((left, right) => {
  const yearDifference = getSortYear(right.year) - getSortYear(left.year)
  if (yearDifference !== 0) return yearDifference
  return Number(right.id) - Number(left.id)
})

export function getWorkBySlug(slug: string): Work | undefined {
  return projects.find(p => p.slug === slug)
}
export function getAllWorks(): Work[] { return projects }
export function getFeaturedWorks(): Work[] { return projects.filter(p => p.featured) }
export function getAllWorkSlugs() { return projects.map(p => ({ slug: p.slug })) }
