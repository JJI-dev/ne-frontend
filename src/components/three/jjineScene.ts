// @ts-nocheck — jjine-cape.html / jjine-head.html(Three.js 데모)을 옮긴 코드라 내부 타입 검사는 생략
/*
  찌네 3D (케이프 전신 · 헤드) — Downloads/jjine-bundle 의 데모를 컴포넌트용으로 옮김
  - 꾹 누르기: 움푹 + 표정 > <  /  끌기: 늘어남 + 놀란 눈  /  놓기: 젤리처럼 출렁 + ^ ^
  - pulse(dy): 원래 스크롤에 반응하던 요술봉 별가루 · 회전 (메인 슬라이드에선 휠 입력으로 호출)
  - silhouette(): 화면 좌표 기준 실루엣 폴리곤 (Contact 글자 색 반전용)
  - 데모의 패널 · 해시 라우팅은 제거
*/
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { SceneController, ScenePoint } from './types'

export interface JjineOptions {
  /** /models/jjine_cape_web.glb | /models/jjine_head_web.glb */
  url: string
  /** 'head'면 바닥 그림자 없이 가까이 */
  variant: 'cape' | 'head'
  /** 요술봉 별가루 (기본 true) */
  sparkles?: boolean
}

export interface JjineController extends SceneController {
  /** 화면(client) 좌표 실루엣 — 수염 · 데칼 제외, 중심 기준 각도별 최외곽 점 */
  silhouette(): ScenePoint[]
}

const V3 = THREE.Vector3

const STAR_COLORS = ['#ffe49c', '#ffc9d6', '#ffffff', '#ffa3b6', '#c9ecc3', '#fff3cc']
const GLOW = '#ffd27a'

class Spring {
  x = new V3(); v = new V3(); t = new V3(); k = 160; c = 12
  step(dt) {
    const a = this.t.clone().sub(this.x).multiplyScalar(this.k).addScaledVector(this.v, -this.c)
    this.v.addScaledVector(a, dt); this.x.addScaledVector(this.v, dt)
  }
}

const MOODS = {
  normal:   { eye: 'normal',   mouth: 'normal',   blush: 0.75 },
  squish:   { eye: 'squish',   mouth: 'squish',   blush: 1 },
  surprise: { eye: 'surprise', mouth: 'surprise', blush: 0.85 },
  happy:    { eye: 'happy',    mouth: 'happy',    blush: 0.95 },
  wand:     { eye: 'happy',    mouth: 'happy',    blush: 0.9 },
}

