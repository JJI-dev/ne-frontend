// @ts-nocheck — strawberry-squishy.html(Three.js 데모)을 옮긴 코드라 내부 타입 검사는 생략
/*
  유리 딸기 쥐 말랑이 — Downloads/strawberry-squishy.html 의 '딸기 쥐' 버전을 컴포넌트용으로 옮김
  - 색: 딸기 레드 → 웜 핑크 #FFA3B6
  - 누르기: 움푹 / 누르고 끌기: 쭉 / 빈 곳 드래그(마우스): 360° 회전
  - setSplit(0~1): 하트처럼 반으로 쪼개기 (메인에선 3번 슬라이드 → 푸터로 내려갈 때 사용)
  - 패널 · 사운드 · 확대 버튼 · 휠 확대 제거 (휠은 페이지 스크롤로 넘김)
*/
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import type { SceneController } from './types'

export interface StrawberryController extends SceneController {
  setSplit(t: number): void
}

/* 웜 핑크 팔레트 — #FFA3B6 (찌네 딸기 색) 기준 */
const PAL = { main: '#ffa3b6', deep: '#f27f98', light: '#ffe3ea', emissive: '#7a2c3d' }

const CFG = {
  dentDepth: 0.2, dentRadius: 0.42, maxPull: 0.9,
  springK: 230, springC: 6.5, holdK: 520, holdC: 34,
  splitGap: 0.92, splitTurn: 1.25,   // 쪼갤 때 단면이 앞을 보도록 더 벌리고 더 돌림
  latheSeg: 40, shellSeg: 84, profilePts: 120, dimpleDepth: 0.055,
}

