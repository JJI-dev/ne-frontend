'use client'

import { useEffect } from 'react'

/*
  전역 스크롤 reveal
  - 페이지 어디서든 .reveal 클래스가 붙은 요소가 화면에 들어오면 .visible 부여
  - 필터 변경 / 페이지 이동으로 새로 생긴 요소도 MutationObserver로 자동 감지
  - AUTO_SELECTORS: 클래스를 직접 달기 어려운 MDX 본문은 "작은 단위(문단·제목·이미지)"에만 자동 부여
    ※ 섹션처럼 화면보다 긴 블록에 걸면 안 됨 → 끝까지 안 보이는 문제 발생
*/
const AUTO_SELECTORS: string[] = [
  // Work 상세는 @jji/ui RevealScope, Blog 상세는 @jji/ui PostDetail 이 자체 처리
]

export default function ScrollReveal() {
  useEffect(() => {
    const io = new IntersectionObserver(
      entries => entries.forEach(entry => {
        // 화면에 들어왔거나, 이미 위로 지나간 요소(스크롤 복원 등)는 바로 표시
        if (entry.isIntersecting || entry.boundingClientRect.bottom < 0) {
          entry.target.classList.add('visible')
          io.unobserve(entry.target)
        }
      }),
      // threshold 0: 요소 높이와 상관없이 1px만 들어와도 감지 (긴 요소도 안전)
      { threshold: 0, rootMargin: '0px 0px -8% 0px' }
    )

    const scan = (root: ParentNode) => {
      AUTO_SELECTORS.forEach(sel =>
        root.querySelectorAll(sel).forEach(el => el.classList.add('reveal'))
      )
      root.querySelectorAll('.reveal:not(.visible)').forEach(el => io.observe(el))
    }

    scan(document)

    // DOM 변경이 몰려도 프레임당 1회만 스캔
    let raf = 0
    const mo = new MutationObserver(() => {
      if (raf) return
      raf = requestAnimationFrame(() => { raf = 0; scan(document) })
    })
    mo.observe(document.body, { childList: true, subtree: true })

    return () => { io.disconnect(); mo.disconnect(); cancelAnimationFrame(raf) }
  }, [])

  return null
}
