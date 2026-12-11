'use client'

/*
  Rkgk — 크기가 제각각인 그림 벽 + 하단 고정 카테고리(mo 하단 메뉴처럼) + 클릭 팝업
  - 레이아웃: 20칸 그리드에 [6,4,4,6 | 9,4,7] 폭 패턴을 반복, 높이는 그림 원본 비율대로 (작은 행 단위로 쌓는 masonry)
    그림이 없을 때만 시안 박스 비율의 회색 자리표시
  - 카테고리 · 검색: 화면 하단에 붙어 있다가 목록이 끝나면 함께 올라감 (푸터는 가리지 않음)
  - 팝업: 클릭한 그림 자리에서 가운데 상자로 커지며 열림 (id-c.se archive 참고) — 그림 원본 비율·크기(화면보다 크면 맞춤)를 테두리까지 꽉 채움,
    제목 · 카테고리는 그림 위에 겹쳐 표시
    Esc · 바깥 클릭 · 쥐 머리 버튼으로 닫기, ← → 이동
*/
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'framer-motion'
import { rkgkItems, RKGK_CATEGORIES } from '@/app/rkgk/data/rkgk-content'
import { MouseHead, SearchGlyph } from '@/components/ne-icons'
import { useHideTopButton } from '@/components/useHideTopButton'
import MouseEmoticon, { hopMouse } from '@/components/MouseEmoticon'
import './rkgk.css'

const SPANS = [6, 4, 4, 6, 9, 4, 7]   // 시안 폭 비율 (20칸 기준)
// 그림이 아직 없을 때 쓰는 자리표시 비율 (시안 박스 크기)
const PLACEHOLDER: [number, number][] = [[659, 538], [421, 690], [421, 377], [729, 860], [1013, 578], [459, 578], [774, 700]]
const phRatio = (i: number) => { const [w, h] = PLACEHOLDER[i % PLACEHOLDER.length]; return w / h }
const ROW = 4                           // masonry 행 단위(px)
const EASE = [0.7, 0, 0.2, 1] as const

