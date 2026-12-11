'use client'

/*
  쥐 이모티콘 < :3 )~ — 물결 꼬리(~)만 SVG로 바꿔서 파도처럼 계속 출렁이게
  - 꼬리 모양 · 굵기 · 높이는 Gmarket Sans Light 의 '~' 글자를 재서 맞춤 (1em = 1000)
      글자 폭 0.567em, 선 두께 약 0.048em, 물결 가운데는 기준선 위 0.32em
      → SVG는 높이 0.5em 상자를 기준선 위 0.07em에 올려서(globals.css .emo-tail) 가운데가 0.32em
  - 몸에 붙은 쪽은 조금, 끝으로 갈수록 크게 흔들리며 물결이 꼬리 끝 쪽으로 흘러감
  - 색은 글자색(currentColor)을 따라감 → Contact의 흰 글자 겹침에도 그대로
  - 움직임 줄이기 설정이면 멈춘 '~' 모양
*/
import { useReducedMotion } from 'framer-motion'

const W = 567, H = 500, MID = H / 2
const X0 = 95, X1 = 470, AMP = 58, STROKE = 48   // AMP: 글자보다 조금 크게 출렁
const SAMPLES = 24, FRAMES = 16

function tailPath(phase: number) {
  let d = ''
  for (let i = 0; i <= SAMPLES; i++) {
    const u = i / SAMPLES
    const env = 0.55 + 0.45 * u                                  // 몸 쪽은 작게, 끝은 크게
    const x = X0 + (X1 - X0) * u
    const y = MID - AMP * env * Math.sin(2 * Math.PI * (u - phase))
    d += `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`
  }
  return d
}

const REST = tailPath(0)
// 0 → 1 한 바퀴 (마지막 = 처음) → 끊김 없이 반복
const WAVE = Array.from({ length: FRAMES + 1 }, (_, k) => tailPath(k / FRAMES)).join(';')

export function WaveTail({ className }: { className?: string }) {
  const reduce = useReducedMotion()
  return (
    <svg className={`emo-tail${className ? ` ${className}` : ''}`} viewBox={`0 0 ${W} ${H}`} aria-hidden focusable="false">
      <path d={REST} fill="none" stroke="currentColor" strokeWidth={STROKE} strokeLinecap="round" strokeLinejoin="round">
        {!reduce && <animate attributeName="d" dur="1.5s" repeatCount="indefinite" values={WAVE} />}
      </path>
    </svg>
  )
}

/* 쥐 이모티콘 폴짝 — side 1: 오른쪽 쥐(왼쪽을 봄), -1: 왼쪽 쥐(뒤집혀서 오른쪽을 봄)
   보는 쪽으로 살짝 뛰었다가 제자리에 착지 (코가 들리도록 회전) — 메인 · Rkgk 팝업 공용 */
export function hopMouse(el: HTMLElement | null, side: 1 | -1) {
  if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const fx = (k: number) => `${(-k * side).toFixed(3)}em`, deg = (k: number) => `${(k * side).toFixed(1)}deg`
  el.getAnimations().forEach(a => a.cancel())
  el.animate([
    { transform: 'none', easing: 'ease-out' },
    { transform: 'translate(0, 0.05em) scale(1.07, 0.9)', offset: 0.16, easing: 'cubic-bezier(0.2, 0.8, 0.4, 1)' },          // 웅크림
    { transform: `translate(${fx(0.16)}, -0.32em) rotate(${deg(8)}) scale(0.96, 1.06)`, offset: 0.46, easing: 'cubic-bezier(0.6, 0, 0.8, 0.6)' },  // 폴짝 (올라가며 느려짐)
    { transform: `translate(${fx(0.05)}, 0) rotate(${deg(-3)}) scale(1.06, 0.92)`, offset: 0.7, easing: 'ease-out' },       // 착지 (떨어지며 빨라짐)
    { transform: `rotate(${deg(1)}) scale(0.99, 1.01)`, offset: 0.86, easing: 'ease-in-out' },
    { transform: 'none' },
  ], { duration: 820 })
}

/** < :3 )~ — 꼬리만 물결 */
export default function MouseEmoticon({ className }: { className?: string }) {
  return (
    <span className={`emo${className ? ` ${className}` : ''}`} aria-label="< :3 )~" role="img">
      <span aria-hidden>&lt; :3 )</span><WaveTail />
    </span>
  )
}
