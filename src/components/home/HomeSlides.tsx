'use client'

/*
  메인 — 3D 오브젝트 3장 슬라이드
  - 휠 · 스와이프 · 방향키 한 번 = 한 장 (1 → 2 → 3, 위로 가면 3 → 2 → 1)
  - 3번에서 한 번 더 내리면 일반 스크롤: 화면은 잠시 고정된 채 딸기가 반으로 쪼개지고
    문구 · 번호 · 아래 이모티콘이 양옆 끝으로 밀려난 다음 사라지고, 이어서 푸터가 올라옴
    (--sp 진행도 0 → 1에서 --mv 밀려남 · --fd 사라짐을 계산, 위로 올리면 반대로)
  - 왼쪽 문구 · 연도 · 이모티콘은 고정, 오브젝트 · 장식 선 · 번호만 바뀜
  - 아래 쥐 이모티콘: 다음 장으로 가면 오른쪽 쥐가, 이전 장으로 가면 왼쪽 쥐가 통째로 폴짝
    (꼬리 물결은 항상 출렁임 — MouseEmoticon)
*/
import { useEffect, useRef, useState } from 'react'
import ThreeStage from '@/components/three/ThreeStage'
import type { SceneController } from '@/components/three/types'
import type { StrawberryController } from '@/components/three/strawberryScene'
import { MouseHead, StarSparkle } from '@/components/ne-icons'
import MouseEmoticon, { hopMouse as hop } from '@/components/MouseEmoticon'
import { useStepScroller } from '@/components/useStepScroller'
import { useHideTopButton } from '@/components/useHideTopButton'
import './home.css'

type Create = (host: HTMLElement) => Promise<SceneController>

const SLIDES: { id: 'cape' | 'wand' | 'berry'; label: string; create: Create }[] = [
  {
    id: 'cape', label: '요술봉을 든 찌네 3D 캐릭터 — 눌러 보고 끌어 볼 수 있어요',
    create: h => import('@/components/three/jjineScene').then(m => m.createJjine(h, { url: '/models/jjine_cape_web.glb', variant: 'cape' })),
  },
  {
    id: 'wand', label: '스타 윙 젤리 요술봉 3D — 눌러 보고 끌어 볼 수 있어요',
    create: h => import('@/components/three/starWingScene').then(m => m.createStarWing(h, { tilt: 0.36 })),
  },
  {
    id: 'berry', label: '유리 딸기 쥐 말랑이 3D — 눌러 보고 끌어 볼 수 있어요',
    create: h => import('@/components/three/strawberryScene').then(m => m.createStrawberry(h)),
  },
]
const LAST = SLIDES.length - 1
const TRANSITION_MS = 1100
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

