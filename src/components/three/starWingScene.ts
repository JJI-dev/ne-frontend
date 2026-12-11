// @ts-nocheck — star-wing.html(Three.js 데모)을 옮긴 코드라 내부 타입 검사는 생략
/*
  스타 윙 젤리 요술봉 — Downloads/star-wing.html 을 컴포넌트용으로 옮김
  - 누르면 말랑, 끌면 쭉, 놓으면 출렁 + 반짝이
  - 원래 창 스크롤로 받던 회전·흔들림·반짝이는 pulse(dy)로 받음
  - 패널 · 사운드 제거, 캔버스 크기는 호스트 기준
  - setHover(true): 마법 부리기 — 한 바퀴 휙 돌고 흔들며 반짝이 (Contact의 Project Request 아이콘)
*/
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { TessellateModifier } from 'three/examples/jsm/modifiers/TessellateModifier.js'
import type { SceneController } from './types'

export interface StarWingOptions {
  /** 요술봉 기울기 (rad, 시계 방향 +) — 시안: 약 20° */
  tilt?: number
  /** 화면에서 차지하는 크기 (1 = 호스트에 꽉 차게) — 작게 두면 주변에 반짝이가 퍼질 여백이 생김 */
  fit?: number
  /** true면 가만히 있을 때 저절로 생기는 반짝이 없음 (아이콘용) */
  quiet?: boolean
}

export interface StarWingController extends SceneController {
  /** 마우스를 올리는 동안 마법 부리기 (돌고 · 흔들고 · 반짝이) */
  setHover(on: boolean): void
}

const V2 = THREE.Vector2, V3 = THREE.Vector3