export async function createJjine(host: HTMLElement, opts: JjineOptions): Promise<JjineController> {
  const head = opts.variant === 'head'
  const useFx = opts.sparkles !== false
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches

  /* ───────── 렌더러 / 씬 ───────── */
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.setClearColor(0x000000, 0)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  const canvas = renderer.domElement
  canvas.className = 'three-canvas'
  canvas.style.touchAction = 'pan-y'
  host.appendChild(canvas)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100)
  scene.add(new THREE.HemisphereLight(0xfff4fa, 0xd6cadf, 2.0))
  const key = new THREE.DirectionalLight(0xffffff, 1.7); key.position.set(3, 5, 6); scene.add(key)
  const rim = new THREE.DirectionalLight(0xffc4de, 1.2); rim.position.set(-4, 2, -3); scene.add(rim)

  const pivot = new THREE.Group(); scene.add(pivot)   // 발바닥 기준(찌그러짐 축)
  const root = new THREE.Group(); pivot.add(root)     // 변형 좌표계
  let parts = [], blushMats = [], rootY = 0, view = { cy: 0.3, h: 3.4, w: 2.6 }
  const eyes = { normal: [], blink: [], squish: [], surprise: [], happy: [] }
  const mouths = { normal: [], squish: [], surprise: [], happy: [] }

  /* 바닥 그림자 (케이프만) */
  const shadow = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128
    const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    gr.addColorStop(0, 'rgba(150,110,150,.35)'); gr.addColorStop(1, 'rgba(150,110,150,0)')
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128)
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.9), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }))
    m.rotation.x = -Math.PI / 2; m.visible = !head; scene.add(m); return m
  })()

  function fitCamera() {
    const fov = THREE.MathUtils.degToRad(camera.fov / 2), margin = 1.32
    const dH = (view.h * margin / 2) / Math.tan(fov), dW = (view.w * margin / 2) / (Math.tan(fov) * camera.aspect)
    const d = Math.max(head ? 4.4 : 7.2, dH, dW)
    camera.position.set(0, view.cy + 0.15, d); camera.lookAt(0, view.cy, 0)
  }

  /* ───────── 스프링 물리 ───────── */
  const pull = new Spring(), dent = new Spring(), squash = new Spring()
  const hit = new V3(0, 0.6, 1), hitN = new V3(0, 0, 1)

  /* ───────── GLB → 한 좌표계로 굽기 ───────── */
  const gltf = await new GLTFLoader().loadAsync(opts.url)
  gltf.scene.updateMatrixWorld(true)
  {
    const box = new THREE.Box3()
    gltf.scene.traverse(o => {
      if (!o.isMesh) return
      const g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld)
      const m = o.material, decal = !!m.map
      if (!m.userData.ready) {
        m.flatShading = !decal
        if (decal) { m.transparent = true; m.depthWrite = false; m.side = THREE.DoubleSide; m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -4 }
        if (m.name === 'cape' || m.name === 'frill') m.side = THREE.DoubleSide
        if (m.name === 'glassblue') { m.transparent = true; m.opacity = 0.6; m.depthWrite = false }
        if (m.name === 'glassmat') { m.transparent = true; m.opacity = 0.45; m.depthWrite = false }
        if (m.name === 'gem') { m.emissive = new THREE.Color(0xff9fd2); m.emissiveIntensity = 0.25 }
        m.needsUpdate = true; m.userData.ready = true
      }
      const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = decal ? 2 : 0
      g.computeBoundingBox(); if (!decal) box.union(g.boundingBox)
      g.computeBoundingSphere(); g.boundingSphere.radius *= 2.2
      root.add(mesh)
      parts.push({ mesh, base: g.attributes.position.array.slice(), dm: decal ? 0.45 : 1, outline: !decal && m.name !== 'whisker' })
      const [kind, k] = o.name.split('_')
      if (kind === 'eye' && eyes[k]) eyes[k].push(mesh)
      if (kind === 'mouth' && mouths[k]) mouths[k].push(mesh)
      if (kind === 'blush' && !blushMats.includes(m)) blushMats.push(m)
    })
    rootY = -box.min.y; pivot.position.y = box.min.y
    shadow.position.y = box.min.y - 0.01; shadow.userData.w = Math.max(box.max.x - box.min.x, 1.6) / 2.2
    view = { cy: (box.min.y + box.max.y) / 2, h: box.max.y - box.min.y, w: Math.max(box.max.x, -box.min.x) * 2 }
  }

  /* 변형: 누른 점 주변은 안으로, 끈 방향으로는 가우시안 영향으로 늘어남 */
  let wasIdle = false
  function deform() {
    const idle = pull.x.lengthSq() < 1e-7 && Math.abs(dent.x.x) < 1e-4 && pull.v.lengthSq() < 1e-7
    if (idle && wasIdle) return; wasIdle = idle
    const [hx, hy, hz] = [hit.x, hit.y, hit.z], [Dx, Dy, Dz] = [pull.x.x, pull.x.y, pull.x.z]
    const [nx, ny, nz] = [hitN.x, hitN.y, hitN.z], dd = dent.x.x, s2 = 2 * 0.62 * 0.62, r2 = 0.34 * 0.34
    for (const { mesh, base, dm } of parts) {
      const attr = mesh.geometry.attributes.position, a = attr.array
      for (let i = 0; i < base.length; i += 3) {
        const x = base[i], y = base[i + 1], z = base[i + 2], dx = x - hx, dy = y - hy, dz = z - hz, d2 = dx * dx + dy * dy + dz * dz
        const w = Math.exp(-d2 / s2), wd = Math.exp(-d2 / r2) * dd * dm
        a[i] = x + Dx * w - nx * wd; a[i + 1] = y + Dy * w - ny * wd; a[i + 2] = z + Dz * w - nz * wd
      }
      attr.needsUpdate = true
    }
  }

  /* ───────── 표정 ───────── */
  let mood = '', moodUntil = 0, blinkAt = 2, blinking = 0, blushT = 0.75, now = 0
  function show(eyeKey, mouthKey) {
    for (const k in eyes) eyes[k].forEach(m => (m.visible = k === eyeKey))
    for (const k in mouths) mouths[k].forEach(m => (m.visible = k === mouthKey))
  }
  function setMood(k, hold = 0) {
    moodUntil = hold ? now + hold : 0
    if (k === mood) return
    mood = k; const m = MOODS[k]; show(m.eye, m.mouth); blushT = m.blush
  }
  setMood('normal')
  squash.v.x -= 1.4   // 처음 나타날 때 통통

  /* ───────── 포인터: 누르기 / 끌기 / 놓기 ───────── */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), look = new THREE.Vector2(), plane = new THREE.Plane()
  let pressed = false, pid = null
  function pickAt(cx, cy) {
    const r = canvas.getBoundingClientRect()
    ndc.set((cx - r.left) / r.width * 2 - 1, -(cy - r.top) / r.height * 2 + 1)
    ray.setFromCamera(ndc, camera)
    return ray.intersectObjects(root.children, false).find(h => h.object.visible && !h.object.material.map && h.object.material.name !== 'whisker')
  }
  const onTouchStart = e => { if (pickAt(e.touches[0].clientX, e.touches[0].clientY)) e.preventDefault() }
  const onTouchMove = e => { if (pressed) e.preventDefault() }
  const onDown = e => {
    const h = pickAt(e.clientX, e.clientY); if (!h) return
    pressed = true; pid = e.pointerId; canvas.setPointerCapture(pid); canvas.dataset.grab = 'grabbing'
    pivot.updateMatrixWorld(true)
    hit.copy(root.worldToLocal(h.point.clone())); hitN.copy(h.face.normal).normalize()
    plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new V3()).negate(), h.point)
    pull.t.set(0, 0, 0); pull.k = 190; pull.c = 15
    dent.t.x = 0.22; dent.k = 260; dent.c = 15
    squash.t.x = 0.05; squash.v.x += 0.6; squash.k = 220; squash.c = 12
    setMood('squish')
  }
  const onMove = e => {
    look.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1)
    if (!pressed) { if (e.target === canvas && e.pointerType === 'mouse') canvas.dataset.grab = pickAt(e.clientX, e.clientY) ? 'grab' : ''; return }
    if (e.pointerId !== pid) return
    const r = canvas.getBoundingClientRect()
    ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1)
    ray.setFromCamera(ndc, camera)
    const w = ray.ray.intersectPlane(plane, new V3()); if (!w) return
    const d = root.worldToLocal(w).sub(hit), L = d.length(), maxL = 1.15
    if (L > 1e-5) d.multiplyScalar(maxL * Math.tanh(L / maxL) / L)
    pull.t.copy(d); dent.t.x = L > 0.25 ? 0.06 : 0.22
    setMood(L > 0.28 ? 'surprise' : 'squish')
  }
  const release = e => {
    if (!pressed || (e && e.pointerId !== pid)) return
    pressed = false; canvas.dataset.grab = 'grab'
    pull.t.set(0, 0, 0); pull.k = 120; pull.c = 4.2               // 낮은 감쇠 = 젤리처럼 출렁
    dent.t.x = 0; dent.k = 200; dent.c = 7
    squash.t.x = 0; squash.v.x -= 1.2 + pull.x.length() * 1.5; squash.k = 160; squash.c = 5
    setMood('happy', 1.5)
  }
  canvas.addEventListener('touchstart', onTouchStart, { passive: false })
  canvas.addEventListener('touchmove', onTouchMove, { passive: false })
  canvas.addEventListener('pointerdown', onDown)
  addEventListener('pointermove', onMove)
  addEventListener('pointerup', release)
  addEventListener('pointercancel', release)

  /* ───────── 요술봉 별가루 (fx 캔버스는 호스트보다 넓게) ───────── */
  const FX_PAD = 0.35
  const fx = document.createElement('canvas')
  fx.className = 'three-fx'
  fx.style.cssText = `position:absolute;left:${-FX_PAD * 100}%;top:${-FX_PAD * 100}%;width:${100 + FX_PAD * 200}%;height:${100 + FX_PAD * 200}%;pointer-events:none;z-index:2`
  if (useFx) host.appendChild(fx)
  const g2 = fx.getContext('2d')
  let dpr = 1, stars = [], trail = [], theta = -Math.PI / 2, spinV = 0, fxW = 0, fxH = 0, hostW = 0, hostH = 0
  function wandTip() {
    const R = hostW * 0.42
    return { x: hostW * FX_PAD + hostW / 2 + Math.cos(theta) * R, y: hostH * FX_PAD + hostH * 0.48 + Math.sin(theta) * R * 0.82 }
  }
  function pulse(dy) {
    if (!dy) return
    const prev = wandTip(); theta += dy * 0.0042; const tip = wandTip()
    spinV += dy * 0.0009
    if (!pressed) setMood('wand', 0.7)
    if (!useFx) return
    const n = Math.min(reduce ? 3 : 14, Math.ceil(Math.abs(dy) / 9))
    for (let i = 0; i < n; i++) {
      const f = i / n, x = prev.x + (tip.x - prev.x) * f, y = prev.y + (tip.y - prev.y) * f, a = Math.random() * Math.PI * 2, sp = 20 + Math.random() * 70
      stars.push({ x: x + (Math.random() - 0.5) * 14, y: y + (Math.random() - 0.5) * 14, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
        life: 0, max: 0.9 + Math.random() * 0.9, r: 3 + Math.random() * 8, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 4,
        pts: Math.random() < 0.55 ? 4 : 5, c: STAR_COLORS[(Math.random() * STAR_COLORS.length) | 0], tw: Math.random() * 6 })
    }
    if (stars.length > 320) stars.splice(0, stars.length - 320)
    trail.push({ x: tip.x, y: tip.y, t: now })
  }
  function starPath(x, y, r, pts, rot) {
    const inner = pts === 4 ? 0.36 : 0.45; g2.beginPath()
    for (let i = 0; i < pts * 2; i++) { const rr = i % 2 ? r * inner : r, a = rot + i * Math.PI / pts; g2[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr) }
    g2.closePath()
  }
  function starWing(x, y, r, flap) {   // 스타윙: 날개 달린 별
    g2.save(); g2.translate(x, y)
    for (const s of [-1, 1]) {
      g2.save(); g2.scale(s, 1); g2.rotate(-0.25 - flap * 0.35)
      g2.beginPath(); g2.moveTo(r * 0.5, 0)
      g2.bezierCurveTo(r * 1.1, -r * 1.2, r * 2.3, -r * 0.9, r * 2.1, -r * 0.2)
      g2.bezierCurveTo(r * 2.0, r * 0.15, r * 1.5, r * 0.1, r * 1.6, r * 0.4)
      g2.bezierCurveTo(r * 1.2, r * 0.5, r * 0.8, r * 0.3, r * 0.5, 0)
      g2.fillStyle = 'rgba(255,255,255,.95)'; g2.fill(); g2.restore()
    }
    g2.fillStyle = '#ffe49c'; starPath(0, 0, r, 5, -Math.PI / 2); g2.fill(); g2.restore()
  }
  let fxDirty = false
  function drawFx(dt) {
    if (!useFx) return
    trail = trail.filter(p => now - p.t < 0.35)
    stars = stars.filter(s => (s.life += dt) < s.max)
    if (!trail.length && !stars.length) { if (fxDirty) { g2.setTransform(1, 0, 0, 1, 0, 0); g2.clearRect(0, 0, fx.width, fx.height); fxDirty = false } return }
    fxDirty = true
    g2.setTransform(dpr, 0, 0, dpr, 0, 0); g2.clearRect(0, 0, fxW, fxH)
    if (trail.length > 1) {
      g2.lineCap = 'round'; g2.shadowColor = GLOW; g2.shadowBlur = 12
      for (let i = 1; i < trail.length; i++) {
        const k = 1 - (now - trail[i].t) / 0.35
        g2.globalAlpha = k * 0.8; g2.strokeStyle = STAR_COLORS[1]; g2.lineWidth = 2 + k * 4
        g2.beginPath(); g2.moveTo(trail[i - 1].x, trail[i - 1].y); g2.lineTo(trail[i].x, trail[i].y); g2.stroke()
      }
      g2.globalAlpha = 1; const t = trail[trail.length - 1]; g2.shadowBlur = 16
      starWing(t.x, t.y, 11, Math.sin(now * 22))
    }
    g2.shadowColor = GLOW
    for (const s of stars) {
      s.vx *= 0.97; s.vy = s.vy * 0.97 + 40 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.rot += s.vr * dt
      const k = s.life / s.max
      g2.globalAlpha = Math.min(1, (1 - k) * 1.6) * (0.65 + 0.35 * Math.sin(now * 14 + s.tw)); g2.fillStyle = s.c; g2.shadowBlur = 0
      starPath(s.x, s.y, s.r * (k < 0.15 ? k / 0.15 : 1), s.pts, s.rot); g2.fill()
    }
    g2.globalAlpha = 1; g2.shadowBlur = 0
  }

  /* ───────── 크기 맞춤 ───────── */
  const ro = new ResizeObserver(() => {
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return
    hostW = w; hostH = h
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); fitCamera()
    dpr = 1; fxW = w * (1 + FX_PAD * 2); fxH = h * (1 + FX_PAD * 2)   // 별가루는 1배율로 (2D 캔버스가 커서 성능 우선)
    fx.width = fxW * dpr; fx.height = fxH * dpr
    if (!running) renderOnce()
  })
  ro.observe(host)

  /* ───────── 루프 ───────── */
  let prevT = performance.now(), ry = 0, rx = 0, raf = 0, running = false
  function step(dt) {
    now += dt
    for (let i = 0, n = Math.ceil(dt / 0.004); i < n; i++) { const h = dt / n; pull.step(h); dent.step(h); squash.step(h) }
    if (moodUntil && now > moodUntil && !pressed) setMood('normal')
    if (mood === 'normal') {
      if (!blinking && now > blinkAt) { blinking = now; show('blink', 'normal') }
      if (blinking && now - blinking > 0.13) { blinking = 0; blinkAt = now + 2.2 + Math.random() * 3; show('normal', 'normal') }
    }
    for (const b of blushMats) b.opacity += (blushT - b.opacity) * Math.min(1, dt * 8)
    spinV *= Math.pow(0.04, dt)
    if (!pressed) { ry += ((look.x * 0.4) - ry) * Math.min(1, dt * 3); rx += ((-look.y * 0.15) - rx) * Math.min(1, dt * 3) }
    root.rotation.set(rx, ry + Math.sin(spinV) * 0.9, 0)
    const bob = reduce ? 0 : Math.sin(now * 1.7) * 0.045
    root.position.y = rootY + bob
    const sq = squash.x.x; pivot.scale.set(1 + sq * 0.6, 1 - sq, 1 + sq * 0.6)
    shadow.scale.setScalar((shadow.userData.w || 1) * (1 - bob * 1.5 + sq * 0.4))
    deform()
  }
  function renderOnce() { renderer.render(scene, camera) }
  function frame(t) {
    const dt = Math.min(0.05, (t - prevT) / 1000); prevT = t
    step(dt)
    renderOnce()
    drawFx(dt)
    raf = requestAnimationFrame(frame)
  }

  /* ───────── 실루엣 (각도별 최외곽 점) ───────── */
  const tmp = new V3(), BINS = 96
  function silhouette(): ScenePoint[] {
    const r = canvas.getBoundingClientRect()
    pivot.updateMatrixWorld(true)
    const m = root.matrixWorld, pts = []
    let cx = 0, cy = 0
    for (const p of parts) {
      if (!p.outline || !p.mesh.visible) continue
      const a = p.mesh.geometry.attributes.position.array
      for (let i = 0; i < a.length; i += 15) {   // 5개 중 1개 꼭짓점만 (윤곽 정확도엔 충분)
        tmp.set(a[i], a[i + 1], a[i + 2]).applyMatrix4(m).project(camera)
        const x = r.left + (tmp.x + 1) / 2 * r.width, y = r.top + (1 - tmp.y) / 2 * r.height
        pts.push(x, y); cx += x; cy += y
      }
    }
    const n = pts.length / 2; if (!n) return []
    cx /= n; cy /= n
    const best = new Float32Array(BINS).fill(-1), bx = new Float32Array(BINS), by = new Float32Array(BINS)
    for (let i = 0; i < pts.length; i += 2) {
      const dx = pts[i] - cx, dy = pts[i + 1] - cy, d = dx * dx + dy * dy
      const b = Math.floor(((Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2)) * BINS) % BINS
      if (d > best[b]) { best[b] = d; bx[b] = pts[i]; by[b] = pts[i + 1] }
    }
    const out: ScenePoint[] = []
    for (let b = 0; b < BINS; b++) if (best[b] >= 0) out.push([bx[b], by[b]])
    return out
  }

  return {
    setActive(active) {
      if (active === running) return
      running = active
      if (active) { spinV = 0; prevT = performance.now(); raf = requestAnimationFrame(frame) }   // 나타날 때는 정면
      else cancelAnimationFrame(raf)
    },
    pulse,
    isBusy: () => pressed,
    silhouette,
    dispose() {
      cancelAnimationFrame(raf); running = false
      ro.disconnect()
      removeEventListener('pointermove', onMove)
      removeEventListener('pointerup', release)
      removeEventListener('pointercancel', release)
      canvas.removeEventListener('touchstart', onTouchStart)
      canvas.removeEventListener('touchmove', onTouchMove)
      canvas.removeEventListener('pointerdown', onDown)
      scene.traverse(o => { if (o.isMesh) { o.geometry.dispose(); const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(mm => { mm.map?.dispose(); mm.dispose() }) } })
      renderer.dispose(); renderer.forceContextLoss()
      canvas.remove(); fx.remove()
    },
  }
}
