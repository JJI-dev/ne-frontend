'use client'

/*
  About — 스크롤(휠 · 스와이프 · 방향키) 한 번에 애니메이션 한 단계 (itddaa.com/about 처럼 하나씩)
  위로 올리면 한 단계씩 되돌아감(이전 장면 복구), 마지막 단계에서 더 내리면 푸터로

  장면 1: 그라데이션 + 네 줄 (한 줄씩)                         — 4단계
  장면 2: 쥐 낙서가 그려지며 미루지 않기 → … → 해도 괜찮아!      — 4단계
  장면 3: 궤도 두 개 + 별 + 세 문장 (하나씩)                     — 3단계
  장면 4: 3번 장면 위로 가우시안(흐림) 패널이 겹쳐 올라오며 Information · Creator — 1단계
*/
import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { MOUSE_DOODLE_PATHS, StarSparkle } from '@/components/ne-icons'
import { useStepScroller } from '@/components/useStepScroller'
import './about.css'

/* [장면, 장면 안 단계] */
const BEATS: [scene: number, sub: number][] = [
  [0, 0], [0, 1], [0, 2], [0, 3],
  [1, 0], [1, 1], [1, 2], [1, 3],
  [2, 0], [2, 1], [2, 2],
  [3, 0],
]
const SCENES = 4
const ALL = 99   // 지나온 장면은 모든 단계가 보인 상태
const SKILLS = ['Illustration', 'Graphic', 'Video', 'Design', 'AI Image']

export default function AboutStory() {
  // 짧게 잠가서 스크롤하면 바로 다음 문구가 나옴 (관성 스크롤은 훅이 걸러냄)
  const { index, dir } = useStepScroller({ count: BEATS.length, lockMs: 320 })
  const [scene, sub] = BEATS[index]
  // 장면 i의 현재 단계 (-1: 아직 안 보임, ALL: 다 보임)
  const subOf = (i: number) => (i === scene ? sub : i < scene ? ALL : -1)
  // 위로 되돌아오는 중이면 타이핑 없이 바로 복구
  const instant = dir < 0

  return (
    <section className="ab" aria-label="About" aria-roledescription="carousel">
      <Scene1 on={scene === 0} sub={subOf(0)} instant={instant} />
      <Scene2 on={scene === 1} sub={subOf(1)} instant={instant} />
      {/* 3번 장면은 4번(가우시안 패널)이 올라오는 동안에도 뒤에 그대로 */}
      <Scene3 on={scene === 2 || scene === 3} sub={subOf(2)} instant={instant} under={scene === 3} />
      <Scene4 on={scene === 3} instant={instant} />
      <ol className="ab-steps" aria-hidden>
        {Array.from({ length: SCENES }, (_, i) => <li key={i} className={i === scene ? 'is-on' : ''} />)}
      </ol>
    </section>
  )
}

/* ── 공통 ── */
/* 장면이 사라지는(페이드아웃) 동안에는 내용을 그대로 두었다가 다 사라진 뒤에 정리
   → 지나온 장면은 다 보인 상태로 남아 있어서 위로 되돌아오면 그대로 복구됨 */
function useSceneSub(sub: number, on: boolean) {
  const [held, setHeld] = useState(sub)
  useEffect(() => {
    if (on || sub >= held) { setHeld(sub); return }
    const t = window.setTimeout(() => setHeld(sub), 900)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sub, on])
  return on || sub >= held ? sub : held
}

function Scene({ on, className, children }: { on: boolean; className: string; children: React.ReactNode }) {
  return <div className={`ab-scene ${className}${on ? ' is-on' : ''}`} aria-hidden={!on}>{children}</div>
}

/* 한 글자씩 타이핑 (마지막 칸은 무작위 글자가 잠깐 스침), instant면 바로 표시 */
const SCRAMBLE = '가나다라마바사아자차카타파하ㅋㅎ*+:;'
function Typer({ text, on, instant, delay = 0, speed = 26 }: { text: string; on: boolean; instant?: boolean; delay?: number; speed?: number }) {
  const reduce = useReducedMotion()
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!on) { setN(0); return }
    if (reduce || instant) { setN(text.length); return }
    let raf = 0
    const start = performance.now() + delay
    const tick = (t: number) => {
      const k = Math.max(0, Math.min(text.length, Math.floor((t - start) / speed)))
      setN(k)
      if (k < text.length) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // instant는 켜지는 순간의 값만 사용
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, text, delay, speed, reduce])
  const typing = n > 0 && n < text.length && text[n] !== ' '
  return (
    <span className="ty">
      <span className="ty-ghost" aria-hidden>{text}</span>
      <span className="ty-live" aria-label={text}>
        {text.slice(0, n)}
        {typing && <span className="ty-glyph">{SCRAMBLE[(Math.random() * SCRAMBLE.length) | 0]}</span>}
      </span>
    </span>
  )
}

/* ── 1. 그라데이션 + 네 줄 ── */
function Scene1({ on, sub, instant }: { on: boolean; sub: number; instant: boolean }) {
  const vis = useSceneSub(sub, on)
  const lines = [
    { t: '머릿속에 두지않고', ink: false },
    { t: '창작을 넘어', ink: true, under: true },
    { t: '기록하며', ink: false },
    { t: '감각을 찾다', ink: true },
  ]
  return (
    <Scene on={on} className="ab-s1">
      <div className={`ab-glow s-${Math.max(0, Math.min(vis, 3))}`} aria-hidden>
        <span className="ab-glow-a" /><span className="ab-glow-b" /><span className="ab-glow-c" />
      </div>
      <p className="ab-s1-lines">
        {lines.map((l, i) => {
          const shown = vis >= i
          return (
            <span key={i} className={`ab-s1-line${shown ? ' is-in' : ''}${l.ink ? ' is-ink' : ''}${l.under && shown ? ' is-under' : ''}`}>
              <Typer text={l.t} on={shown} instant={instant} />
            </span>
          )
        })}
      </p>
      <span className="ab-s1-dot" aria-hidden />
    </Scene>
  )
}