export default function HomeSlides() {
  const [leaving, setLeaving] = useState<number | null>(null)
  const refs = [useRef<SceneController | null>(null), useRef<SceneController | null>(null), useRef<SceneController | null>(null)]
  const sectionRef = useRef<HTMLElement>(null)
  const hopL = useRef<HTMLSpanElement>(null), hopR = useRef<HTMLSpanElement>(null)

  /* 휠 · 스와이프 · 방향키 한 번 = 한 장 */
  const { index: idx, indexRef: idxRef } = useStepScroller({
    count: SLIDES.length,
    lockMs: TRANSITION_MS,
    busy: () => refs.some(r => r.current?.isBusy()),
    onWheel: (dy, cur) => refs[cur].current?.pulse(dy),                 // 휠마다 별가루 · 살짝 회전
    onStep: (next, prev, dy) => {
      setLeaving(prev)
      if (next > prev) hop(hopR.current, 1)     // 다음 장 → 오른쪽 쥐
      else hop(hopL.current, -1)                // 이전 장 → 왼쪽 쥐
      window.setTimeout(() => refs[next].current?.pulse(dy || (next > prev ? 60 : -60)), 380)
    },
  })

  useEffect(() => {
    if (leaving === null) return
    const t = window.setTimeout(() => setLeaving(null), TRANSITION_MS + 150)
    return () => window.clearTimeout(t)
  }, [leaving])

  /* 3번 장에서 아래로 내려가면: 딸기가 반으로 + 문구가 양옆으로 (고정 구간 안의 진행도 --sp) */
  const wrapRef = useRef<HTMLDivElement>(null)
  useHideTopButton(wrapRef)   // 고정 구간에서는 하단 Top 버튼이 번호와 겹치지 않게 숨김
  useEffect(() => {
    let last = -1
    const onScroll = () => {
      const wrap = wrapRef.current, sec = sectionRef.current
      if (!wrap || !sec) return
      const dist = Math.max(1, wrap.offsetHeight - window.innerHeight)
      const p = idxRef.current === LAST ? Math.min(1, Math.max(0, window.scrollY / dist)) : 0
      if (Math.abs(p - last) < 0.001) return
      last = p
      // 앞부분(0 ~ 0.62)에서 양옆으로 밀려나고, 그 뒤(0.36 ~ 0.84)에 서서히 사라짐 → 끝부분은 쪼개진 딸기만 남은 채 푸터로
      const mv = 1 - Math.pow(1 - clamp01(p / 0.62), 3)
      const f = clamp01((p - 0.36) / 0.48), fd = f * f * (3 - 2 * f)
      sec.style.setProperty('--sp', p.toFixed(4))
      sec.style.setProperty('--mv', mv.toFixed(4))
      sec.style.setProperty('--fd', fd.toFixed(4))
      ;(refs[2].current as StrawberryController | null)?.setSplit(p * 1.15)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* 화면 밖(푸터까지 내려감)에서는 렌더 멈춤 */
  const [inView, setInView] = useState(true)
  useEffect(() => {
    const el = sectionRef.current
    if (!el) return
    const io = new IntersectionObserver(([en]) => setInView(en.isIntersecting), { threshold: 0 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const stateOf = (i: number) => (i === idx ? 'active' : i < idx ? 'before' : 'after')

  return (
    <div ref={wrapRef} className="home-wrap">
    <section ref={sectionRef} className="home" data-slide={SLIDES[idx].id} aria-roledescription="carousel" aria-label="메인 3D 작업">
      {/* 장면별 오브젝트 · 장식 */}
      {SLIDES.map((s, i) => (
        <div key={s.id} className={`home-slide home-slide--${s.id}`} data-state={stateOf(i)} aria-hidden={i !== idx}>
          <SlideDeco id={s.id} />
          <div className="home-stage">
            {s.id === 'wand' && <div className="home-backdrop" />}
            <ThreeStage
              create={s.create}
              active={inView && (i === idx || i === leaving)}
              mountDelay={i === 0 ? 0 : 900 + i * 700}
              controllerRef={refs[i]}
              className="home-three"
              ariaLabel={s.label}
            />
          </div>
        </div>
      ))}

      {/* 고정 문구 */}
      <h1 className="home-title">
        <span>창작</span>
        <span className="is-muted">((어떻게든))</span>
        <span>해보겠습니다</span>
      </h1>

      <p className="home-note">
        아이디어 한 땀<span className="is-pink">(;)</span> 생각하고,<br />빌드합니다.
      </p>

      <p className="home-year" aria-label="2026 ~ 2027">
        <span className="home-year-a">2026 ~</span>
        <span className="home-year-b">2027</span>
      </p>

      <div className="home-counter" aria-live="polite">
        <span className="home-counter-cur" aria-label={`${idx + 1}번째`}>
          <span style={{ transform: `translateY(${-idx}em)` }}>
            {SLIDES.map((_, i) => <span key={i}>{String(i + 1).padStart(2, '0')}</span>)}
          </span>
        </span>
        <span className="home-counter-sep">/</span>
        <span>{String(SLIDES.length).padStart(2, '0')}</span>
      </div>

      <span className="home-emoti home-emoti--l" aria-hidden>
        <span ref={hopL} className="home-emoti-hop"><MouseEmoticon className="home-emoti-body" /></span>
      </span>
      <span className="home-emoti home-emoti--r" aria-hidden>
        <span ref={hopR} className="home-emoti-hop"><MouseEmoticon className="home-emoti-body" /></span>
      </span>
    </section>
    </div>
  )
}

/* 장면별 장식 선 (시안 좌표 2296×1624 기준, 화면 비율에 맞춰 늘어남) */
function SlideDeco({ id }: { id: 'cape' | 'wand' | 'berry' }) {
  return (
    <>
      <svg className="home-deco" viewBox="0 0 2296 1624" preserveAspectRatio="none" aria-hidden>
        {id === 'cape' && (
          <path className="home-line" pathLength={1} d="M1290 1092 C1540 1096 1770 1036 1856 918 C1912 842 1918 786 1874 764" />
        )}
        {id === 'wand' && (
          <>
            <path className="home-line" pathLength={1} transform="rotate(-21 1219 838)"
              d="M671 838 A548 168 0 1 0 1767 838 A548 168 0 1 0 671 838" />
            <path className="home-line" pathLength={1} d="M1596 1018 L1958 953" />
          </>
        )}
      </svg>
      {id === 'wand' && <StarSparkle className="home-star" />}
      {/* 회색 쥐 머리 — Rkgk 팝업 닫기 버튼과 같은 모양 */}
      {id === 'berry' && <MouseHead className="home-dot" />}
    </>
  )
}