export function createStarWing(host: HTMLElement, opts: StarWingOptions = {}): StarWingController {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches

  /* ---------- 렌더러 (배경 투명) ---------- */
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, premultipliedAlpha: true })
  renderer.setClearColor(0x000000, 0)
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.outputColorSpace = THREE.SRGBColorSpace
  const canvas = renderer.domElement
  canvas.className = 'three-canvas'
  canvas.style.touchAction = 'pan-y'
  host.appendChild(canvas)

  const scene = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(renderer)
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environment = envTex
  scene.add(new THREE.HemisphereLight(0xffffff, 0xffd6e8, 0.9))
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(2.5, 4, 5); scene.add(key)
  const rimL = new THREE.DirectionalLight(0xffb3d4, 1.2); rimL.position.set(-4, 1, -3); scene.add(rimL)

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100)
  camera.position.set(0, 0, 14)

  const tiltG = new THREE.Group(); tiltG.rotation.z = -(opts.tilt ?? 0.36); scene.add(tiltG)
  const root = new THREE.Group()    // 회전 · 부유
  const jelly = new THREE.Group()   // 전체 출렁임(스쿼시/스트레치)
  root.add(jelly); tiltG.add(root)

  /* ---------- 말랑 변형: 공유 유니폼 ---------- */
  const MAXP = 4
  const U = {
    uPokePos: { value: Array.from({ length: MAXP }, () => new V3()) },
    uPokeOff: { value: Array.from({ length: MAXP }, () => new V3()) },
    uPokeRad: { value: new Array(MAXP).fill(0.001) },
    uMagic: { value: 0 },
  }
  function patch(m, rim = 0.5, rimAlpha = 0.0, glow = 0xff9ecc) {
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U)
      sh.uniforms.uRim = { value: rim }; sh.uniforms.uRimA = { value: rimAlpha }; sh.uniforms.uGlow = { value: new THREE.Color(glow) }
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
          uniform vec3 uPokePos[${MAXP}]; uniform vec3 uPokeOff[${MAXP}]; uniform float uPokeRad[${MAXP}];
          varying float vDent;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          {
            vec3 wp = (modelMatrix * vec4(transformed,1.0)).xyz;
            vec3 disp = vec3(0.0);
            for(int i=0;i<${MAXP};i++){
              vec3 d = wp - uPokePos[i]; float r = uPokeRad[i];
              float w = exp(-dot(d,d)/(r*r));
              disp += uPokeOff[i]*w;
            }
            vDent = clamp(length(disp)*2.2,0.0,1.0);
            transformed += inverse(mat3(modelMatrix)) * disp;
          }`)
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform float uRim; uniform float uRimA; uniform float uMagic; uniform vec3 uGlow; varying float vDent;`)
        .replace('#include <dithering_fragment>', `#include <dithering_fragment>
          {
            float fr = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.4);
            vec3 pinkGlow = uGlow;
            gl_FragColor.rgb += pinkGlow * fr * (uRim + uMagic*0.6);
            gl_FragColor.rgb = mix(gl_FragColor.rgb, pinkGlow, vDent*0.28);
            gl_FragColor.a = clamp(gl_FragColor.a + fr*uRimA + vDent*0.15, 0.0, 1.0);
          }`)
    }
    return m
  }

  /* ---------- 재질 ---------- */
  const MAT = {
    jellySoft: () => patch(new THREE.MeshPhysicalMaterial({ color: 0xffc2dc, roughness: 0.08, transparent: true, opacity: 0.62,
      clearcoat: 1, clearcoatRoughness: 0.03, iridescence: 0.8, iridescenceIOR: 1.4, envMapIntensity: 1.3 }), 0.6, 0.4),
    glass: () => patch(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.03, transparent: true, opacity: 0.28, depthWrite: false,
      clearcoat: 1, iridescence: 0.9, iridescenceIOR: 1.35, envMapIntensity: 1.6, specularIntensity: 1 }), 0.45, 0.45),
    chrome: () => patch(new THREE.MeshPhysicalMaterial({ color: 0xd4d3db, metalness: 1, roughness: 0.1, envMapIntensity: 1.3, clearcoat: 0.6 }), 0.12),
    // 웜톤 파스텔 핑크 젬 (#FFA3B6 계열)
    gem: () => patch(new THREE.MeshPhysicalMaterial({ toneMapped: false, color: 0xd85060, emissive: 0xff97a0, emissiveIntensity: 0.5, roughness: 0.06,
      transparent: true, opacity: 0.62, flatShading: true, clearcoat: 0.4, iridescence: 0.15, iridescenceIOR: 1.4, envMapIntensity: 0.35, specularIntensity: 0.4 }), 0.35, 0.45, 0xffc6d2),
  }

  /* ---------- 지오메트리 도우미 ---------- */
  function puffy(shape, o = {}) {
    let g = new THREE.ExtrudeGeometry(shape, { depth: o.depth ?? 0.04, steps: 1, bevelEnabled: true,
      bevelThickness: o.bt ?? 0.16, bevelSize: o.bs ?? 0.1, bevelSegments: o.bseg ?? 8, curveSegments: o.cs ?? 14 })
    g.deleteAttribute('normal'); g.deleteAttribute('uv')
    g = mergeVertices(g, 1e-4)
    g.computeVertexNormals()
    g.center()
    if (o.tess !== 0) g = new TessellateModifier(o.tess ?? 0.09, 7).modify(g)
    return g
  }
  function lathe(len, rb, rt, bulge = 0) {
    const p = [], cap = 10, body = 36
    for (let i = 0; i <= cap; i++) { const a = -Math.PI / 2 + i / cap * Math.PI / 2; p.push(new V2(Math.cos(a) * rb + 1e-4, rb + Math.sin(a) * rb)) }
    for (let i = 1; i < body; i++) { const t = i / body; p.push(new V2(rb + (rt - rb) * t + bulge * Math.sin(Math.PI * t), rb + t * (len - rb - rt))) }
    for (let i = 0; i <= cap; i++) { const a = i / cap * Math.PI / 2; p.push(new V2(Math.cos(a) * rt + 1e-4, len - rt + Math.sin(a) * rt)) }
    return new THREE.LatheGeometry(p, 56)
  }
  const sphere = (r) => new THREE.SphereGeometry(r, 64, 48)
  const torus = (R, r) => new THREE.TorusGeometry(R, r, 28, 96)
  function mesh(geo, mat, x = 0, y = 0, z = 0, parent = jelly) {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m
  }
  function wingShape() {
    const w = new THREE.Shape()
    w.moveTo(0, 0)
    w.bezierCurveTo(0.25, 0.5, 0.85, 0.78, 1.5, 0.62)
    w.quadraticCurveTo(1.6, 0.36, 1.26, 0.32)
    w.quadraticCurveTo(1.34, 0.06, 0.96, 0.07)
    w.quadraticCurveTo(0.98, -0.18, 0.6, -0.14)
    w.quadraticCurveTo(0.44, -0.32, 0.14, -0.16)
    w.quadraticCurveTo(-0.02, -0.08, 0, 0)
    return w
  }
  function wings(mat, y, z, s, gap) {
    const g = puffy(wingShape(), { bt: 0.1, bs: 0.06, bseg: 6, depth: 0.03, tess: 0.1 })
    g.translate(0.78, 0, 0)
    const r = mesh(g, mat, gap, y, z); r.scale.setScalar(s); r.rotation.z = 0.12
    const l = mesh(g, mat, -gap, y, z); l.scale.set(-s, s, s); l.rotation.z = -0.12
  }

  /* ---------- 스타 윙 ---------- */
  {
    const sp = new THREE.Shape()
    const T = 0.62, I = 0.16
    sp.moveTo(0, T); sp.quadraticCurveTo(I, I, T, 0); sp.quadraticCurveTo(I, -I, 0, -T)
    sp.quadraticCurveTo(-I, -I, -T, 0); sp.quadraticCurveTo(-I, I, 0, T)
    const g = mesh(puffy(sp, { bt: 0.22, bs: 0.05, bseg: 3, cs: 10, tess: 0.1 }), MAT.gem(), 0, 1.35, 0.05)
    g.rotation.z = 0.08;
    [[0.2, 0.2], [-0.2, 0.2], [0.2, -0.2], [-0.2, -0.2]].forEach(([x, y]) => mesh(sphere(0.055), MAT.chrome(), x, 1.35 + y, 0.18))
    mesh(torus(0.72, 0.03), MAT.chrome(), 0, 1.35, -0.12).scale.set(1, 0.45, 1)
    wings(MAT.chrome(), 1.42, -0.12, 0.72, 0.5)
    mesh(sphere(0.18), MAT.glass(), 0, 0.55, 0)
    mesh(sphere(0.1), MAT.jellySoft(), 0, 0.55, 0)
    mesh(torus(0.19, 0.03), MAT.chrome(), 0, 0.55, 0)
    mesh(lathe(2.5, 0.085, 0.085, 0.01), MAT.chrome(), 0, -2.1, 0)
    mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 40), MAT.chrome(), 0, -1.85, 0)
    mesh(sphere(0.12), MAT.chrome(), 0, -2.12, 0)
  }
  const pop = { v: 0.6, vel: 0 }   // 처음 나타날 때 뿅

  /* ---------- 반짝이 파티클 ---------- */
  const PMAX = 500
  const pPos = new Float32Array(PMAX * 3), pCol = new Float32Array(PMAX * 3), pSize = new Float32Array(PMAX), pAlpha = new Float32Array(PMAX)
  const pVel = Array.from({ length: PMAX }, () => new V3()), pLife = new Float32Array(PMAX), pMax = new Float32Array(PMAX)
  let pHead = 0
  const pGeo = new THREE.BufferGeometry()
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3))
  pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3))
  pGeo.setAttribute('aSize', new THREE.BufferAttribute(pSize, 1))
  pGeo.setAttribute('aAlpha', new THREE.BufferAttribute(pAlpha, 1))
  function sparkleTex() {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)')
    x.fillStyle = g; x.beginPath(); x.arc(64, 64, 26, 0, Math.PI * 2); x.fill()
    x.fillStyle = '#fff'; x.beginPath()
    x.moveTo(64, 0); x.quadraticCurveTo(70, 58, 128, 64); x.quadraticCurveTo(70, 70, 64, 128); x.quadraticCurveTo(58, 70, 0, 64); x.quadraticCurveTo(58, 58, 64, 0); x.fill()
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
  }
  const pMat = new THREE.ShaderMaterial({
    uniforms: { uTex: { value: sparkleTex() }, uPR: { value: renderer.getPixelRatio() } },
    vertexShader: `uniform float uPR; attribute float aSize; attribute float aAlpha; varying float vA; varying vec3 vC;
      void main(){ vC = color; vA = aAlpha; vec4 mv = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*mv; gl_PointSize = aSize*uPR*(260.0/-mv.z); }`,
    fragmentShader: `uniform sampler2D uTex; varying float vA; varying vec3 vC;
      void main(){ vec4 t = texture2D(uTex, gl_PointCoord); gl_FragColor = vec4(vC, t.a*vA);
#include <colorspace_fragment>
}`,
    transparent: true, depthWrite: false, vertexColors: true,
  })
  const points = new THREE.Points(pGeo, pMat); points.frustumCulled = false; scene.add(points)
  const PALETTE = [0xff8fbf, 0xffb3d4, 0xffa3b6, 0xb3b1bd, 0xffd6e8, 0xe9669f].map(c => new THREE.Color(c))
  const headPos = new V3()
  function spawn(origin, vel, size = 0.5, life = 1.4) {
    const i = pHead; pHead = (pHead + 1) % PMAX
    pPos.set([origin.x, origin.y, origin.z], i * 3); pVel[i].copy(vel)
    const c = PALETTE[(Math.random() * PALETTE.length) | 0]; pCol.set([c.r, c.g, c.b], i * 3)
    pSize[i] = size * (0.5 + Math.random()); pLife[i] = pMax[i] = life * (0.6 + Math.random() * 0.6)
  }
  function burst(n, swirl = 0) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2, r = 0.3 + Math.random() * 0.8, up = (Math.random() - 0.3) * 1.2
      const o = new V3(Math.cos(a) * r, up, Math.sin(a) * r).add(headPos)
      const v = new V3(Math.cos(a), Math.random() * 0.8, Math.sin(a)).multiplyScalar(0.6 + Math.random() * 1.2)
      if (swirl) v.add(new V3(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(swirl))
      spawn(o, v)
    }
  }
  function updateParticles(dt) {
    for (let i = 0; i < PMAX; i++) {
      if (pLife[i] <= 0) { pAlpha[i] = 0; continue }
      pLife[i] -= dt; const k = Math.max(0, pLife[i] / pMax[i])
      pVel[i].multiplyScalar(1 - 1.6 * dt); pVel[i].y -= 0.35 * dt
      pPos[i * 3] += pVel[i].x * dt; pPos[i * 3 + 1] += pVel[i].y * dt; pPos[i * 3 + 2] += pVel[i].z * dt
      pAlpha[i] = Math.sin(k * Math.PI) * (0.7 + 0.3 * Math.sin(performance.now() * 0.02 + i))
    }
    pGeo.attributes.position.needsUpdate = pGeo.attributes.aAlpha.needsUpdate = pGeo.attributes.color.needsUpdate = pGeo.attributes.aSize.needsUpdate = true
  }

  /* ---------- 말랑 물리 (스프링) ---------- */
  const pokes = Array.from({ length: MAXP }, () => ({ local: new V3(), off: new V3(), vel: new V3(), target: new V3(), rad: 0.45, radT: 0.45, active: false, t: 0 }))
  const squash = { v: 0, vel: 0 }, sway = { v: 0, vel: 0 }
  const ray = new THREE.Raycaster(), ndc = new V2()
  let press = null
  let orbit = null; let userYaw = 0, userPitch = 0, yawVel = 0

  function toNDC(e) { const r = canvas.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1) }
  function hitWand(e) { toNDC(e); ray.setFromCamera(ndc, camera); return ray.intersectObjects(jelly.children, true)[0] || null }
  const invQ = new THREE.Quaternion(), wq = new THREE.Quaternion()
  function worldToLocalDir(v) { root.getWorldQuaternion(wq); invQ.copy(wq).invert(); return v.clone().applyQuaternion(invQ) }

  const onTouchStart = e => { const t = e.touches[0]; if (t && hitWand(t)) e.preventDefault() }
  const onDown = e => {
    const h = hitWand(e)
    if (h) {
      const p = pokes.find(q => !q.active) || pokes.reduce((a, b) => (a.t < b.t ? a : b))
      p.active = true; p.t = performance.now()
      p.local.copy(jelly.worldToLocal(h.point.clone()))
      p.off.set(0, 0, 0); p.vel.set(0, 0, 0); p.rad = p.radT = 0.42
      const dent = worldToLocalDir(ray.ray.direction.clone().multiplyScalar(0.24))
      p.target.copy(dent)
      const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(new V3()).negate(), h.point)
      press = { poke: p, start: h.point.clone(), plane, dent, len: 0 }
      squash.vel -= 1.2
      canvas.setPointerCapture(e.pointerId); canvas.dataset.grab = 'grabbing'
    } else if (e.pointerType === 'mouse' || e.pointerType === 'pen') {
      orbit = { x: e.clientX, y: e.clientY, t: performance.now() }
      canvas.setPointerCapture(e.pointerId); canvas.dataset.grab = 'grabbing'
    }
  }
  const onMove = e => {
    if (press) {
      toNDC(e); ray.setFromCamera(ndc, camera)
      const cur = new V3()
      if (ray.ray.intersectPlane(press.plane, cur)) {
        const drag = cur.sub(press.start)
        const len = drag.length(); press.len = len
        const maxL = 1.35; if (len > maxL) drag.multiplyScalar(maxL / len)
        const stretch = worldToLocalDir(drag.multiplyScalar(0.85))
        press.poke.target.copy(press.dent).multiplyScalar(Math.max(0.25, 1 - len)).add(stretch)
        press.poke.radT = 0.42 + 0.38 * Math.min(len, 1.4)
      }
    } else if (orbit) {
      const dx = e.clientX - orbit.x, dy = e.clientY - orbit.y
      userYaw += dx * 0.008; userPitch = THREE.MathUtils.clamp(userPitch + dy * 0.004, -0.5, 0.5)
      yawVel = dx * 0.008 / Math.max(1, (performance.now() - orbit.t) / 16)
      orbit.x = e.clientX; orbit.y = e.clientY; orbit.t = performance.now()
    } else if (e.pointerType === 'mouse') {
      canvas.dataset.grab = hitWand(e) ? 'grab' : ''
    }
  }
  const release = () => {
    if (press) {
      const s = Math.min(1.5, press.len + 0.3)
      press.poke.target.set(0, 0, 0); press.poke.radT = Math.max(press.poke.rad, 0.5)
      squash.vel += 3.2 * s; sway.vel += (Math.random() - 0.5) * 3 * s
      burst(Math.round(6 + s * 10))
      press = null
    }
    orbit = null; canvas.dataset.grab = ''
  }
  canvas.addEventListener('touchstart', onTouchStart, { passive: false })
  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerup', release)
  canvas.addEventListener('pointercancel', release)

  function springStep(x, v, target, k, c, dt) { const a = (target - x) * k - v * c; v += a * dt; x += v * dt; return [x, v] }

  /* ---------- 레이아웃: 호스트 크기에 맞춤 ---------- */
  function layout() {
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    const fit = opts.fit ?? 1
    const needH = 5.6 / 0.86 / fit, needW = 3.4 / 0.88 / fit
    camera.position.z = Math.max(needH / 2 / tanH, needW / 2 / (tanH * camera.aspect))
    camera.updateProjectionMatrix()
    pMat.uniforms.uPR.value = renderer.getPixelRatio()
    if (!running) renderer.render(scene, camera)
  }
  const ro = new ResizeObserver(layout); ro.observe(host)

  /* ---------- 가상 스크롤 (pulse) ---------- */
  let scrollVel = 0, scrollYaw = 0, yawTarget = 0, pending = 0
  function pulse(dy) { pending += dy; yawTarget += dy * 0.0035 }

  /* ---------- 마우스 올림 (setHover) ---------- */
  let hover = false, hoverAmt = 0
  function setHover(on) {
    if (on === hover) return
    hover = on
    if (on && !reduce) {
      yawVel += 0.34                     // 한 바퀴 휙 → 멈추면 정면으로 돌아옴
      squash.vel -= 2.4; sway.vel += 3.2
      headPos.set(0, 1.6, 0); jelly.localToWorld(headPos)
      burst(16, 1.4)
    }
  }

  /* ---------- 루프 ---------- */
  const clock = new THREE.Clock(false)
  const tmpW = new V3()
  let raf = 0, running = false
  function tick() {
    const dt = Math.min(clock.getDelta(), 1 / 30), t = clock.elapsedTime

    const dy = pending; pending = 0
    scrollVel += (dy - scrollVel) * 0.18
    const sv = Math.min(1, Math.abs(scrollVel) / 40)
    scrollYaw += (yawTarget - scrollYaw) * 0.08

    // 자동 회전 없음 — 돌려 본 뒤 손을 놓으면 가장 가까운 정면으로 천천히 돌아옴
    if (!orbit) {
      userYaw += yawVel; yawVel *= 0.94
      if (!press && Math.abs(yawVel) < 0.004) {
        const front = Math.round(userYaw / (Math.PI * 2)) * Math.PI * 2
        userYaw += (front - userYaw) * Math.min(1, dt * 1.6)
        userPitch += (0 - userPitch) * Math.min(1, dt * 1.6)
      }
    }
    yawTarget *= Math.pow(0.3, dt)   // 휠로 돌아간 만큼도 정면으로 복귀
    root.rotation.y = userYaw + scrollYaw + Math.sin(t * 0.6) * 0.08
    root.rotation.x = userPitch * 0.6 + Math.sin(t * 0.8) * 0.03
    root.position.y = reduce ? 0 : Math.sin(t * 1.2) * 0.06

    ;[squash.v, squash.vel] = springStep(squash.v, squash.vel, 0, 120, 5.5, dt)
    ;[sway.v, sway.vel] = springStep(sway.v, sway.vel, THREE.MathUtils.clamp(-scrollVel * 0.004, -0.25, 0.25), 70, 4, dt)
    ;[pop.v, pop.vel] = springStep(pop.v, pop.vel, 1, 160, 9, dt)
    const s = squash.v * 0.06
    jelly.scale.set((1 - s * 0.5) * pop.v, (1 + s) * pop.v, (1 - s * 0.5) * pop.v)
    root.rotation.z = sway.v * 0.35
    hoverAmt += ((hover ? 1 : 0) - hoverAmt) * Math.min(1, dt * 6)
    if (!reduce) root.rotation.z += hoverAmt * Math.sin(t * 7.5) * 0.14   // 마법 부리듯 휘휘

    const steps = 3, h = dt / steps
    root.updateMatrixWorld(true)
    root.getWorldQuaternion(wq)
    pokes.forEach((p, i) => {
      if (!p.active) { U.uPokeOff.value[i].set(0, 0, 0); U.uPokeRad.value[i] = 0.001; return }
      const held = press && press.poke === p
      const k = held ? 420 : 210, c = held ? 34 : 6.5
      for (let n = 0; n < steps; n++) {
        for (const ax of ['x', 'y', 'z']) { [p.off[ax], p.vel[ax]] = springStep(p.off[ax], p.vel[ax], p.target[ax], k, c, h) }
      }
      p.rad += (p.radT - p.rad) * Math.min(1, dt * 10)
      if (!held && p.off.lengthSq() < 1e-7 && p.vel.lengthSq() < 1e-6) p.active = false
      U.uPokePos.value[i].copy(jelly.localToWorld(tmpW.copy(p.local)))
      U.uPokeOff.value[i].copy(p.off).applyQuaternion(wq)
      U.uPokeRad.value[i] = p.rad
    })

    U.uMagic.value += (Math.max(sv, hoverAmt * 0.85) - U.uMagic.value) * 0.1
    headPos.set(0, 1.6, 0); jelly.localToWorld(headPos)
    if (sv > 0.02 && !reduce) burst(Math.ceil(sv * 5), 1.2 * Math.sign(scrollVel || 1))
    if (hover && !reduce && Math.random() < dt * 16) burst(1, 1.1)
    if (!opts.quiet && Math.random() < dt * 1.2) burst(1)
    updateParticles(dt)

    renderer.render(scene, camera)
    raf = requestAnimationFrame(tick)
  }

  return {
    setActive(active) {
      if (active === running) return
      running = active
      if (active) {
        userYaw = 0; yawVel = 0; userPitch = 0; yawTarget = 0; scrollYaw = 0   // 나타날 때는 정면
        clock.start(); clock.getDelta(); raf = requestAnimationFrame(tick)
      }
      else { cancelAnimationFrame(raf); clock.stop() }
    },
    pulse,
    setHover,
    isBusy: () => !!press || !!orbit,
    dispose() {
      cancelAnimationFrame(raf); running = false
      ro.disconnect()
      canvas.removeEventListener('touchstart', onTouchStart)
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerup', release)
      canvas.removeEventListener('pointercancel', release)
      scene.traverse(o => { if (o.isMesh || o.isPoints) { o.geometry.dispose(); o.material.dispose() } })
      pMat.uniforms.uTex.value.dispose(); envTex.dispose(); pmrem.dispose()
      renderer.dispose(); renderer.forceContextLoss()
      canvas.remove()
    },
  }
}
