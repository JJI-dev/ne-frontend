/*
  작업 목록 피드 — https://ne.jji.kr/works.json
  jji.kr 포트폴리오가 이 목록을 가져가서 표시 (클릭 시 ne 상세로 이동)
  형식: @jji/ui WorkFeed
*/
import type { WorkFeed } from '@jji/ui'
import { projects } from '@/app/work/data/work-content'

export const dynamic = 'force-static'

const SITE_URL = 'https://ne.jji.kr'
const abs = (p?: string) => (!p ? undefined : p.startsWith('http') ? p : `${SITE_URL}${p}`)

export function GET() {
  const feed: WorkFeed = {
    site: 'ne',
    siteUrl: SITE_URL,
    updatedAt: new Date().toISOString(),
    items: projects.map(p => ({
      id: p.id,
      slug: p.slug,
      title: p.title,
      category: p.category,
      year: p.year,
      client: p.client || undefined,
      summary: p.firstImpression || p.excerpt || undefined,
      thumbnail: abs(p.thumbnail || p.coverUrl || undefined),
      url: `${SITE_URL}/work/${p.slug}`,
      tbu: p.hasTbu || undefined,
    })),
  }
  return Response.json(feed, { headers: { 'Access-Control-Allow-Origin': '*' } })
}
