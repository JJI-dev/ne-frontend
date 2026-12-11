'use client'

/*
  Contact — 찌네 헤드 3D + ( Let's talk ) + 안내 문구 + Email · Social + Project Request
  - 화면을 잠깐 고정하고, 스크롤하면 한글 문구가 헤드 아래쪽에서 헤드를 가로질러 위로 올라감
  - 문구가 헤드와 겹친 부분만 색이 바뀜: 같은 문구를 흰색으로 한 겹 더 두고,
    헤드 실루엣(3D 모델을 화면에 투영한 윤곽)으로 clip-path 를 매 프레임 갱신
  - Email: 누르면 복사 / Social · Project Request: 누르면 이동
  - Project Request 왼쪽 아이콘: 메인 2번 스타 윙 요술봉 3D (배경 카드 없이),
    글자에 마우스를 올리면 요술봉이 한 바퀴 돌고 흔들며 반짝이
  - 문구 속 쥐 이모티콘 꼬리는 계속 물결 (MouseEmoticon)
*/
import { useEffect, useRef, useState } from 'react'
import { motion, useScroll, useTransform } from 'framer-motion'
import ThreeStage from '@/components/three/ThreeStage'
import type { JjineController } from '@/components/three/jjineScene'
import type { StarWingController } from '@/components/three/starWingScene'
import MouseEmoticon from '@/components/MouseEmoticon'
import { useHideTopButton } from '@/components/useHideTopButton'
import './contact.css'

const EMAIL = 'ne@jji.kr'
const SOCIALS = [
  { label: 'Instagram', href: 'https://www.instagram.com/jji_ne_' },
  { label: 'Behance', href: 'https://www.behance.net/jjined17c' },
  { label: 'Twitter(X)', href: 'https://x.com/jji__ne' },
]

const createHead = (h: HTMLElement) =>
  // 별가루(2D 캔버스)는 스크롤 중 프레임을 많이 잡아먹어서 Contact에서는 끔
  import('@/components/three/jjineScene').then(m => m.createJjine(h, { url: '/models/jjine_head_web.glb', variant: 'head', sparkles: false }))

// 아이콘 크기라서 요술봉은 작게(fit) 두고 주변은 반짝이가 퍼질 여백, 가만히 있을 때 반짝이는 없음
const createWand = (h: HTMLElement) =>
  import('@/components/three/starWingScene').then(m => m.createStarWing(h, { tilt: 0.5, fit: 0.7, quiet: true }))

function Message() {
  return (
    <p className="ct-msg-text">
      작업문의는 아래 참고해서 보내주세요!<br />
      편하게 연락주세요. <MouseEmoticon /><br />
      여러분들의 연락을 기다리겠습니다.<br />
      누르면 복사, 이동됩니다.
    </p>
  )
}