export function createStrawberry(host: HTMLElement): StrawberryController {
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
  const coarse = matchMedia('(pointer: coarse)').matches
  const clamp = THREE.MathUtils.clamp
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }

  /* ---------- renderer / scene ---------- */
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.setClearColor(0x000000, 0)
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.outputColorSpace = THREE.SRGBColorSpace
  { // 투명 배경에서 유리가 뿌옇게 보이지 않도록 transmission 패스 배경을 완전 투명으로
    const setCC = renderer.setClearColor.bind(renderer)
    renderer.setClearColor = (col, a) => (a === 0.5 ? setCC(0x000000, 0) : setCC(col, a))
  }
  const canvas = renderer.domElement
  canvas.className = 'three-canvas'
  host.appendChild(canvas)

  const scene = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(renderer)
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.03).texture
  scene.environment = envTex
  scene.environmentIntensity = 1.1

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100)
  const HOME = new THREE.Vector3(0, 0.35, 5.6)
  const HOME_TARGET = new THREE.Vector3(0, -0.08, 0)
  camera.position.copy(HOME)

  const key = new THREE.DirectionalLight('#ffffff', 1.6); key.position.set(2.5, 4, 3.5); scene.add(key)
  const rim = new THREE.DirectionalLight('#ffb3c8', 1.2); rim.position.set(-3, 1, -3); scene.add(rim)
  const under = new THREE.PointLight(PAL.main, 6, 6); under.position.set(0, -1.8, 1.2); scene.add(under)

  const textures = []
  function canvasTex(w, h, draw, srgb = true) {
    const c = document.createElement('canvas'); c.width = w; c.height = h
    draw(c.getContext('2d'), w, h)
    const t = new THREE.CanvasTexture(c)
    if (srgb) t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 4
    textures.push(t)
    return t
  }

  /* ---------- strawberry profile (t: 0 아래 끝 → 1 꼭지) ---------- */
  function prof(t) {
    const s = Math.max(Math.sin(Math.PI * t), 0)
    const r = 1.1 * Math.pow(s, 0.62) * (0.6 + 0.5 * t)
    const y = -1.02 + 1.92 * t - 0.32 * Math.pow(smooth(0.86, 1, t), 1.5)
    return [r, y]
  }
  const SHELL = [], CORE = [], CAPCORE = []
  for (let i = 0; i < CFG.profilePts; i++) {
    const t = i / (CFG.profilePts - 1)
    const [r, y] = prof(t)
    SHELL.push(new THREE.Vector2(r, y))
    CORE.push(new THREE.Vector2(r * 0.9, y * 0.92 + 0.03))
    CAPCORE.push(new THREE.Vector2(r * 0.6, y * 0.58 + 0.17))
  }
  const TOP_Y = prof(1)[1]
  function profNormal(t) {
    const e = 0.004, a = prof(Math.max(t - e, 0)), b = prof(Math.min(t + e, 1))
    let dr = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dr, dy); dr /= l; dy /= l
    return { tr: dr, ty: dy, nr: dy, ny: -dr }
  }
  function tAtY(y, lo = 0.3, hi = 0.85) {
    let best = lo, bd = 9
    for (let t = lo; t <= hi; t += 0.002) { const d = Math.abs(prof(t)[1] - y); if (d < bd) { bd = d; best = t } }
    return best
  }
  const onSurface = (t, phi) => { const [r, y] = prof(t); return new THREE.Vector3(r * Math.sin(phi), y, r * Math.cos(phi)) }

  /* ---------- materials ---------- */
  const glassBase = {
    color: '#ffffff', metalness: 0, roughness: 0.015, transmission: 1, thickness: 0.4, ior: 1.42,
    attenuationColor: new THREE.Color('#ffc6d2'), attenuationDistance: 3.5,
    clearcoat: 1, clearcoatRoughness: 0.03, specularIntensity: 1, envMapIntensity: 1.25,
    iridescence: 0.2, iridescenceIOR: 1.3, dispersion: 0.25,
  }
  const shellMat = new THREE.MeshPhysicalMaterial({ ...glassBase, vertexColors: true, depthWrite: false })
  const earMat = new THREE.MeshPhysicalMaterial({ ...glassBase, thickness: 0.4, attenuationColor: new THREE.Color(PAL.main), attenuationDistance: 1.2 })
  const coreMat = new THREE.MeshPhysicalMaterial({
    color: '#ffffff', vertexColors: true, transparent: true, depthWrite: false,
    roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.02, specularIntensity: 1,
    emissive: new THREE.Color(PAL.emissive), emissiveIntensity: 0.12, envMapIntensity: 1.2,
  })
  const dotTex = canvasTex(64, 64, (g, w) => {
    const rg = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2)
    rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.45, 'rgba(255,255,255,.85)'); rg.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = rg; g.fillRect(0, 0, w, w)
  })
  const speckMat = new THREE.PointsMaterial({ size: 0.036, map: dotTex, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false, sizeAttenuation: true })
  const seedMat = new THREE.MeshPhysicalMaterial({ color: PAL.deep, roughness: 0.06, clearcoat: 1, sheen: 0.6, sheenColor: new THREE.Color('#ffd0c4'), emissive: PAL.emissive, emissiveIntensity: 0.18, transparent: true, opacity: 0.58, depthWrite: false, envMapIntensity: 1.6 })
  seedMat.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>',
      '#include <dithering_fragment>\n  gl_FragColor.a *= mix(0.2, 1.0, smoothstep(-0.15, 0.4, normalize(vNormal).z));')
  }
  const crystalMat = new THREE.MeshPhysicalMaterial({ color: '#ffe6ee', roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.55, clearcoat: 1, iridescence: 0.7, iridescenceIOR: 1.4, envMapIntensity: 2.2, side: THREE.DoubleSide, depthWrite: false })
  const goldMat = new THREE.MeshStandardMaterial({ color: '#e3b04b', metalness: 1, roughness: 0.25 })
  const noseMat = new THREE.MeshPhysicalMaterial({ color: '#ff8fa7', roughness: 0.2, clearcoat: 1, transparent: true })
  const innerEarMat = new THREE.MeshPhysicalMaterial({ color: PAL.main, roughness: 0.35, emissive: PAL.emissive, emissiveIntensity: 0.15 })
  const whiskerMat = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.1, transparent: true, opacity: 0.7, clearcoat: 1 })

  /* 단면 텍스처 */
  let UMAX = 0, YMIN = 9, YMAX = -9
  SHELL.forEach(p => { UMAX = Math.max(UMAX, p.x); YMIN = Math.min(YMIN, p.y); YMAX = Math.max(YMAX, p.y) })
  const capTex = canvasTex(512, 512, (g, w, h) => {
    const X = u => (u + UMAX) / (2 * UMAX) * w, Y = v => (1 - (v - YMIN) / (YMAX - YMIN)) * h
    const path = (pts) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(X(p.x), Y(p.y)) : g.moveTo(X(p.x), Y(p.y)))); for (let i = pts.length - 1; i >= 0; i--) g.lineTo(X(-pts[i].x), Y(pts[i].y)); g.closePath() }
    path(SHELL)
    const og = g.createLinearGradient(0, 0, 0, h); og.addColorStop(0, 'rgba(255,200,216,.42)'); og.addColorStop(1, 'rgba(255,244,248,.18)')
    g.fillStyle = og; g.fill()
    g.save(); g.clip()
    const cx = X(0), cy = Y(0.12)
    g.save(); g.filter = 'blur(10px)'; path(CAPCORE)
    const rg = g.createRadialGradient(cx, cy, 4, cx, cy, w * 0.36)
    rg.addColorStop(0, 'rgba(242,127,152,.95)'); rg.addColorStop(0.7, 'rgba(255,163,182,.8)'); rg.addColorStop(1, 'rgba(255,211,221,.3)')
    g.fillStyle = rg; g.fill(); g.restore()
    for (let i = 0; i < 1400; i++) {
      const a = Math.random() * Math.PI * 2, rr = Math.pow(Math.random(), 0.7)
      const px = cx + Math.cos(a) * rr * w * 0.3, py = cy + Math.sin(a) * rr * h * 0.32
      const dark = Math.random() < 0.6
      g.fillStyle = dark ? `rgba(${225 + Math.random() * 25 | 0},${100 + Math.random() * 30 | 0},${125 + Math.random() * 25 | 0},${0.5 + Math.random() * 0.4})` : `rgba(255,${170 + Math.random() * 40 | 0},${185 + Math.random() * 30 | 0},${0.35 + Math.random() * 0.4})`
      g.beginPath(); g.arc(px, py, 0.8 + Math.random() * 2.2 * (1.2 - rr), 0, 7); g.fill()
    }
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * Math.PI * 2, rr = Math.random()
      g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1
      g.beginPath(); g.arc(cx + Math.cos(a) * rr * w * 0.34, cy + Math.sin(a) * rr * h * 0.36, 2 + Math.random() * 4, 0, 7); g.stroke()
    }
    const sh = g.createLinearGradient(0, 0, w, h); sh.addColorStop(0.2, 'rgba(255,255,255,0)'); sh.addColorStop(0.32, 'rgba(255,255,255,.28)'); sh.addColorStop(0.4, 'rgba(255,255,255,0)')
    g.fillStyle = sh; g.fillRect(0, 0, w, h)
    for (let i = 4; i < SHELL.length - 6; i += 4) {
      const p = SHELL[i]
      for (const s of [1, -1]) {
        g.fillStyle = 'rgba(242,127,152,.45)'
        g.beginPath(); g.ellipse(X(s * p.x * 0.9), Y(p.y * 0.97), 4.5, 7, s * 0.4, 0, 7); g.fill()
      }
    }
    g.restore()
    path(SHELL); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 3; g.stroke()
  })
  const capMat = new THREE.MeshPhysicalMaterial({ map: capTex, transparent: true, roughness: 0.12, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false })

  /* ---------- soft-body registry ---------- */
  const deformables = [], seedSets = [], pickables = []
  function reg(mesh, half, { normals = true, pick = true } = {}) {
    mesh.userData.half = half
    deformables.push({ mesh, half, rest: Float32Array.from(mesh.geometry.attributes.position.array), normals })
    if (pick) pickables.push(mesh)
    return mesh
  }

  /* ---------- build one half (쥐 버전 고정) ---------- */
  const root = new THREE.Group()
  root.scale.set(1.04, 1, 0.94)
  scene.add(root)
  const NOSE_Y = -0.06
  const noseT = tAtY(NOSE_Y)
  const faceSpots = []

  function buildHalf(side) {
    const g = new THREE.Group()
    const phiStart = side > 0 ? 0 : Math.PI

    const list = []
    for (let t = 0.1; t < 0.88; t += 0.062) {
      const [r] = prof(t), n = Math.max(6, Math.round(2 * Math.PI * r / 0.24))
      const off = (Math.round(t / 0.062) % 2) * 0.5
      for (let j = 0; j < n; j++) {
        const phi = (j + off) / n * Math.PI * 2
        const sx = Math.sin(phi) * r
        if (Math.sign(sx) !== side || Math.abs(sx) < 0.07) continue
        const nn = profNormal(t)
        const N = new THREE.Vector3(nn.nr * Math.sin(phi), nn.ny, nn.nr * Math.cos(phi))
        const T = new THREE.Vector3(nn.tr * Math.sin(phi), nn.ty, nn.tr * Math.cos(phi))
        const X = new THREE.Vector3().crossVectors(T, N)
        const surf = onSurface(t, phi), p = surf.clone().addScaledVector(N, -CFG.dimpleDepth * 0.75)
        const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, T, N))
        const sc = 0.75 + 0.45 * smooth(0.1, 0.5, t)
        list.push({ p, q, surf, N, T, X, k: sc, s: new THREE.Vector3(0.03 * sc, 0.06 * sc, 0.02 * sc), face: false })
      }
    }

    // 유리 껍질 + 씨앗 홈
    const sg = new THREE.LatheGeometry(SHELL, CFG.shellSeg, phiStart, Math.PI)
    {
      const ps = sg.attributes.position, v = new THREE.Vector3(), d = new THREE.Vector3()
      for (let i = 0; i < ps.count; i++) {
        v.fromBufferAttribute(ps, i)
        for (const sd of list) {
          d.subVectors(v, sd.surf); if (d.lengthSq() > 0.012) continue
          const a = d.dot(sd.T) / (0.088 * sd.k) + 0.15, b = d.dot(sd.X) / ((0.056 - 0.018 * Math.max(0, d.dot(sd.T) / 0.088)) * sd.k)
          const e = a * a + b * b; if (e >= 1) continue
          v.addScaledVector(sd.N, -CFG.dimpleDepth * (1 - e) * (1 - e))
        }
        ps.setXYZ(i, v.x, v.y, v.z)
      }
      sg.computeVertexNormals()
    }
    const col = [], pos = sg.attributes.position, cA = new THREE.Color('#ffffff'), cB = new THREE.Color('#ffe4ec'), c = new THREE.Color()
    for (let i = 0; i < pos.count; i++) { c.copy(cA).lerp(cB, smooth(-0.7, 0.6, pos.getY(i))); col.push(c.r, c.g, c.b) }
    sg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    g.add(reg(new THREE.Mesh(sg, shellMat), side))

    // 색이 든 유리 속
    const coreG = new THREE.LatheGeometry(CORE, CFG.latheSeg, phiStart, Math.PI)
    const cc = [], cpos = coreG.attributes.position, k1 = new THREE.Color(PAL.light), k2 = new THREE.Color(PAL.main)
    for (let i = 0; i < cpos.count; i++) {
      const yy = cpos.getY(i), f = smooth(-0.7, 0.45, yy)
      c.copy(k1).lerp(k2, f); cc.push(c.r, c.g, c.b, 0.03 + 0.86 * Math.pow(f, 1.15))
    }
    coreG.setAttribute('color', new THREE.Float32BufferAttribute(cc, 4))
    const core = new THREE.Mesh(coreG, coreMat); core.renderOrder = 1
    g.add(reg(core, side, { pick: false }))
    // 알갱이 + 기포
    const sp = [], scol = [], cc2 = new THREE.Color()
    while (sp.length < 420 * 3) {
      const y = -0.35 + Math.random() * 0.9, t = tAtY(y, 0.15, 0.97), [rr] = prof(t)
      const rad = rr * 0.58 * Math.sqrt(Math.random()), a = Math.random() * Math.PI
      sp.push(side * Math.sin(a) * rad, y + 0.05, Math.cos(a) * rad)
      const bubble = Math.random() < 0.12
      cc2.set(bubble ? '#fff4f7' : (Math.random() < 0.6 ? PAL.deep : PAL.main)); scol.push(cc2.r, cc2.g, cc2.b)
    }
    const spG = new THREE.BufferGeometry()
    spG.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3))
    spG.setAttribute('color', new THREE.Float32BufferAttribute(scol, 3))
    const specks = new THREE.Points(spG, speckMat); specks.renderOrder = 2
    g.add(reg(specks, side, { pick: false, normals: false }))

    // 단면
    const shape = new THREE.Shape()
    SHELL.forEach((p, i) => (i ? shape.lineTo(p.x, p.y) : shape.moveTo(p.x, p.y)))
    for (let i = SHELL.length - 1; i >= 0; i--) shape.lineTo(-SHELL[i].x, SHELL[i].y)
    const cg = new THREE.ShapeGeometry(shape)
    const uv = cg.attributes.uv, cp = cg.attributes.position
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (cp.getX(i) + UMAX) / (2 * UMAX), (cp.getY(i) - YMIN) / (YMAX - YMIN))
    cg.rotateY(side > 0 ? -Math.PI / 2 : Math.PI / 2)
    const cap = new THREE.Mesh(cg, capMat); cap.renderOrder = 4; cap.visible = false
    g.userData.cap = cap
    g.add(reg(cap, side, { normals: false }))

    // 꼭지
    const th0 = side > 0 ? 0 : Math.PI
    const stem = new THREE.CylinderGeometry(0.05, 0.068, 0.36, 18, 4, false, th0, Math.PI); stem.translate(0, TOP_Y + 0.17, 0)
    g.add(reg(new THREE.Mesh(stem, crystalMat), side))
    const thread = new THREE.CylinderGeometry(0.012, 0.012, 0.32, 8, 1, false, th0, Math.PI); thread.translate(0, TOP_Y + 0.18, 0)
    g.add(reg(new THREE.Mesh(thread, goldMat), side, { pick: false, normals: false }))

    // 크리스탈 잎
    for (let k = 0; k < 6; k++) {
      const phi = Math.PI / 6 + k * Math.PI / 3
      if (Math.sign(Math.sin(phi)) !== side) continue
      const L = 0.62, W = 0.14, s = new THREE.Shape()
      s.moveTo(0, 0); s.bezierCurveTo(L * 0.25, W * 1.1, L * 0.7, W * 0.8, L, 0); s.bezierCurveTo(L * 0.7, -W * 0.8, L * 0.25, -W * 1.1, 0, 0)
      const lg = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.018, bevelSegments: 3, curveSegments: 18, steps: 1 })
      lg.translate(0, 0, -0.015); lg.rotateX(-Math.PI / 2)
      const lp = lg.attributes.position
      for (let i = 0; i < lp.count; i++) { const x = lp.getX(i); lp.setY(i, lp.getY(i) + 0.45 * x * x - 0.08 * x) }
      lg.rotateZ(0.12); lg.rotateY(phi - Math.PI / 2)
      lg.translate(Math.sin(phi) * 0.05, TOP_Y + 0.05, Math.cos(phi) * 0.05)
      lg.computeVertexNormals()
      g.add(reg(new THREE.Mesh(lg, crystalMat), side, { normals: false }))
    }

    const tear = []
    for (let i = 0; i <= 16; i++) { const v = i / 16; tear.push(new THREE.Vector2(Math.sin(Math.PI * v) * Math.pow(1 - v, 0.55) * 1.25, -1 + 2 * v)) }
    const tearG = new THREE.LatheGeometry(tear, 18); tearG.computeVertexNormals()
    const im = new THREE.InstancedMesh(tearG, seedMat, list.length)
    im.userData.half = side; im.renderOrder = 3
    seedSets.push({ mesh: im, half: side, list })
    g.add(im)

    /* ---- 쥐 파츠 ---- */
    const ePhi = side * (Math.PI / 2 - 0.52), eT = 0.86
    const eBase = onSurface(eT, ePhi)
    const earC = eBase.clone().add(new THREE.Vector3(Math.sin(ePhi) * 0.06, 0.27, Math.cos(ePhi) * 0.06))
    const earM = new THREE.Matrix4().makeTranslation(earC.x, earC.y, earC.z)
      .multiply(new THREE.Matrix4().makeRotationY(ePhi * 0.55))
      .multiply(new THREE.Matrix4().makeRotationZ(-side * 0.28))
    const eg = new THREE.SphereGeometry(0.36, 36, 24); eg.scale(1, 0.95, 0.3); eg.applyMatrix4(earM)
    g.add(reg(new THREE.Mesh(eg, earMat), side))
    const ig = new THREE.SphereGeometry(0.24, 28, 16); ig.scale(1, 0.92, 0.12); ig.translate(0, -0.02, 0.05); ig.applyMatrix4(earM)
    g.add(reg(new THREE.Mesh(ig, innerEarMat), side, { pick: false }))
    // 코
    const noseP = onSurface(noseT, 0); noseP.z += 0.03
    const nG = new THREE.SphereGeometry(0.058, 20, 14, side > 0 ? Math.PI / 2 : -Math.PI / 2, Math.PI); nG.translate(noseP.x, noseP.y, noseP.z + 0.01)
    g.add(reg(new THREE.Mesh(nG, noseMat), side))
    if (side > 0) faceSpots.push(noseP.clone())
    // 수염
    for (let k = 0; k < 3; k++) {
      const a = new THREE.Vector3(side * 0.12, noseP.y - 0.02 + (k - 1) * 0.045, noseP.z - 0.03)
      const b = new THREE.Vector3(side * 0.42, noseP.y + (k - 1) * 0.11 + 0.02, noseP.z + 0.06)
      const cpt = new THREE.Vector3(side * 0.72, noseP.y + (k - 1) * 0.2 + 0.05, noseP.z - 0.12)
      const wg = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, b, cpt), 24, 0.0075, 6)
      g.add(reg(new THREE.Mesh(wg, whiskerMat), side, { pick: false, normals: false }))
    }
    // 꼬리 (한쪽 반에만)
    if (side > 0) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.08, -0.76, -0.34), new THREE.Vector3(0.24, -0.98, -0.62), new THREE.Vector3(0.6, -1.04, -0.74),
        new THREE.Vector3(0.94, -0.88, -0.6), new THREE.Vector3(1.02, -0.62, -0.46), new THREE.Vector3(0.88, -0.48, -0.42)])
      const tg = new THREE.TubeGeometry(curve, 90, 0.05, 12)
      const tp = tg.attributes.position, tmpP = new THREE.Vector3()
      for (let i = 0; i < tp.count; i++) {
        const u = Math.floor(i / 13) / 90, c0 = curve.getPointAt(Math.min(u, 1))
        tmpP.fromBufferAttribute(tp, i).sub(c0).multiplyScalar(1 - 0.6 * u).add(c0); tp.setXYZ(i, tmpP.x, tmpP.y, tmpP.z)
      }
      tg.computeVertexNormals()
      g.add(reg(new THREE.Mesh(tg, earMat), side))
    }
    return g
  }
  const halves = [buildHalf(1), buildHalf(-1)]
  halves.forEach(h => root.add(h))
  seedSets.forEach(ss => ss.list.forEach(sd => { sd.face = faceSpots.some(f => f.distanceTo(sd.p) < 0.2) }))

  // 바닥 그림자
  const shadowTex = canvasTex(256, 256, (g, w) => {
    const rg = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2)
    rg.addColorStop(0, 'rgba(255,163,182,.45)'); rg.addColorStop(0.5, 'rgba(255,163,182,.16)'); rg.addColorStop(1, 'rgba(255,180,195,0)')
    g.fillStyle = rg; g.fillRect(0, 0, w, w)
  })
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }))
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = -1.22; scene.add(shadow)

  /* ---------- state ---------- */
  const state = { split: 0, splitV: 0, splitTarget: 0, sq: -0.35, sqV: 0, sqT: 0, dirty: true, idle: 0 }

  /* ---------- blobs (spring physics) ---------- */
  const blobs = []
  function newBlob(center, normal, half) {
    if (blobs.length >= 6) blobs.shift()
    const b = { c: center.clone(), n: normal.clone(), half, R: CFG.dentRadius, D: new THREE.Vector3(), V: new THREE.Vector3(), T: normal.clone().multiplyScalar(-CFG.dentDepth), held: true }
    blobs.push(b); return b
  }
  const acc = new THREE.Vector3()
  function stepPhysics(dt) {
    const n = 4, h = dt / n
    for (let s = 0; s < n; s++) {
      for (const b of blobs) {
        const k = b.held ? CFG.holdK : CFG.springK, c = b.held ? CFG.holdC : CFG.springC
        acc.copy(b.T).sub(b.D).multiplyScalar(k).addScaledVector(b.V, -c)
        b.V.addScaledVector(acc, h); b.D.addScaledVector(b.V, h)
      }
      const a = 170 * (state.sqT - state.sq) - 5.5 * state.sqV
      state.sqV += a * h; state.sq += state.sqV * h
      const sa = 70 * (state.splitTarget - state.split) - 13 * state.splitV
      state.splitV += sa * h; state.split += state.splitV * h
    }
    for (let i = blobs.length - 1; i >= 0; i--) {
      const b = blobs[i]
      if (!b.held && b.D.lengthSq() < 1e-7 && b.V.lengthSq() < 1e-6) { blobs.splice(i, 1); state.dirty = true }
    }
  }
  function field(x, y, z, half, out) {
    out.x = out.y = out.z = 0
    for (const b of blobs) {
      if (b.half !== 0 && b.half !== half) continue
      const dx = x - b.c.x, dy = y - b.c.y, dz = z - b.c.z
      const w = Math.exp(-(dx * dx + dy * dy + dz * dz) / (b.R * b.R) * 1.7)
      if (w < 1e-3) continue
      out.x += b.D.x * w; out.y += b.D.y * w; out.z += b.D.z * w
    }
    return out
  }
  const fo = new THREE.Vector3(), m4 = new THREE.Matrix4(), v3 = new THREE.Vector3(), zeroS = new THREE.Vector3(0, 0, 0)
  function applyDeform() {
    for (const d of deformables) {
      const arr = d.mesh.geometry.attributes.position.array, r = d.rest
      if (!blobs.length) arr.set(r)
      else for (let i = 0; i < r.length; i += 3) {
        field(r[i], r[i + 1], r[i + 2], d.half, fo)
        arr[i] = r[i] + fo.x; arr[i + 1] = r[i + 1] + fo.y; arr[i + 2] = r[i + 2] + fo.z
      }
      d.mesh.geometry.attributes.position.needsUpdate = true
      if (d.normals) d.mesh.geometry.computeVertexNormals()
      d.mesh.geometry.computeBoundingSphere()
    }
    for (const ss of seedSets) {
      ss.list.forEach((sd, i) => {
        field(sd.p.x, sd.p.y, sd.p.z, ss.half, fo)
        v3.copy(sd.p).add(fo)
        m4.compose(v3, sd.q, sd.face ? zeroS : sd.s)
        ss.mesh.setMatrixAt(i, m4)
      })
      ss.mesh.instanceMatrix.needsUpdate = true
      ss.mesh.computeBoundingSphere()
    }
  }

  /* ---------- controls & pointer ---------- */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2()
  const pointers = new Map()
  let grab = null
  function setNdc(e) { const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1) }
  function pick(e) {
    setNdc(e); ray.setFromCamera(ndc, camera)
    return ray.intersectObjects(pickables.filter(m => m.visible), false)[0] || null
  }
  function releaseGrab() {
    if (!grab) return
    const pull = grab.blob.T.length()
    grab.blob.held = false; grab.blob.T.set(0, 0, 0)
    state.sqT = 0; state.sqV += 0.9 + pull * 1.2
    canvas.dataset.grab = ''
    grab = null; controls.enabled = !coarse
  }
  const onTouchStart = e => { const t = e.touches[0]; if (t && pick(t)) e.preventDefault() }
  // 컨트롤보다 먼저 등록 → 오브젝트를 누르면 회전 대신 말랑
  const onDown = e => {
    pointers.set(e.pointerId, e)
    state.idle = 0
    if (pointers.size > 1) { releaseGrab(); return }
    const hit = pick(e)
    if (!hit) { if (!coarse) canvas.dataset.grab = 'grabbing'; return }
    controls.enabled = false
    const half = hit.object.userData.half, group = hit.object.parent
    const local = group.worldToLocal(hit.point.clone())
    const nrm = hit.face ? hit.face.normal.clone() : local.clone().normalize()
    const camDir = new THREE.Vector3(); camera.getWorldDirection(camDir)
    grab = {
      id: e.pointerId, group, local, blob: newBlob(local, nrm, state.split < 0.02 ? 0 : half),
      plane: new THREE.Plane().setFromNormalAndCoplanarPoint(camDir.negate(), hit.point),
    }
    try { canvas.setPointerCapture(e.pointerId) } catch (_) { /* noop */ }
    canvas.dataset.grab = 'grabbing'
    state.sqT = -0.06
  }
  canvas.addEventListener('touchstart', onTouchStart, { passive: false })
  canvas.addEventListener('pointerdown', onDown)
  const controls = new OrbitControls(camera, canvas)
  controls.target.copy(HOME_TARGET)
  controls.enableDamping = true; controls.dampingFactor = 0.08
  controls.enablePan = false; controls.enableZoom = false
  controls.autoRotate = false   // 처음엔 정면 — 돌려 본 뒤 3초 지나면 정면 시점으로 돌아옴
  controls.rotateSpeed = 0.8
  controls.enabled = !coarse                 // 터치 기기: 회전 끄고 화면 스와이프는 페이지로
  canvas.style.touchAction = coarse ? 'pan-y' : 'none'

  const hitW = new THREE.Vector3()
  let hoverT = 0
  const onMove = e => {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, e)
    if (grab && e.pointerId === grab.id) {
      setNdc(e); ray.setFromCamera(ndc, camera)
      if (ray.ray.intersectPlane(grab.plane, hitW)) {
        const drag = grab.group.worldToLocal(hitW.clone()).sub(grab.local)
        const L = Math.min(drag.length(), CFG.maxPull); drag.setLength(L)
        const b = grab.blob
        b.T.copy(b.n).multiplyScalar(-CFG.dentDepth * (1 - Math.min(1, L / 0.35))).add(drag.multiplyScalar(0.9))
        b.R = CFG.dentRadius + 0.25 * Math.min(1, L / 0.6)
      }
      return
    }
    if (e.pointerType === 'mouse' && !pointers.size) {
      const now = performance.now(); if (now - hoverT < 60) return; hoverT = now
      canvas.dataset.grab = pick(e) ? 'grab' : ''
    }
  }
  const up = e => {
    pointers.delete(e.pointerId)
    if (grab && e.pointerId === grab.id) releaseGrab()
    if (!pointers.size && !grab) canvas.dataset.grab = ''
  }
  const lost = e => { if (grab && e.pointerId === grab.id) releaseGrab() }
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerup', up)
  canvas.addEventListener('pointercancel', up)
  canvas.addEventListener('lostpointercapture', lost)
  controls.addEventListener('start', () => { state.idle = 0; controls.autoRotate = false })

  /* ---------- split ---------- */
  let wasOpen = false
  function updateSplitVisuals() {
    const p = state.split, s = Math.max(p, 0)
    halves.forEach((g, i) => {
      const side = i === 0 ? 1 : -1
      g.position.set(side * s * CFG.splitGap, -0.05 * s, 0.12 * s)
      g.rotation.set(0, side * p * CFG.splitTurn, -side * s * 0.1)
      const sx = 1 - state.sq * 0.5, sy = 1 + state.sq
      g.scale.set(sx, sy, sx)
      g.userData.cap.visible = p > 0.004
    })
    shadow.scale.set(1 + s * 0.6, 1, 1 + s * 0.2)
    root.scale.set(1.04 * (1 - 0.2 * s), 1 - 0.2 * s, 0.94 * (1 - 0.2 * s))
    const open = state.splitTarget > 0.03
    if (open !== wasOpen) { wasOpen = open; state.sqV += open ? -0.8 : 0.8 }
  }

  /* ---------- resize ---------- */
  let baseDist = HOME.length()
  function resize() {
    const w = host.clientWidth, h = host.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    const need = camera.aspect < 1.05 ? 1.05 / camera.aspect : 1
    const newDist = 5.6 * Math.min(need, 1.7)
    if (Math.abs(newDist - baseDist) > 0.01) { HOME.setLength(newDist); baseDist = newDist; camera.position.sub(controls.target).setLength(newDist).add(controls.target) }
    if (!running) { controls.update(); renderer.render(scene, camera) }
  }
  const ro = new ResizeObserver(resize); ro.observe(host)

  /* ---------- loop ---------- */
  const clock = new THREE.Clock(false)
  let raf = 0, running = false, pulseSpin = 0
  function frame() {
    const dt = Math.min(clock.getDelta(), 1 / 30), time = clock.elapsedTime
    stepPhysics(dt)
    updateSplitVisuals()
    if (blobs.length || state.dirty) { applyDeform(); state.dirty = blobs.length > 0 }
    if (!reduceMotion) root.position.y = Math.sin(time * 1.4) * 0.03
    state.idle += dt
    if (!grab && !pointers.size && state.idle > 3) {
      const k = Math.min(1, dt * 2.2)
      camera.position.lerp(HOME, k); controls.target.lerp(HOME_TARGET, k)
    }
    if (pulseSpin) { const d = pulseSpin * Math.min(1, dt * 6); pulseSpin -= d; root.rotation.y += d }
    root.rotation.y *= Math.pow(0.12, dt)   // 휠로 돈 만큼 정면으로 복귀
    controls.update(dt)
    renderer.render(scene, camera)
    raf = requestAnimationFrame(frame)
  }
  applyDeform()

  return {
    setActive(active) {
      if (active === running) return
      running = active
      if (active) {
        camera.position.copy(HOME); controls.target.copy(HOME_TARGET); root.rotation.y = 0; pulseSpin = 0; state.idle = 0   // 나타날 때는 정면
        controls.update()
        clock.start(); clock.getDelta(); raf = requestAnimationFrame(frame)
      }
      else { cancelAnimationFrame(raf); clock.stop() }
    },
    pulse(dy) { if (!reduceMotion) pulseSpin += clamp(dy, -120, 120) * 0.004; state.sqV += clamp(dy, -60, 60) * 0.004 },
    isBusy: () => !!grab,
    setSplit(t) { state.splitTarget = smooth(0.04, 0.82, clamp(t, 0, 1)) },
    dispose() {
      cancelAnimationFrame(raf); running = false
      ro.disconnect(); controls.dispose()
      canvas.removeEventListener('touchstart', onTouchStart)
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerup', up)
      canvas.removeEventListener('pointercancel', up)
      canvas.removeEventListener('lostpointercapture', lost)
      scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose() })
      textures.forEach(t => t.dispose()); envTex.dispose(); pmrem.dispose()
      renderer.dispose(); renderer.forceContextLoss()
      canvas.remove()
    },
  }
}