export default function RkgkGallery() {
  const [cat, setCat] = useState<string>('All')
  const [query, setQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)
  const reduce = useReducedMotion()
  const sectionRef = useRef<HTMLElement>(null)
  useHideTopButton(sectionRef)   // 하단 카테고리와 겹치지 않게, 목록 안에서는 Top 버튼 숨김

  const list = useMemo(() => {
    const q = query.trim().toLowerCase()
    return rkgkItems.filter(it =>
      (cat === 'All' || it.category === cat) &&
      (!q || it.title.toLowerCase().includes(q)))
  }, [cat, query])

  const openIndex = openId ? list.findIndex(i => i.id === openId) : -1
  const opened = openIndex >= 0 ? list[openIndex] : null
  const close = useCallback(() => setOpenId(null), [])
  const hopPrev = useRef<HTMLSpanElement>(null), hopNext = useRef<HTMLSpanElement>(null)
  const step = useCallback((d: number) => {
    if (openIndex < 0 || !list.length) return
    // 메인처럼: 다음 → 오른쪽 쥐, 이전 → 왼쪽 쥐가 폴짝
    if (d > 0) hopMouse(hopNext.current, 1)
    else hopMouse(hopPrev.current, -1)
    setOpenId(list[(openIndex + d + list.length) % list.length].id)
  }, [openIndex, list])

  /* masonry: 각 칸의 실제 높이 → grid-row span */
  const gridRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const grid = gridRef.current
    if (!grid) return
    const fit = () => {
      const gap = parseFloat(getComputedStyle(grid).getPropertyValue('--rk-gap')) || 16
      grid.querySelectorAll<HTMLElement>('.rk-cell').forEach(cell => {
        const inner = cell.firstElementChild as HTMLElement | null
        if (!inner) return
        cell.style.gridRowEnd = `span ${Math.ceil((inner.getBoundingClientRect().height + gap) / ROW)}`
      })
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(grid)
    grid.querySelectorAll('.rk-cell > *').forEach(el => ro.observe(el))
    return () => ro.disconnect()
  }, [list])

  /* 팝업 열린 동안: 스크롤 잠금 + 키보드 */
  useEffect(() => {
    if (!opened) return
    const prev = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
      else if (e.key === 'ArrowRight') step(1)
      else if (e.key === 'ArrowLeft') step(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => { document.documentElement.style.overflow = prev; window.removeEventListener('keydown', onKey) }
  }, [opened, close, step])

  return (
    <LayoutGroup>
      <section ref={sectionRef} className="rk" aria-label="Rkgk 그림 모음">
        {list.length === 0 ? (
          <p className="rk-empty">해당하는 그림이 없어요</p>
        ) : (
          <div ref={gridRef} className="rk-grid">
            {list.map((it, i) => (
              <div key={it.id} className="rk-cell" style={{ ['--span' as string]: SPANS[i % SPANS.length] }}>
                <motion.button
                  type="button"
                  className="rk-item"
                  onClick={() => setOpenId(it.id)}
                  initial={reduce ? false : { opacity: 0, y: 40, filter: 'blur(6px)' }}
                  whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  viewport={{ once: true, margin: '0px 0px -6% 0px' }}
                  transition={{ duration: 1, ease: [0.22, 1, 0.36, 1], delay: (i % 4) * 0.06 }}
                  aria-label={`${it.title} 크게 보기`}
                >
                  <motion.span layoutId={`rk-${it.id}`} className={`rk-thumb${it.image ? '' : ' is-ph'}`}
                    style={it.image ? undefined : { aspectRatio: phRatio(i) }}
                    transition={{ duration: 0.65, ease: EASE }}>
                    {it.image && <img src={it.image} alt="" loading="lazy" />}
                  </motion.span>
                  <span className="rk-cap">{it.title}</span>
                </motion.button>
              </div>
            ))}
          </div>
        )}

        {/* 하단 카테고리 · 검색 */}
        <div className="rk-bar">
          <nav className="rk-cats" aria-label="카테고리">
            {RKGK_CATEGORIES.map((c, i) => (
              <button key={c} type="button" className={`rk-cat${cat === c ? ' is-active' : ''}`} aria-pressed={cat === c}
                onClick={() => { setCat(c); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>
                {c}{i < RKGK_CATEGORIES.length - 1 && ','}
              </button>
            ))}
          </nav>
          <div className={`rk-search${searchOpen ? ' is-open' : ''}`}>
            <input
              value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={e => { if (e.key === 'Escape') { setQuery(''); setSearchOpen(false) } }}
              placeholder="제목 검색"
              aria-label="제목 검색"
              tabIndex={searchOpen ? 0 : -1}
              ref={el => { if (el && searchOpen) el.focus() }}
            />
            <button type="button" className="rk-search-btn" aria-label={searchOpen ? '검색 닫기' : '검색'}
              onClick={() => { if (searchOpen) setQuery(''); setSearchOpen(o => !o) }}>
              <SearchGlyph />
            </button>
          </div>
        </div>
      </section>

      {/* 팝업 */}
      <AnimatePresence>
        {opened && (
          <motion.div key="veil" className="rk-veil" onClick={close}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }}>
            <motion.div
              layoutId={`rk-${opened.id}`}
              className={`rk-modal${opened.image ? '' : ' is-ph'}`}
              style={opened.image ? undefined : { ['--r' as string]: phRatio(openIndex) }}
              role="dialog" aria-modal="true" aria-label={`${opened.title} · ${opened.category}`}
              onClick={e => e.stopPropagation()}
              transition={{ duration: 0.65, ease: EASE }}
            >
              {/* 그림(또는 회색 자리표시)이 상자 전체를 채움 — 원본 크기, 화면보다 크면 맞춤 */}
              {opened.image && (
                <motion.img key={opened.id} src={opened.image} alt={opened.title} className="rk-modal-img"
                  initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.2, duration: 0.4 } }} />
              )}
              <motion.div className="rk-modal-ui" key={`ui-${opened.id}`}
                initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.25, duration: 0.4 } }} exit={{ opacity: 0, transition: { duration: 0.15 } }}>
                {/* 제목 · 카테고리 — 그림 위에 겹쳐서 */}
                <p className="rk-modal-title">{opened.title}<span>{opened.category}{opened.year ? ` · ${opened.year}` : ''}</span></p>
                <button type="button" className="rk-close" onClick={close} autoFocus>
                  <MouseHead className="rk-close-head" />
                  <span>close</span>
                </button>
              </motion.div>
              {/* 좌우 쥐 — 그림이 바뀌어도 그대로 남아 있어야 폴짝이 보임 (위 UI는 그림마다 새로 그려짐)
                  메인 하단처럼 양옆 쥐, 왼쪽은 뒤집혀서 가운데를 봄 */}
              {list.length > 1 && (
                <motion.div className="rk-modal-nav"
                  initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.25, duration: 0.4 } }}>
                  <button type="button" className="rk-nav rk-nav--prev" onClick={() => step(-1)} aria-label="이전 그림">
                    <span ref={hopPrev} className="rk-nav-hop"><MouseEmoticon className="rk-nav-body" /></span>
                  </button>
                  <button type="button" className="rk-nav rk-nav--next" onClick={() => step(1)} aria-label="다음 그림">
                    <span ref={hopNext} className="rk-nav-hop"><MouseEmoticon className="rk-nav-body" /></span>
                  </button>
                </motion.div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </LayoutGroup>
  )
}