/* ── 2. 쥐 낙서 ── */
function Scene2({ on, sub, instant }: { on: boolean; sub: number; instant: boolean }) {
  const reduce = useReducedMotion()
  const fast = reduce || instant
  const vis = useSceneSub(sub, on)
  const texts = [
    { t: '더 이상 미루지 않기', cls: 'ab-s2-a' },
    { t: '미완성인채로', cls: 'ab-s2-b is-key' },
    { t: '완벽주의 성향 버려!', cls: 'ab-s2-c' },
    { t: '해도 괜찮아!', cls: 'ab-s2-d is-key' },
  ]
  return (
    <Scene on={on} className="ab-s2">
      <svg className="ab-doodle" viewBox="0 0 610 341" fill="none" aria-hidden>
        {MOUSE_DOODLE_PATHS.map((d, i) => {
          // 윤곽선은 1단계, 눈 · 수염 · 발은 2단계에서 차례로
          const show = i === 0 ? vis >= 0 : vis >= 1
          return (
            <motion.path key={i} d={d} stroke="#0a0a0a" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
              initial={false}
              animate={{ pathLength: show ? 1 : 0, opacity: show ? 1 : 0 }}
              transition={{
                pathLength: { duration: fast || !show ? 0.01 : i === 0 ? 1.6 : 0.35, delay: fast || !show ? 0 : i === 0 ? 0.1 : 0.15 + i * 0.07, ease: [0.65, 0, 0.35, 1] },
                opacity: { duration: 0.2 },
              }} />
          )
        })}
      </svg>
      {texts.map((x, i) => {
        const shown = vis >= i
        return (
          <span key={i} className={`ab-s2-t ${x.cls}${shown ? ' is-in' : ''}${i === 1 && shown ? ' is-under' : ''}`}>
            <Typer text={x.t} on={shown} instant={instant} />
          </span>
        )
      })}
    </Scene>
  )
}

/* ── 3. 궤도 + 별 + 세 문장 ── */
function Scene3({ on, sub, instant, under }: { on: boolean; sub: number; instant: boolean; under: boolean }) {
  const reduce = useReducedMotion()
  const fast = reduce || instant
  const blocks = [
    { cls: 'ab-s3-a', big: ['새로운 아이디어를', '발견하고,'], small: '창작의 길은 멀구나' },
    { cls: 'ab-s3-b', big: ['트렌드를 찾아보며,'], small: '세상에는 멋진 작품이 많고' },
    { cls: 'ab-s3-c', big: ['적용한다'], small: '피드백도 받기!' },
  ]
  const vis = useSceneSub(sub, on)
  const orbit = vis >= 0
  return (
    <Scene on={on} className={`ab-s3${under ? ' is-under' : ''}`}>
      <span className={`ab-s3-card${orbit ? ' is-in' : ''}`} aria-hidden />
      <svg className="ab-orbits" viewBox="0 0 1200 700" fill="none" aria-hidden>
        {[330, 395].map((cy, i) => (
          <motion.ellipse key={cy} cx="600" cy={cy} rx="520" ry="200" stroke="#8a8a8a" strokeWidth="1.2"
            initial={false} animate={{ pathLength: orbit ? 1 : 0 }}
            transition={{ duration: fast || !orbit ? 0.01 : 1.4, delay: fast || !orbit ? 0 : 0.1 + i * 0.2, ease: [0.65, 0, 0.35, 1] }} />
        ))}
      </svg>
      <span className={`ab-s3-star${orbit ? ' is-in' : ''}`} aria-hidden><StarSparkle /></span>
      {blocks.map((b, i) => {
        const shown = vis >= i
        return (
          <div key={i} className={`ab-s3-t ${b.cls}${shown ? ' is-in' : ''}`}>
            <p className="ab-big">
              {b.big.map((t, k) => (
                <span key={k}>{k > 0 && <br />}<Typer text={t} on={shown} instant={instant} delay={k * 200} /></span>
              ))}
            </p>
            <p className="ab-small"><Typer text={b.small} on={shown} instant={instant} delay={b.big.length * 200} speed={20} /></p>
          </div>
        )
      })}
    </Scene>
  )
}

/* ── 4. 3번 장면 위로 겹쳐 올라오는 가우시안 패널 + Information · Creator ── */
function Scene4({ on, instant }: { on: boolean; instant: boolean }) {
  return (
    <div className={`ab-s4${on ? ' is-on' : ''}`} aria-hidden={!on}>
      <div className="ab-s4-panel">
        <h2 className="ab-s4-info">Information</h2>
        <ul className="ab-s4-list">
          {SKILLS.map((k, i) => (
            <li key={k} style={{ transitionDelay: on && !instant ? `${0.25 + i * 0.06}s` : '0s' }}>{k}</li>
          ))}
        </ul>
        <p className="ab-s4-creator">Creator</p>
        <p className="ab-s4-desc"><Typer text="다재다능하게 작업하려고 노력하고 있습니다!" on={on} instant={instant} delay={350} speed={22} /></p>
      </div>
    </div>
  )
}
