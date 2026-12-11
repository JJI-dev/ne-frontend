'use client'

/*
  Blog 목록 — 지그재그 3열 (가운데 열만 아래로)
  - 카테고리 바: 투명, 스크롤 시 헤더 아래 고정되어 목록 위에 겹침
  - 등장 애니메이션: 전역 ScrollReveal (.reveal)
*/
import { useMemo, useState } from 'react'
import Link from 'next/link'
import { posts, type BlogPost } from '@/app/blog/data/blog-content'

const FILTERS = ['All', 'Article', 'Study', 'Video', 'Design', 'Ai'] as const
type Filter = typeof FILTERS[number]
const COLS = 3

/* 돋보기 — 작은 버전 (Work와 동일) */
const SearchIcon = () => (
  <svg width="30" height="30" viewBox="0 0 64 62" fill="none" aria-hidden>
    <rect x="35.918" y="30" width="36" height="10.8473" rx="4" transform="rotate(39.6266 35.918 30)" fill="black" />
    <circle cx="29" cy="29" r="26" fill="white" stroke="black" strokeWidth="6" />
  </svg>
)

export default function BlogList() {
  const [active, setActive]         = useState<Filter>('All')
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery]           = useState('')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return posts.filter(p =>
      (active === 'All' || p.category === active) &&
      (!q || p.title.toLowerCase().includes(q))
    )
  }, [active, query])

  // 열 단위로 분배 → 가운데 열만 아래로 내려 지그재그
  const columns = useMemo(() => {
    const cols: { post: BlogPost; index: number }[][] = Array.from({ length: COLS }, () => [])
    filtered.forEach((post, index) => cols[index % COLS].push({ post, index }))
    return cols
  }, [filtered])

  return (
    <>
      <div className="blog-top-spacer" />

      {/* 카테고리 바 — 투명, 스크롤 시 헤더 아래 고정 */}
      <div className="blog-bar">
        <nav className="blog-categories" aria-label="카테고리">
          {FILTERS.map((f, i) => (
            <button
              key={f}
              type="button"
              className={`blog-category${active === f ? ' is-active' : ''}`}
              aria-pressed={active === f}
              onClick={() => setActive(f)}
            >
              {i < FILTERS.length - 1 ? `${f},` : f}
            </button>
          ))}
        </nav>

        <div className="blog-search">
          {searchOpen && (
            <input
              autoFocus
              value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={e => { if (e.key === 'Escape') { setQuery(''); setSearchOpen(false) } }}
              placeholder="검색"
              aria-label="블로그 검색"
            />
          )}
          <button
            type="button"
            aria-label={searchOpen ? '검색 닫기' : '검색'}
            onClick={() => { if (searchOpen) setQuery(''); setSearchOpen(o => !o) }}
          >
            <SearchIcon />
          </button>
        </div>
      </div>

      {/* 목록 */}
      {filtered.length === 0 ? (
        <div className="blog-empty">해당 카테고리의 글이 없습니다</div>
      ) : (
        <div className="blog-grid" key={`${active}-${query}`}>
          {columns.map((col, c) => (
            <div key={c} className={`blog-col${c === 1 ? ' is-offset' : ''}`}>
              {col.map(({ post, index }) => (
                <Link key={post.id} href={`/blog/${post.slug}`} className={`blog-item reveal reveal-delay-${c + 1}`}>
                  <div className="blog-thumb" style={post.thumbnail ? undefined : { background: post.color }}>
                    {post.thumbnail && <img src={post.thumbnail} alt={post.title} />}
                  </div>
                  <div className="blog-caption">
                    <span className="num">{String(index + 1).padStart(2, '0')} -</span>
                    {post.title}
                  </div>
                </Link>
              ))}
            </div>
          ))}
        </div>
      )}
    </>
  )
}
