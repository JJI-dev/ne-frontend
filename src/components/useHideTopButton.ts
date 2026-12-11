'use client'

/*
  @jji/ui TopButton(.top-btn, 화면 하단 가운데)이 고정 화면 내용과 겹칠 때 잠시 숨김
  - el의 아래 끝이 화면 아래(- slack × 화면 높이)보다 밑에 있는 동안(= 아직 고정 구간/목록 안) 숨김
  - 숨김 스타일: globals.css 의 html.ne-hide-top .top-btn
*/
import { useEffect, type RefObject } from 'react'

export function useHideTopButton(ref: RefObject<HTMLElement | null>, slack = 0) {
  useEffect(() => {
    const root = document.documentElement
    const update = () => {
      const el = ref.current
      if (!el) return
      root.classList.toggle('ne-hide-top', el.getBoundingClientRect().bottom > window.innerHeight * (1 - slack) + 4)
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
      root.classList.remove('ne-hide-top')
    }
  }, [ref, slack])
}
