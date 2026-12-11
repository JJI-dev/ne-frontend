'use client'

/*
  ThreeStage — 3D 씬을 div 하나에 붙이는 래퍼
  - create(host): 씬 생성 (three.js 모듈은 dynamic import로 필요할 때만 로드)
  - active: true일 때만 렌더 루프
  - mountDelay: 첫 화면이 아닌 슬라이드는 늦게 생성 (첫 로딩 부담 줄이기)
*/
import { useEffect, useRef, type CSSProperties, type MutableRefObject } from 'react'
import type { SceneController } from './types'

interface Props<C extends SceneController> {
  create: (host: HTMLElement) => Promise<C>
  active: boolean
  className?: string
  style?: CSSProperties
  /** 생성 지연(ms) — 0이면 바로 */
  mountDelay?: number
  controllerRef?: MutableRefObject<C | null>
  onReady?: (c: C) => void
  ariaLabel?: string
}

export default function ThreeStage<C extends SceneController>({
  create, active, className, style, mountDelay = 0, controllerRef, onReady, ariaLabel,
}: Props<C>) {
  const hostRef = useRef<HTMLDivElement>(null)
  const ctrl = useRef<C | null>(null)
  const activeRef = useRef(active)
  activeRef.current = active

  /* 생성 · 정리 (create는 마운트 시 한 번만 사용) */
  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    let cancelled = false
    let made: C | null = null

    const start = () => {
      create(host)
        .then(c => {
          if (cancelled) { c.dispose(); return }
          made = c
          ctrl.current = c
          if (controllerRef) controllerRef.current = c
          c.setActive(activeRef.current)
          host.dataset.ready = 'true'
          onReady?.(c)
        })
        .catch(err => {
          console.error('[ThreeStage] 3D 씬을 만들지 못했어요', err)
          host.dataset.ready = 'error'
        })
    }
    const timer = mountDelay > 0 ? window.setTimeout(start, mountDelay) : (start(), 0)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
      made?.dispose()
      ctrl.current = null
      if (controllerRef) controllerRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => { ctrl.current?.setActive(active) }, [active])

  return <div ref={hostRef} className={className} style={style} role="img" aria-label={ariaLabel} />
}
