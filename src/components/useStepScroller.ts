'use client'

/*
  useStepScroller — 페이지 맨 위에서 휠 · 스와이프 · 방향키 한 번 = 한 단계
  - 메인 슬라이드, About 장면에서 공통 사용
  - 마지막 단계에서 더 내리면 일반 스크롤(푸터로), 맨 위로 돌아와 더 올리면 이전 단계
  - 트랙패드 관성 스크롤로 여러 단계가 한꺼번에 넘어가지 않도록 '새 제스처'만 인정
*/
import { useCallback, useEffect, useRef, useState } from 'react'

export interface StepScrollerOptions {
  count: number
  /** 한 단계 넘긴 뒤 다음 입력을 받지 않는 시간(ms) — 애니메이션 길이에 맞춤 */
  lockMs: number
  /** true면 스와이프 무시 (3D 오브젝트를 누르고 있는 중 등) */
  busy?: () => boolean
  /** 맨 위에서 휠이 들어올 때마다 (넘김 여부와 상관없이) */
  onWheel?: (deltaY: number, index: number) => void
  /** 단계가 바뀐 직후 */
  onStep?: (next: number, prev: number, delta: number) => void
}

export function useStepScroller({ count, lockMs, busy, onWheel, onStep }: StepScrollerOptions) {
  const last = count - 1
  const [index, setIndex] = useState(0)
  const [dir, setDir] = useState<1 | -1>(1)
  const indexRef = useRef(0)
  const lockUntil = useRef(0)
  const cb = useRef({ busy, onWheel, onStep })
  cb.current = { busy, onWheel, onStep }

  const go = useCallback((next: number, delta = 0) => {
    const cur = indexRef.current
    if (next < 0 || next > last || next === cur) return
    const now = performance.now()
    if (now < lockUntil.current) return
    lockUntil.current = now + lockMs
    indexRef.current = next
    setDir(next > cur ? 1 : -1)
    setIndex(next)
    cb.current.onStep?.(next, cur, delta)
  }, [last, lockMs])

  useEffect(() => {
    const atTop = () => window.scrollY <= 2
    let lastT = 0, lastAbs = 0
    const freshGesture = (abs: number) => {
      const now = performance.now()
      const fresh = now - lastT > 220 || abs > lastAbs * 1.6 + 4
      lastT = now; lastAbs = abs
      return fresh
    }

    // 새로고침 등으로 아래쪽에서 시작하면 마지막 단계 상태로
    if (!atTop()) { indexRef.current = last; setIndex(last) }

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || !atTop()) return
      const d = Math.sign(e.deltaY)
      if (!d) return
      const cur = indexRef.current
      cb.current.onWheel?.(e.deltaY, cur)
      const fresh = freshGesture(Math.abs(e.deltaY))
      const locked = performance.now() < lockUntil.current
      // 마지막 → 푸터로: 마지막 단계로 넘어온 그 제스처의 관성은 막고, 새로 시작한 스크롤부터 자연스럽게 내려감
      if (d > 0 && cur === last) { if (locked || !fresh) e.preventDefault(); return }
      if (d < 0 && cur === 0) return
      e.preventDefault()
      if (!locked && fresh) go(cur + d, e.deltaY)
    }

    let startY = 0, tracking = false, decided = 0
    const onTouchStart = (e: TouchEvent) => {
      tracking = atTop() && e.touches.length === 1
      startY = e.touches[0]?.clientY ?? 0
      decided = 0
    }
    const onTouchMove = (e: TouchEvent) => {
      if (!tracking) return
      if (cb.current.busy?.()) { tracking = false; return }
      const dy = startY - (e.touches[0]?.clientY ?? startY)
      if (Math.abs(dy) < 6) return
      const d = dy > 0 ? 1 : -1
      const cur = indexRef.current
      if (!(d > 0 ? cur < last : cur > 0)) { tracking = false; return }
      decided = d
      if (e.cancelable) e.preventDefault()
    }
    const onTouchEnd = (e: TouchEvent) => {
      if (!tracking || !decided) return
      tracking = false
      const dy = startY - (e.changedTouches[0]?.clientY ?? startY)
      if (Math.abs(dy) > 40) go(indexRef.current + decided, dy)
    }

    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return
      if (!atTop()) return
      const cur = indexRef.current
      const down = e.key === 'ArrowDown' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey)
      const up = e.key === 'ArrowUp' || e.key === 'PageUp' || (e.key === ' ' && e.shiftKey)
      if (down && cur < last) { e.preventDefault(); go(cur + 1) }
      else if (up && cur > 0) { e.preventDefault(); go(cur - 1) }
    }

    window.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchmove', onTouchMove, { passive: false })
    window.addEventListener('touchend', onTouchEnd, { passive: true })
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('touchend', onTouchEnd)
      window.removeEventListener('keydown', onKey)
    }
  }, [go, last])

  return { index, dir, go, indexRef }
}
