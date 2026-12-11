'use client'

/*
  Work 목록 — 공통 레이아웃 @jji/ui CategoryGrid 사용 (Blog와 동일 레이아웃)
  ※ 추후 Work 레이아웃 변경 시 이 파일에서 CategoryGrid 대신 새 레이아웃으로 교체
*/
import { useState } from 'react'
import { CategoryGrid, GridTile } from '@jji/ui'
import { projects } from '@/app/work/data/work-content'
import SpotlightSearch from './SpotlightSearch'

// 시안 표기: Graphic (데이터의 'Graphics'와 같은 카테고리로 매칭)
const CATEGORIES = ['All', 'Illustration', 'Graphic', 'Video', 'Design', 'Ai', '.'] as const
type Project = typeof projects[number]

const norm = (v: string) => v.trim().toUpperCase().replace(/^GRAPHICS$/, 'GRAPHIC')
const matches = (p: Project, category: string) => {
  if (category === '.') return false // '.' 카테고리는 해당 게시물 없음
  const key = norm(category)
  return norm(p.category) === key || p.tags.some(t => norm(t) === key)
}

export default function WorkGrid() {
  const [searchOpen, setSearchOpen] = useState(false)

  return (
    // ne-work: 카테고리 Gmarket Sans Light 64px · 목록은 헤더 밑까지 · 검색 버튼은 '.' 아래 (globals.css)
    <div className="ne-work" style={{ ['--cat-count' as string]: CATEGORIES.length }}>
      <CategoryGrid
        categories={CATEGORIES}
        items={projects}
        getKey={p => p.id}
        matches={matches}
        onSearchClick={() => setSearchOpen(true)}
        emptyText="해당 카테고리의 작업물이 없습니다"
        renderItem={p => (
          <GridTile
            href={`/work/${p.slug}`}
            thumbnail={p.thumbnail}
            alt={p.title}
            badge={p.hasTbu ? 'TBU' : undefined}
            metaLeft={[['TITLE', p.title], ['YEAR', p.year]]}
            metaRight={[['CATEGORY', p.category], ['CLIENT', p.client || '-']]}
          />
        )}
      />
      <SpotlightSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  )
}