export default function ContactView() {
  const stageRef = useRef<HTMLElement>(null)
  const invRef = useRef<HTMLDivElement>(null)
  const headRef = useRef<JjineController | null>(null)
  const [inView, setInView] = useState(true)
  const [ready, setReady] = useState(false)
  const [copied, setCopied] = useState(false)
  const reqRef = useRef<HTMLElement>(null)
  const wandRef = useRef<StarWingController | null>(null)
  const [reqInView, setReqInView] = useState(false)

  useHideTopButton(stageRef, 0.3)   // 고정 구간에서는 하단 Top 버튼이 문구와 겹치지 않게 숨김
  const { scrollYProgress } = useScroll({ target: stageRef, offset: ['start start', 'end end'] })
  // 문구: 스크롤하면 위로 (끝에서 천천히 멈춤)
  const msgY = useTransform(scrollYProgress, p => `${(-34 * (1 - (1 - p) * (1 - p))).toFixed(3)}vh`)
  // 고정이 풀리기 직전 화면 전체가 서서히 올라가기 시작 → 푸터로 넘어갈 때 툭 끊기지 않게
  const pinY = useTransform(scrollYProgress, p => { const t = Math.max(0, (p - 0.75) / 0.25); return `${(-t * t * 9.4).toFixed(3)}vh` })

  /* 화면 밖이면 3D 렌더 멈춤 */
  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const io = new IntersectionObserver(([en]) => setInView(en.isIntersecting))
    io.observe(el)
    return () => io.disconnect()
  }, [])

  /* 요술봉도 보일 때만 렌더 */
  useEffect(() => {
    const el = reqRef.current
    if (!el) return
    const io = new IntersectionObserver(([en]) => setReqInView(en.isIntersecting))
    io.observe(el)
    return () => io.disconnect()
  }, [])
  const wandHover = (on: boolean) => () => wandRef.current?.setHover(on)

  /* 헤드 실루엣 → 흰 문구 clip-path (매 프레임) */
  useEffect(() => {
    if (!ready || !inView) return
    let raf = 0
    const loop = () => {
      const inv = invRef.current, head = headRef.current
      if (inv && head) {
        const poly = head.silhouette()
        if (poly.length > 2) {
          const r = inv.getBoundingClientRect()
          inv.style.clipPath = `polygon(${poly.map(([x, y]) => `${Math.round(x - r.left)}px ${Math.round(y - r.top)}px`).join(',')})`
        } else inv.style.clipPath = 'inset(100%)'
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [ready, inView])

  const copyEmail = async () => {
    let ok = false
    try { await navigator.clipboard.writeText(EMAIL); ok = true } catch { /* 아래 방법으로 */ }
    if (!ok) {
      // 클립보드 API가 막힌 환경(권한·http 등)에서는 textarea + execCommand 로 복사
      try {
        const ta = document.createElement('textarea')
        ta.value = EMAIL
        ta.setAttribute('readonly', '')
        ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0'
        document.body.appendChild(ta)
        ta.select()
        ok = document.execCommand('copy')
        ta.remove()
      } catch { /* 복사 불가 */ }
    }
    if (!ok) return
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1800)
  }

  return (
    <div className="ct">
      <section ref={stageRef} className="ct-stage" style={{ position: 'relative' }} aria-label="Contact">
        <motion.div className="ct-pin" style={{ y: pinY }}>
          <h1 className="ct-talk">( Let&rsquo;s talk )</h1>
          <ThreeStage
            create={createHead}
            active={inView}
            controllerRef={headRef}
            onReady={() => setReady(true)}
            className="ct-head"
            ariaLabel="찌네 얼굴 3D — 눌러 보고 끌어 볼 수 있어요"
          />
          <motion.div className="ct-msg" style={{ y: msgY }}>
            <Message />
            <div ref={invRef} className="ct-msg-inv" aria-hidden style={{ clipPath: 'inset(100%)' }}>
              <Message />
            </div>
          </motion.div>
        </motion.div>
      </section>

      <section className="ct-info" aria-label="연락처">
        <dl className="ct-dl">
          <dt>Email.</dt>
          <dd>
            <button type="button" className="ct-link" onClick={copyEmail} aria-label={`${EMAIL} 복사`}>{EMAIL}</button>
            <span className={`ct-copied${copied ? ' is-on' : ''}`} role="status">{copied ? 'Copied!' : ''}</span>
          </dd>
          <dt>Social.</dt>
          <dd className="ct-socials">
            {SOCIALS.map(s => (
              <a key={s.label} className="ct-link" href={s.href} target="_blank" rel="noopener noreferrer">{s.label}</a>
            ))}
          </dd>
        </dl>
      </section>

      <section ref={reqRef} className="ct-req">
        <a href="https://req.jji.kr" target="_blank" rel="noopener noreferrer" className="ct-req-link"
          onPointerEnter={wandHover(true)} onPointerLeave={wandHover(false)}
          onFocus={wandHover(true)} onBlur={wandHover(false)}>
          <span className="ct-req-wand" aria-hidden>
            <ThreeStage create={createWand} active={reqInView} mountDelay={500} controllerRef={wandRef} className="ct-req-wand-3d" />
          </span>
          Project Request
        </a>
      </section>
    </div>
  )
}
