// Three light 3D games (Three.js), lazy-loaded chunk:
//  - BirthdayGame  "3D Cake Catch"
//  - FriendshipGame "3D Dost Test" quiz
//  - AnniversaryGame "3D Dil Wala Safar"
// Light scenes for phones: few meshes, pixelRatio cap, auto-quality
// drop, full dispose on unmount. Debug: window.__babuGames.perf()
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import cfg from './config'
import { cleanQuizClient, FRIENDSHIP_QUIZ_DEFAULTS, ANNIVERSARY_QUIZ_DEFAULTS, dostTitle } from './quiz'

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// ---------- shared three helpers ----------
const matCache = new Map()
function M(color, rough = 0.75) {
  const key = color + '|' + rough
  if (!matCache.has(key)) {
    matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.04 }))
  }
  return matCache.get(key)
}
function mesh(geo, material, x = 0, y = 0, z = 0, parent) {
  const m = new THREE.Mesh(geo, material)
  m.position.set(x, y, z)
  if (parent) parent.add(m)
  return m
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d)
const sph = (r, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h)
const cyl = (rt, rb, h, s = 14) => new THREE.CylinderGeometry(rt, rb, h, s)
const cone = (r, h, s = 14) => new THREE.ConeGeometry(r, h, s)
const capsule = (r, len) => new THREE.CapsuleGeometry(r, len, 4, 10)

function textSprite(text, { size = 44, fg = '#ffffff', bg = 'rgba(40,16,48,0.82)' } = {}) {
  const pad = 26
  const c = document.createElement('canvas')
  const ctx = c.getContext('2d')
  ctx.font = `800 ${size}px system-ui, sans-serif`
  const w = Math.ceil(ctx.measureText(text).width) + pad * 2
  c.width = w; c.height = size + pad * 1.5
  const g = c.getContext('2d')
  g.fillStyle = bg
  g.beginPath(); g.roundRect(2, 2, c.width - 4, c.height - 4, (c.height - 4) / 2); g.fill()
  g.font = `800 ${size}px system-ui, sans-serif`
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.fillText(text, c.width / 2, c.height / 2 + 2)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }))
  const scale = 0.44
  sp.scale.set(scale * (c.width / c.height), scale, 1)
  sp.renderOrder = 20
  return sp
}

function heartShape(scale = 1) {
  const s = new THREE.Shape()
  s.moveTo(0, -0.55)
  s.bezierCurveTo(-1.05, 0.05, -0.72, 0.85, -0.34, 0.85)
  s.bezierCurveTo(-0.12, 0.85, 0, 0.68, 0, 0.5)
  s.bezierCurveTo(0, 0.68, 0.12, 0.85, 0.34, 0.85)
  s.bezierCurveTo(0.72, 0.85, 1.05, 0.05, 0, -0.55)
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 })
  geo.center()
  geo.scale(scale, scale, scale)
  return geo
}

// Slim cute character (~2.1 tall). Returns { group, armL, armR, legL, legR, head }
function buildChar({ skin = 0xf2c9a4, hair = 0x2b2118, top = 0x33427a, vest = null, pants = 0x2e3440, shoes = 0x7a4a2b, female = false, name = '' }) {
  const g = new THREE.Group()
  const hipY = 1.02
  // legs (pivot at hip)
  const mkLeg = (side) => {
    const pivot = new THREE.Group(); pivot.position.set(0.13 * side, hipY, 0); g.add(pivot)
    mesh(capsule(0.085, 0.62), M(pants), 0, -0.42, 0, pivot)
    const shoe = mesh(box(0.15, 0.09, 0.3), M(shoes, 0.45), 0, -0.94, 0.06, pivot)
    shoe.geometry.translate(0, 0, 0)
    return pivot
  }
  const legL = mkLeg(-1), legR = mkLeg(1)
  // torso
  const torso = mesh(capsule(0.24, 0.42), M(top), 0, hipY + 0.38, 0, g)
  torso.scale.set(1.08, 1, 0.78)
  if (vest) {
    const v = mesh(capsule(0.255, 0.4), M(vest), 0, hipY + 0.38, -0.015, g)
    v.scale.set(1.1, 1, 0.8)
    const open = mesh(box(0.2, 0.62, 0.06), M(top), 0, hipY + 0.38, 0.17, g)
    open.rotation.x = 0.04
  }
  if (female) {
    const belt = mesh(cyl(0.245, 0.25, 0.07), M(0x1d1d24), 0, hipY + 0.1, 0, g)
    belt.scale.z = 0.8
  }
  // arms (pivot at shoulder)
  const mkArm = (side) => {
    const pivot = new THREE.Group(); pivot.position.set(0.3 * side, hipY + 0.62, 0); g.add(pivot)
    const a = mesh(capsule(0.07, 0.5), M(top), 0.03 * side, -0.32, 0, pivot)
    a.rotation.z = 0.1 * side
    mesh(sph(0.075), M(skin), 0.06 * side, -0.66, 0, pivot)
    pivot.rotation.z = 0.12 * side
    return pivot
  }
  const armL = mkArm(-1), armR = mkArm(1)
  // head
  const head = new THREE.Group(); head.position.set(0, hipY + 0.92, 0); g.add(head)
  mesh(cyl(0.07, 0.08, 0.14), M(skin), 0, -0.16, 0, head)
  const skull = mesh(sph(0.21, 20, 16), M(skin, 0.6), 0, 0.05, 0, head)
  skull.scale.set(0.92, 1.05, 0.96)
  // face (front = +Z)
  for (const s of [-1, 1]) {
    const eye = mesh(sph(0.021, 8, 8), M(0x241a12, 0.35), 0.072 * s, 0.07, 0.19, head)
    eye.scale.z = 0.5
  }
  mesh(sph(0.02, 8, 8), M(0xd9a37e, 0.6), 0, 0.0, 0.205, head)
  const lips = mesh(sph(0.032, 10, 8), M(female ? 0xc2506e : 0xb0765e, 0.55), 0, -0.085, 0.185, head)
  lips.scale.set(1.25, 0.45, 0.5)
  // hair
  if (female) {
    const cap = mesh(sph(0.225, 18, 14), M(hair, 0.55), 0, 0.1, -0.035, head)
    cap.scale.set(0.98, 1.02, 1)
    const back = mesh(capsule(0.17, 0.62), M(hair, 0.55), 0, -0.42, -0.14, head)
    back.scale.set(1.15, 1, 0.55)
    for (const s of [-1, 1]) {
      const strand = mesh(capsule(0.05, 0.42), M(hair, 0.55), 0.17 * s, -0.3, 0.05, head)
      strand.scale.z = 0.6
    }
    // face opening: skin disc slightly forward so hair reads as frame
    const face = mesh(sph(0.185, 18, 14), M(skin, 0.6), 0, 0.02, 0.045, head)
    face.scale.set(0.88, 1.02, 0.9)
    for (const s of [-1, 1]) {
      const eye = mesh(sph(0.021, 8, 8), M(0x241a12, 0.35), 0.07 * s, 0.06, 0.205, head)
      eye.scale.z = 0.5
    }
    const l2 = mesh(sph(0.032, 10, 8), M(0xc2506e, 0.55), 0, -0.09, 0.2, head)
    l2.scale.set(1.25, 0.45, 0.5)
  } else {
    const cap = mesh(sph(0.22, 18, 14), M(hair, 0.6), 0, 0.13, -0.03, head)
    cap.scale.set(0.98, 0.9, 1)
    for (let i = 0; i < 7; i++) {
      const a = (i / 6 - 0.5) * 1.7
      const tuft = mesh(cone(0.055, 0.17, 7), M(hair, 0.6),
        Math.sin(a) * 0.15, 0.3 + Math.cos(a * 2) * 0.02, Math.cos(a) * 0.1 - 0.03, head)
      tuft.rotation.z = -a * 0.55
      tuft.rotation.x = -0.25
    }
  }
  if (name) {
    const tag = textSprite('● ' + name)
    tag.position.set(0, hipY + 1.42, 0)
    g.add(tag)
  }
  // soft contact shadow
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20),
    new THREE.MeshBasicMaterial({ color: 0x2a1030, transparent: true, opacity: 0.18, depthWrite: false }))
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.02
  g.add(shadow)
  return { group: g, armL, armR, legL, legR, head }
}

function walkPose(c, phase, amount = 1) {
  const s = Math.sin(phase) * 0.55 * amount
  c.legL.rotation.x = s; c.legR.rotation.x = -s
  c.armL.rotation.x = -s * 0.8; c.armR.rotation.x = s * 0.8
  c.group.position.y = Math.abs(Math.cos(phase)) * 0.045 * amount
}
function idlePose(c, t) {
  c.legL.rotation.x *= 0.85; c.legR.rotation.x *= 0.85
  c.armL.rotation.x = Math.sin(t * 1.6) * 0.05
  c.armR.rotation.x = -Math.sin(t * 1.6) * 0.05
  c.group.position.y = Math.sin(t * 2) * 0.012
}

// Renderer/scene lifecycle with auto-quality + dispose + perf debug.
function useGameScene(canvasRef, setup, deps = []) {
  const apiRef = useRef(null)
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.12
    let quality = 0
    const ratios = [Math.min(window.devicePixelRatio || 1, 1.6), 1.25, 1]
    renderer.setPixelRatio(ratios[0])
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 80)
    const resize = () => {
      const w = canvas.clientWidth || 360, h = canvas.clientHeight || 420
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)
    const world = setup({ scene, camera, renderer, canvas }) || {}
    apiRef.current = world
    let raf = 0, last = performance.now(), t = 0
    let slowFrames = 0, frameCount = 0, frameMsAvg = 16
    const loop = (now) => {
      raf = requestAnimationFrame(loop)
      const dtMs = now - last
      last = now
      const dt = Math.min(0.05, dtMs / 1000)
      t += dt
      frameCount++
      frameMsAvg = frameMsAvg * 0.94 + Math.min(dtMs, 100) * 0.06
      if (dtMs > 30) slowFrames++; else slowFrames = Math.max(0, slowFrames - 1)
      if (slowFrames > 90 && quality < ratios.length - 1) {
        quality++; slowFrames = 0
        renderer.setPixelRatio(ratios[quality]); resize()
      }
      world.update?.(dt, t)
      renderer.render(scene, camera)
    }
    raf = requestAnimationFrame(loop)
    window.__babuGames = {
      perf: () => ({
        drawCalls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        quality, frameMs: Math.round(frameMsAvg * 10) / 10, frames: frameCount,
      }),
      game: () => world.debug?.(),
      act: (name, arg) => world.act?.(name, arg),
    }
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      world.dispose?.()
      scene.traverse((o) => {
        o.geometry?.dispose?.()
        const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : []
        for (const m of mats) {
          if ([...matCache.values()].includes(m)) continue
          m.map?.dispose?.(); m.dispose?.()
        }
      })
      renderer.dispose()
      if (window.__babuGames) delete window.__babuGames
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return apiRef
}

function lights(scene, sky = 0xfff2e0, ground = 0x8a6a8a) {
  scene.add(new THREE.HemisphereLight(sky, ground, 1.3))
  const key = new THREE.DirectionalLight(0xfff1dd, 2.3)
  key.position.set(4, 8, 6)
  scene.add(key)
  const rim = new THREE.DirectionalLight(0xffb3d9, 0.7)
  rim.position.set(-5, 4, -6)
  scene.add(rim)
}

function confettiPoints(scene, n = 140) {
  const geo = new THREE.BufferGeometry()
  const pos = new Float32Array(n * 3)
  const col = new Float32Array(n * 3)
  const palette = [0xff5c93, 0xffd166, 0x7dd3fc, 0xa78bfa, 0x4ade80, 0xfb923c].map((c) => new THREE.Color(c))
  for (let i = 0; i < n; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 9
    pos[i * 3 + 1] = Math.random() * 6
    pos[i * 3 + 2] = (Math.random() - 0.5) * 4
    const c = palette[i % palette.length]
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.11, vertexColors: true, transparent: true, opacity: 0.95 }))
  pts.visible = false
  scene.add(pts)
  return {
    burst() { pts.visible = true; pts.position.y = 0 },
    update(dt) {
      if (!pts.visible) return
      pts.position.y -= dt * 1.1
      pts.rotation.y += dt * 0.25
      if (pts.position.y < -6.5) pts.visible = false
    },
  }
}

const themeColors = () => {
  const map = {
    'pink-gold': [0xff5c93, 0xffb3d3, 0xffd166], 'purple-party': [0x8b5cf6, 0xd8b4fe, 0xff7ac6],
    'blue-sky': [0x0ea5e9, 0x7dd3fc, 0xfde68a], rainbow: [0xf43f5e, 0xf59e0b, 0x22c55e],
    'sunny-yellow': [0xf59e0b, 0xfde68a, 0xfb7185], 'mint-fresh': [0x10b981, 0xa7f3d0, 0x38bdf8],
    'sky-blue': [0x0284c7, 0xbae6fd, 0xfbbf24], 'coral-fun': [0xf43f5e, 0xfecdd3, 0xfb923c],
    'rose-gold': [0xe7548f, 0xf9c5d5, 0xe8b26a], 'royal-purple': [0x7c3aed, 0xc4b5fd, 0xf0abfc],
    'classic-red': [0xdc2626, 0xfca5a5, 0xfbbf24], 'pearl-white': [0xc29a5b, 0xf3e5cf, 0xe8a2bf],
  }
  return map[cfg.theme] || map['pink-gold']
}

// ============================================================
// 1) Birthday — 3D Cake Catch
// ============================================================
function makeItem(kind, colors) {
  const g = new THREE.Group()
  if (kind === 'slice') {
    const cake = mesh(cyl(0.3, 0.3, 0.26, 18), M(0xfff3f8, 0.6), 0, 0, 0, g)
    cake.scale.z = 0.8
    mesh(cyl(0.31, 0.31, 0.09, 18), M(colors[0], 0.5), 0, 0.15, 0, g).scale.z = 0.8
    mesh(sph(0.09), M(0xdc2626, 0.35), 0, 0.26, 0, g)
  } else if (kind === 'gift') {
    mesh(box(0.44, 0.4, 0.44), M(colors[0], 0.55), 0, 0, 0, g)
    mesh(box(0.5, 0.11, 0.5), M(colors[2], 0.5), 0, 0.25, 0, g)
    mesh(box(0.11, 0.52, 0.47), M(0xffffff, 0.5), 0, 0.02, 0, g)
    mesh(box(0.47, 0.52, 0.11), M(0xffffff, 0.5), 0, 0.02, 0, g)
  } else if (kind === 'balloon') {
    const b = mesh(sph(0.3, 16, 12), M(colors[1], 0.35), 0, 0.08, 0, g)
    b.scale.y = 1.18
    mesh(cone(0.07, 0.12), M(colors[1], 0.4), 0, -0.32, 0, g).rotation.x = Math.PI
  } else if (kind === 'candy') {
    mesh(sph(0.24, 16, 12), M(colors[2], 0.4), 0, 0, 0, g)
    for (const s of [-1, 1]) {
      const w = mesh(cone(0.16, 0.3, 10), M(0xffffff, 0.5), 0.34 * s, 0, 0, g)
      w.rotation.z = s * Math.PI / 2
    }
  } else if (kind === 'star' || kind === 'photo') {
    const st = mesh(new THREE.OctahedronGeometry(0.34), new THREE.MeshStandardMaterial({
      color: kind === 'star' ? 0xffc93c : 0xff7ac6, roughness: 0.25, metalness: 0.55,
      emissive: kind === 'star' ? 0x8a5a00 : 0x7c1d4e, emissiveIntensity: 0.55,
    }), 0, 0, 0, g)
    st.scale.y = 1.35
    mesh(new THREE.TorusGeometry(0.42, 0.035, 8, 24), M(0xffe9a8, 0.3), 0, 0, 0, g).rotation.x = Math.PI / 2.4
  } else { // bad: chilli
    const body = mesh(cone(0.16, 0.62, 12), M(0xdc2626, 0.4), 0, -0.05, 0, g)
    body.rotation.z = 0.5; body.rotation.x = Math.PI
    mesh(cyl(0.05, 0.08, 0.2), M(0x2f7d4f, 0.6), 0.14, 0.3, 0, g).rotation.z = -0.4
  }
  g.userData.kind = kind
  return g
}

export function BirthdayGame({ onAdvance }) {
  const canvasRef = useRef(null)
  const stateRef = useRef({ phase: 'ready', score: 0, caught: 0, layers: 0, time: 45, plateX: 0, slowUntil: 0 })
  const [hud, setHud] = useState({ phase: 'ready', score: 0, caught: 0, layers: 0, time: 45 })
  const [toast, setToast] = useState('')
  const [tray, setTray] = useState([])
  const toastTimer = useRef(null)
  const wishes = useMemo(() => (cfg.letters?.length ? cfg.letters : [{ title: 'A wish for you ✨', body: 'May all your wishes come true!' }]), [])
  const photos = useMemo(() => (cfg.photos || []).filter((p) => p.src), [])
  const reduced = reducedMotion()

  const showToast = useCallback((msg) => {
    setToast(msg)
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(''), 2600)
  }, [])

  useGameScene(canvasRef, ({ scene, camera }) => {
    const colors = themeColors()
    scene.background = new THREE.Color(0xffeef6)
    scene.fog = new THREE.Fog(0xffeef6, 18, 36)
    lights(scene)
    camera.position.set(0, 3.4, 9.2)
    camera.lookAt(0, 2.1, 0)
    // party room
    const floor = mesh(box(11, 0.2, 7), M(0xfff0f6, 0.9), 0, -0.1, 0, scene)
    floor.receiveShadow = true
    mesh(box(11, 7.5, 0.25), M(0xffe0ee, 0.95), 0, 3.6, -2.6, scene)
    for (const s of [-1, 1]) mesh(box(0.25, 7.5, 7), M(0xffc9dd, 0.95), 5.4 * s, 3.6, 0, scene)
    // bunting + balloons decor (merged look, few meshes)
    const buntColors = [0xff5c93, 0xffd166, 0x38bdf8, 0xa78bfa, 0x34d399]
    for (let i = 0; i < 11; i++) {
      const x = -4.6 + i * 0.92
      const y = 6.1 - Math.sin((i / 10) * Math.PI) * 0.7
      const flag = mesh(cone(0.3, 0.62, 4), M(buntColors[i % 5], 0.7), x, y, -2.3, scene)
      flag.rotation.x = Math.PI; flag.scale.z = 0.25
    }
    for (const [x, c] of [[-4.5, 0x38bdf8], [4.5, 0xa78bfa], [-3.9, 0xffb020], [3.9, 0xff5c93]]) {
      const b = mesh(sph(0.42, 14, 10), M(c, 0.35), x, 3.4 + Math.abs(x) * 0.12, -1.8, scene)
      b.scale.y = 1.18
    }
    // birthday character cheering at side
    const hero = buildChar({ female: true, hair: 0x6b3a1e, top: 0xa4133c, pants: 0x1d2a52, shoes: 0xffffff, name: cfg.name })
    hero.group.position.set(-3.05, 0, 0.4)
    hero.group.scale.setScalar(0.92)
    hero.group.rotation.y = 0.5
    scene.add(hero.group)
    // plate + building cake on it
    const plate = new THREE.Group(); plate.position.set(0, 0.32, 0.6); scene.add(plate)
    mesh(cyl(0.85, 0.55, 0.14, 24), M(0xffffff, 0.3), 0, 0, 0, plate)
    mesh(cyl(0.88, 0.88, 0.05, 24), M(colors[2], 0.35), 0, 0.08, 0, plate)
    const layerMeshes = [0, 1, 2].map((i) => {
      const r = 0.62 - i * 0.14
      const layer = new THREE.Group()
      mesh(cyl(r, r, 0.34, 22), M([colors[0], 0xfff7fb, colors[1]][i], 0.55), 0, 0, 0, layer)
      mesh(cyl(r + 0.02, r + 0.02, 0.1, 22), M(0xffffff, 0.5), 0, 0.16, 0, layer)
      layer.position.y = 0.28 + i * 0.36
      layer.visible = false
      plate.add(layer)
      return layer
    })
    const candle = mesh(cyl(0.045, 0.045, 0.42), M(0xff5c93, 0.5), 0, 1.55, 0, plate)
    candle.visible = false
    const flame = mesh(sph(0.07, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffc93c }), 0, 1.85, 0, plate)
    flame.scale.y = 1.6; flame.visible = false
    const confetti = confettiPoints(scene)
    const items = []
    let spawnIn = 0.4, wishIdx = 0, photoIdx = 0, shake = 0, lastSecond = 45
    const S = stateRef.current
    const syncHud = () => setHud({ phase: S.phase, score: S.score, caught: S.caught, layers: S.layers, time: Math.ceil(S.time) })

    const spawn = (forceKind) => {
      const roll = Math.random()
      const kind = forceKind || (roll < 0.1 ? 'star' : roll < 0.17 ? 'photo' : roll < 0.3 ? 'bad'
        : ['slice', 'gift', 'balloon', 'candy'][Math.floor(Math.random() * 4)])
      const item = makeItem(kind, colors)
      item.position.set((Math.random() - 0.5) * 7.4, 7.2, 0.6)
      item.userData.spin = (Math.random() - 0.5) * 2.4
      scene.add(item)
      items.push(item)
      return item
    }
    const catchItem = (kind) => {
      if (kind === 'bad') {
        shake = 0.45
        S.slowUntil = performance.now() + 2000
        showToast('Arre mirchi! 🌶️ Plate slowed for 2 seconds!')
        return
      }
      S.caught++
      S.score += kind === 'star' ? 50 : kind === 'photo' ? 40 : 20
      const layers = Math.min(3, Math.floor(S.caught / 6))
      if (layers > S.layers) {
        S.layers = layers
        layerMeshes[layers - 1].visible = true
        showToast(`Cake layer ${layers} ready! 🎂`)
        if (layers === 3) { candle.visible = true; flame.visible = true; confetti.burst() }
      }
      if (kind === 'star') {
        const w = wishes[wishIdx % wishes.length]; wishIdx++
        showToast(`⭐ ${w.title} — ${String(w.body || '').split('\n')[0]}`)
      }
      if (kind === 'photo' && photos.length) {
        const p = photos[photoIdx % photos.length]; photoIdx++
        setTray((t) => [...t.slice(-5), p])
        showToast('📸 A memory joined your cake tray!')
      }
      syncHud()
    }
    return {
      update(dt, t) {
        hero.armL.rotation.z = -2.5 + Math.sin(t * 5) * 0.35
        hero.armR.rotation.z = 2.5 - Math.sin(t * 5) * 0.35
        hero.group.position.y = Math.abs(Math.sin(t * 5)) * 0.09
        if (flame.visible) flame.scale.y = 1.6 + Math.sin(t * 14) * 0.25
        confetti.update(dt)
        // plate follows target with smoothing (slow after chilli)
        const slowed = performance.now() < S.slowUntil
        const k = 1 - Math.exp(-dt * (slowed ? 3.2 : 11))
        plate.position.x += (S.plateX - plate.position.x) * k
        if (shake > 0) { shake -= dt; plate.rotation.z = Math.sin(t * 42) * 0.09 * shake } else plate.rotation.z = 0
        if (S.phase !== 'playing') return
        S.time -= dt
        if (S.time <= 0) {
          S.time = 0; S.phase = 'done'; confetti.burst(); syncHud()
          return
        }
        if (Math.ceil(S.time) !== lastSecond) { lastSecond = Math.ceil(S.time); syncHud() }
        spawnIn -= dt
        const elapsed = 45 - S.time
        if (spawnIn <= 0) {
          spawn()
          spawnIn = Math.max(0.42, 0.95 - elapsed * 0.012) * (reduced ? 1.35 : 1)
        }
        const fall = (2.5 + elapsed * 0.055) * (reduced ? 0.75 : 1)
        for (let i = items.length - 1; i >= 0; i--) {
          const item = items[i]
          item.position.y -= fall * dt
          item.rotation.y += item.userData.spin * dt
          item.rotation.z = Math.sin(t * 3 + i) * 0.18
          const caught = item.position.y < 0.95 && Math.abs(item.position.x - plate.position.x) < 0.85
          if (caught || item.position.y < -0.6) {
            if (caught) catchItem(item.userData.kind)
            scene.remove(item)
            items.splice(i, 1)
          }
        }
      },
      debug: () => ({ game: 'cake-catch', ...S, items: items.length }),
      act: (name, arg) => {
        if (name === 'start') { S.phase = 'playing'; syncHud() }
        if (name === 'spawnAtPlate') {
          const item = spawn(arg || 'slice')
          item.position.set(plate.position.x, 1.4, 0.6)
        }
        if (name === 'finish') { S.time = 0.01 }
        if (name === 'resetLayers') {
          layerMeshes.forEach((l) => { l.visible = false })
          candle.visible = false; flame.visible = false
          items.forEach((it) => scene.remove(it)); items.length = 0
          lastSecond = 45
        }
      },
    }
  }, [])

  const start = () => {
    const S = stateRef.current
    Object.assign(S, { phase: 'playing', score: 0, caught: 0, layers: 0, time: 45, slowUntil: 0 })
    setTray([])
    setHud({ phase: 'playing', score: 0, caught: 0, layers: 0, time: 45 })
    window.__babuGames?.act?.('resetLayers')
  }
  const onDrag = (e) => {
    const rect = canvasRef.current.getBoundingClientRect()
    const x = ((e.clientX - rect.left) / rect.width) * 2 - 1
    stateRef.current.plateX = THREE.MathUtils.clamp(x * 4.1, -3.9, 3.9)
  }
  const title = hud.score >= 420 ? 'Cake Champion 🏆' : hud.score >= 240 ? 'Party Star ⭐' : 'Mithaas Master 🍰'
  return (
    <div className="game3d-wrap">
      <div className="game3d-hud" role="status" aria-live="polite">
        <span>🎂 Score <b>{hud.score}</b></span>
        <span>🍰 Layers <b>{hud.layers}/3</b></span>
        <span>⏱️ <b>{hud.time}s</b></span>
      </div>
      <div className="game3d-stage">
        <canvas ref={canvasRef} className="game3d-canvas" aria-label="3D Cake Catch game. Drag to move the plate."
          onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); onDrag(e) }}
          onPointerMove={(e) => { if (e.buttons) onDrag(e) }} />
        {toast && <div className="game3d-toast" role="status">{toast}</div>}
        {tray.length > 0 && (
          <div className="game3d-tray" aria-label="Collected memories">
            {tray.map((p, i) => <img key={i} src={p.src} alt={p.caption || 'Memory'} />)}
          </div>
        )}
        {hud.phase === 'ready' && (
          <div className="game3d-overlay">
            <h3>🎂 3D Cake Catch</h3>
            <p>Drag the plate and catch the falling treats. Build all 3 cake layers before time runs out — golden stars hide wishes, pink stars hide photos. Avoid the chilli! 🌶️</p>
            <button type="button" className="btn bd-big-btn" onClick={start}>Start catching 🎉</button>
          </div>
        )}
        {hud.phase === 'done' && (
          <div className="game3d-overlay">
            <h3>{title}</h3>
            <p>You caught {hud.caught} treats and built {hud.layers}/3 cake layers. Score: <b>{hud.score}</b> 🎂</p>
            <div className="bd-btn-row">
              <button type="button" className="btn bd-big-btn" onClick={onAdvance}>Continue 💖</button>
              <button type="button" className="btn btn-ghost" onClick={start}>Play again ↺</button>
            </div>
          </div>
        )}
      </div>
      <p className="game3d-hint">Drag on the game to move the plate 👆
        <button type="button" className="game3d-skip" onClick={onAdvance}>Skip game →</button>
      </p>
    </div>
  )
}

// ============================================================
// 2) Friendship — 3D Dost Test quiz
// ============================================================
export function FriendshipGame({ onAdvance }) {
  const canvasRef = useRef(null)
  const quiz = useMemo(() => cleanQuizClient(cfg.quiz, FRIENDSHIP_QUIZ_DEFAULTS).slice(0, 8), [])
  const [idx, setIdx] = useState(0)
  const [score, setScore] = useState(0)
  const [phase, setPhase] = useState('ready') // ready | ask | right | wrong | done
  const [picked, setPicked] = useState('')
  const animRef = useRef({ mode: 'idle', until: 0 })
  const options = useMemo(() => {
    if (idx >= quiz.length) return []
    const q = quiz[idx]
    const all = [q.correct, ...q.wrong]
    // deterministic shuffle per question so correct is not always first
    const seed = (idx * 7 + 3) % 3
    return all.map((_, i) => all[(i + seed) % 3])
  }, [idx, quiz])
  const balloonColors = ['#ff5c93', '#38bdf8', '#ffb020']

  useGameScene(canvasRef, ({ scene, camera }) => {
    const colors = themeColors()
    scene.background = new THREE.Color(0xdff4ff)
    scene.fog = new THREE.Fog(0xdff4ff, 16, 34)
    lights(scene, 0xeaf7ff, 0x7a9a6a)
    camera.position.set(0, 2.6, 8.6)
    camera.lookAt(0, 1.7, 0)
    // park: ground, path, trees, bench, sun
    mesh(cyl(7.5, 7.5, 0.18, 28), M(0x8fd694, 0.95), 0, -0.09, -1, scene)
    mesh(box(3.4, 0.06, 7), M(0xf3e2c7, 0.95), 0, 0.03, 0.4, scene)
    const sun = mesh(sph(0.55, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffd166 }), -4.6, 5.4, -4, scene)
    sun.scale.z = 0.4
    for (const [x, z, s] of [[-4.4, -2.6, 1.15], [4.4, -2.6, 1.3], [-3.2, -3.6, 0.9], [3.1, -3.8, 0.95]]) {
      mesh(cyl(0.14, 0.2, 1.5), M(0x7a4a2b, 0.9), x, 0.75, z, scene)
      const crown = mesh(sph(0.95 * s, 14, 10), M(0x3da35d, 0.85), x, 2.1 * s, z, scene)
      crown.scale.y = 1.12
      mesh(sph(0.6 * s, 12, 10), M(0x57b96e, 0.85), x + 0.55 * s, 1.7 * s, z + 0.2, scene)
    }
    // bench
    const bench = new THREE.Group(); bench.position.set(0, 0, -2.5); scene.add(bench)
    mesh(box(2.6, 0.12, 0.55), M(0xa9744f, 0.8), 0, 0.55, 0, bench)
    mesh(box(2.6, 0.5, 0.1), M(0xa9744f, 0.8), 0, 0.95, -0.28, bench)
    for (const s of [-1, 1]) mesh(box(0.12, 0.55, 0.5), M(0x5b4636, 0.8), 1.1 * s, 0.27, 0, bench)
    // friends
    const sender = cfg.creatorName || 'Bestie'
    const a = buildChar({ female: false, hair: 0x201812, top: 0x2f4a8a, vest: 0x17171d, pants: 0x2e3440, shoes: 0x7a4a2b, name: sender })
    a.group.position.set(-0.85, 0, 0.2); a.group.rotation.y = 0.28; scene.add(a.group)
    const b = buildChar({ female: true, hair: 0x5a3418, top: colors[0], pants: 0x1d2a52, shoes: 0xffffff, name: cfg.name })
    b.group.position.set(0.85, 0, 0.2); b.group.rotation.y = -0.28; scene.add(b.group)
    // answer balloons
    const balloons = [0xff5c93, 0x38bdf8, 0xffb020].map((c, i) => {
      const g = new THREE.Group()
      const body = mesh(sph(0.42, 16, 12), M(c, 0.35), 0, 0, 0, g)
      body.scale.y = 1.18
      mesh(cone(0.09, 0.16), M(c, 0.4), 0, -0.55, 0, g).rotation.x = Math.PI
      mesh(cyl(0.012, 0.012, 1.1, 6), M(0x8a6d8a, 0.8), 0, -1.15, 0, g)
      g.position.set(-2.5 + i * 2.5, 3.9, -0.6)
      scene.add(g)
      return g
    })
    const confetti = confettiPoints(scene)
    return {
      update(dt, t) {
        confetti.update(dt)
        balloons.forEach((g, i) => {
          g.position.y = 3.9 + Math.sin(t * 1.7 + i * 2.1) * 0.16
          g.rotation.z = Math.sin(t * 1.3 + i) * 0.08
        })
        const anim = animRef.current
        const active = performance.now() < anim.until
        if (active && anim.mode === 'highfive') {
          const jump = Math.abs(Math.sin(t * 9)) * 0.22
          a.group.position.y = jump; b.group.position.y = jump
          a.armR.rotation.z = 2.65; b.armL.rotation.z = -2.65
          a.armL.rotation.z = -0.4; b.armR.rotation.z = 0.4
        } else if (active && anim.mode === 'laugh') {
          a.head.rotation.z = Math.sin(t * 11) * 0.16
          b.head.rotation.z = -Math.sin(t * 11) * 0.16
          a.group.position.y = Math.abs(Math.sin(t * 7)) * 0.05
          b.group.position.y = Math.abs(Math.cos(t * 7)) * 0.05
          idlePose(a, t); idlePose(b, t + 2)
        } else {
          a.head.rotation.z *= 0.9; b.head.rotation.z *= 0.9
          a.armR.rotation.z += (0.12 - a.armR.rotation.z) * 0.12
          b.armL.rotation.z += (-0.12 - b.armL.rotation.z) * 0.12
          idlePose(a, t); idlePose(b, t + 2)
        }
        if (anim.mode === 'celebrate' && !anim.burstDone) { confetti.burst(); anim.burstDone = true }
      },
      debug: () => ({ game: 'dost-test' }),
      act: (name) => {
        if (name === 'highfive') animRef.current = { mode: 'highfive', until: performance.now() + 1500 }
        if (name === 'laugh') animRef.current = { mode: 'laugh', until: performance.now() + 1500 }
        if (name === 'celebrate') animRef.current = { mode: 'celebrate', until: performance.now() + 2000 }
      },
    }
  }, [])

  const answer = (opt) => {
    if (phase !== 'ask') return
    const right = opt === quiz[idx].correct
    setPicked(opt)
    if (right) {
      setScore((s) => s + 1)
      setPhase('right')
      window.__babuGames?.act?.('highfive')
    } else {
      setPhase('wrong')
      window.__babuGames?.act?.('laugh')
    }
  }
  const next = () => {
    if (idx + 1 >= quiz.length) {
      setPhase('done')
      try { sessionStorage.setItem('babu-dost-score', JSON.stringify({ score, total: quiz.length, title: dostTitle(score, quiz.length) })) } catch { /* ignore */ }
      window.__babuGames?.act?.('celebrate')
    } else {
      setIdx(idx + 1); setPicked(''); setPhase('ask')
    }
  }
  const q = quiz[Math.min(idx, quiz.length - 1)]
  const card = (cfg.letters || [])[idx % Math.max(1, (cfg.letters || []).length)]
  const photo = (cfg.photos || []).filter((p) => p.src)[idx % Math.max(1, (cfg.photos || []).filter((p) => p.src).length)]
  return (
    <div className="game3d-wrap">
      <div className="game3d-hud" role="status" aria-live="polite">
        <span>🤝 Dost Test</span>
        <span>Question <b>{Math.min(idx + 1, quiz.length)}/{quiz.length}</b></span>
        <span>⭐ Score <b>{score}</b></span>
      </div>
      <div className="game3d-stage">
        <canvas ref={canvasRef} className="game3d-canvas" aria-label="3D Dost Test game scene" />
        {phase === 'ready' && (
          <div className="game3d-overlay">
            <h3>🤝 3D Dost Test</h3>
            <p>{cfg.creatorName || 'Your bestie'} has {quiz.length} questions for you, {cfg.name}. Right answers earn a high-five — wrong answers earn a funny punishment!</p>
            <button type="button" className="btn bd-big-btn" onClick={() => setPhase('ask')}>Start the test 🎉</button>
          </div>
        )}
        {phase === 'done' && (
          <div className="game3d-overlay">
            <h3>{dostTitle(score, quiz.length)}</h3>
            <p>You scored <b>{score}/{quiz.length}</b>. Your title is now printed on your certificate! 🏅</p>
            <div className="bd-btn-row">
              <button type="button" className="btn bd-big-btn" onClick={onAdvance}>See my certificate 🏅</button>
              <button type="button" className="btn btn-ghost" onClick={() => { setIdx(0); setScore(0); setPhase('ask') }}>Play again ↺</button>
            </div>
          </div>
        )}
      </div>
      {(phase === 'ask' || phase === 'right' || phase === 'wrong') && (
        <div className="game3d-panel" role="group" aria-label="Quiz question">
          <h3>{q.q}</h3>
          {phase === 'ask' && (
            <div className="game3d-options">
              {options.map((opt, i) => (
                <button key={opt + i} type="button" className="game3d-option"
                  style={{ '--opt': balloonColors[i] }} onClick={() => answer(opt)}>
                  <span aria-hidden="true">🎈</span> {opt}
                </button>
              ))}
            </div>
          )}
          {phase === 'right' && (
            <div className="game3d-result right" role="status">
              <b>Pakka dost! 🙌 Correct!</b>
              {photo && <img src={photo.src} alt={photo.caption || 'A memory'} />}
              {card && <p>{card.title} — {String(card.body || '').split('\n')[0]}</p>}
              <button type="button" className="btn bd-big-btn" onClick={next}>
                {idx + 1 >= quiz.length ? 'See my title 🏆' : 'Next question →'}
              </button>
            </div>
          )}
          {phase === 'wrong' && (
            <div className="game3d-result wrong" role="status">
              <b>Oops! 😂 {q.punishment || 'Punishment: one chai is on you ☕'}</b>
              <p>The right answer was: <b>{q.correct}</b></p>
              <button type="button" className="btn bd-big-btn" onClick={next}>
                {idx + 1 >= quiz.length ? 'See my title 🏆' : 'Next question →'}
              </button>
            </div>
          )}
        </div>
      )}
      <p className="game3d-hint">Tap a balloon answer 🎈
        <button type="button" className="game3d-skip" onClick={onAdvance}>Skip game →</button>
      </p>
    </div>
  )
}

// ============================================================
// 3) Anniversary — 3D Dil Wala Safar
// ============================================================
const SAFAR_TEMPLATES = [
  { title: 'The day we met ✨', body: 'The day everything quietly changed.' },
  { title: 'Our first long talk 🌙', body: 'Neither of us wanted that night to end.' },
  { title: 'Our first adventure 🌍', body: 'Anywhere is home with you.' },
  { title: 'A moment I keep replaying 💖', body: 'Your smile, that day, forever.' },
  { title: 'Through every season 🌹', body: 'You stood by me, always.' },
  { title: 'Today, and forever 💍', body: 'Still my favourite person. Still my favourite story.' },
]

export function AnniversaryGame({ onAdvance }) {
  const canvasRef = useRef(null)
  const stops = useMemo(() => {
    const miles = (cfg.milestones || []).filter((m) => m.title || m.body)
    const base = miles.length ? miles : SAFAR_TEMPLATES
    const list = [...base]
    let i = 0
    while (list.length < 6) { list.push(SAFAR_TEMPLATES[i % SAFAR_TEMPLATES.length]); i++ }
    return list.slice(0, 7)
  }, [])
  const quiz = useMemo(() => cleanQuizClient(cfg.quiz, ANNIVERSARY_QUIZ_DEFAULTS), [])
  const photos = useMemo(() => (cfg.photos || []).filter((p) => p.src), [])
  const [stop, setStop] = useState(-1) // -1 ready, 0..n-1 at stop, n done
  const [phase, setPhase] = useState('ready') // ready | walking | ask | right | wrong | done
  const [filled, setFilled] = useState(0)
  const walkRef = useRef({ target: -1, walking: false })
  const options = useMemo(() => {
    if (stop < 0 || stop >= stops.length) return []
    const q = quiz[stop % quiz.length]
    const all = [q.correct, ...q.wrong]
    const seed = (stop * 5 + 1) % 3
    return all.map((_, i) => all[(i + seed) % 3])
  }, [stop, stops.length, quiz])

  useGameScene(canvasRef, ({ scene, camera }) => {
    const colors = themeColors()
    scene.background = new THREE.Color(0xfff0f5)
    scene.fog = new THREE.Fog(0xfff0f5, 22, 46)
    lights(scene, 0xfff0f5, 0x9a7a8a)
    camera.position.set(0, 3.15, 8.6)
    camera.lookAt(0, 1.3, -1)
    const n = stops.length
    const stopPos = stops.map((_, i) => new THREE.Vector3(
      Math.sin(i * 1.15) * 2.6, 0, 2.8 - i * 2.35))
    // ground + winding path discs
    mesh(cyl(11, 11, 0.18, 30), M(0xf9d7e6, 0.95), 0, -0.09, -4, scene)
    const pathMat = M(0xffffff, 0.85)
    for (let i = 0; i < 60; i++) {
      const tPos = i / 59
      const seg = Math.min(n - 2, Math.floor(tPos * (n - 1)))
      const local = tPos * (n - 1) - seg
      const p = stopPos[seg].clone().lerp(stopPos[seg + 1], local)
      const disc = mesh(cyl(0.62, 0.62, 0.05, 16), i % 2 ? pathMat : M(colors[1], 0.85), p.x, 0.03, p.z, scene)
      disc.scale.z = 0.75
    }
    // stops: heart piece + photo frame + roses
    const heartPieces = []
        stops.forEach((m, i) => {
      const p = stopPos[i]
      const heart = new THREE.Mesh(heartShape(0.52),
        new THREE.MeshStandardMaterial({ color: 0xd8cdd4, roughness: 0.5, metalness: 0.1 }))
      heart.position.set(p.x, 1.55, p.z - 0.55)
      scene.add(heart)
      heartPieces.push(heart)
      mesh(cyl(0.05, 0.07, 1.25), M(0xc9a24b, 0.4), p.x, 0.62, p.z - 0.55, scene)
      // frame
      const frame = new THREE.Group()
      frame.position.set(p.x + (i % 2 ? -1.55 : 1.55), 1.35, p.z - 0.4)
      frame.rotation.y = i % 2 ? 0.4 : -0.4
      mesh(box(1.06, 1.3, 0.07), M(0x8a5a2b, 0.45), 0, 0, 0, frame)
      mesh(new THREE.PlaneGeometry(0.98, 1.22), M(0xffffff, 0.8), 0, 0, 0.04, frame)
      const photo = photos[i % Math.max(1, photos.length)]
      if (photo?.src) {
        const photoMat = new THREE.MeshBasicMaterial({ color: 0xf9c5d5 })
        mesh(new THREE.PlaneGeometry(0.92, 1.16), photoMat, 0, 0, 0.055, frame)
        const img = new Image()
        img.onload = () => {
          const c = document.createElement('canvas'); c.width = 256; c.height = 324
          const g = c.getContext('2d')
          const scale = Math.max(c.width / img.width, c.height / img.height)
          const w = img.width * scale, h = img.height * scale
          g.drawImage(img, (c.width - w) / 2, (c.height - h) / 2, w, h)
          const tex = new THREE.CanvasTexture(c)
          tex.colorSpace = THREE.SRGBColorSpace
          photoMat.map = tex; photoMat.color.set(0xffffff); photoMat.needsUpdate = true
        }
        img.src = photo.src
      } else {
        mesh(new THREE.PlaneGeometry(0.92, 1.16), M(colors[1], 0.7), 0, 0, 0.045, frame)
        const h = new THREE.Mesh(heartShape(0.3), M(colors[0], 0.45))
        h.position.z = 0.09; frame.add(h)
      }
      scene.add(frame)
      // rose bushes
      for (const s of [-1, 1]) {
        const bush = mesh(sph(0.42, 12, 10), M(0x3da35d, 0.9), p.x + 1.15 * s, 0.34, p.z + 0.25, scene)
        bush.scale.y = 0.75
        for (let r = 0; r < 3; r++) {
          mesh(sph(0.09, 8, 8), M(0xdc2626, 0.5),
            p.x + 1.15 * s + (r - 1) * 0.22, 0.55 + (r % 2) * 0.14, p.z + 0.55, scene)
        }
      }
    })
    // big heart at the end
    const endPos = stopPos[n - 1]
    const bigHeart = new THREE.Mesh(heartShape(1.15),
      new THREE.MeshStandardMaterial({ color: 0xe7548f, roughness: 0.35, metalness: 0.15, emissive: 0x7c1d4e, emissiveIntensity: 0.25, transparent: true, opacity: 0.25 }))
    bigHeart.position.set(endPos.x, 2.6, endPos.z - 2.2)
    scene.add(bigHeart)
    const arch = mesh(new THREE.TorusGeometry(1.9, 0.09, 10, 32, Math.PI), M(0xc9a24b, 0.35),
      endPos.x, 0.1, endPos.z - 2.2, scene)
    arch.rotation.z = 0
    // couple holding hands
    const sender = cfg.creatorName || 'Your Love'
    const a = buildChar({ female: false, hair: 0x201812, top: 0x2f4a8a, vest: 0x17171d, pants: 0x2e3440, shoes: 0x7a4a2b, name: sender })
    const b = buildChar({ female: true, hair: 0x6b3a1e, top: 0xa4133c, pants: 0x1d2a52, shoes: 0xffffff, name: cfg.name })
    const couple = new THREE.Group()
    a.group.position.set(-0.42, 0, 0); b.group.position.set(0.42, 0, 0)
    couple.add(a.group, b.group)
    couple.position.copy(stopPos[0]).add(new THREE.Vector3(0, 0, 1.7))
    couple.rotation.y = Math.PI // face away (-Z, down the path)
    scene.add(couple)
    const confetti = confettiPoints(scene, 170)
    let walkPhase = 0, arrivedFor = -1
    const camTarget = new THREE.Vector3()
    return {
      update(dt, t) {
        confetti.update(dt)
        heartPieces.forEach((h, i) => {
          h.rotation.y = Math.sin(t * 1.6 + i) * 0.35
          h.position.y = 1.55 + Math.sin(t * 2 + i * 1.3) * 0.07
        })
        bigHeart.rotation.y = Math.sin(t * 0.9) * 0.22
        const w = walkRef.current
        const dest = w.target >= 0 ? stopPos[w.target].clone().add(new THREE.Vector3(0, 0, 0.95)) : null
        if (w.walking && dest) {
          const to = dest.clone().sub(couple.position); to.y = 0
          const dist = to.length()
          if (dist < 0.08) {
            w.walking = false
            if (arrivedFor !== w.target) {
              arrivedFor = w.target
              window.dispatchEvent(new CustomEvent('babu-safar-arrived', { detail: w.target }))
            }
            idlePose(a, t); idlePose(b, t + 2)
            a.armR.rotation.z = 0.85; b.armL.rotation.z = -0.85 // joined hands
          } else {
            const dir = to.normalize()
            couple.position.addScaledVector(dir, Math.min(dist, dt * 1.55))
            const targetYaw = Math.atan2(dir.x, dir.z)
            let dy = targetYaw - couple.rotation.y
            while (dy > Math.PI) dy -= Math.PI * 2
            while (dy < -Math.PI) dy += Math.PI * 2
            couple.rotation.y += dy * Math.min(1, dt * 6)
            walkPhase += dt * 7.5
            walkPose(a, walkPhase); walkPose(b, walkPhase + 0.35)
            a.armR.rotation.x = 0.25; a.armR.rotation.z = 0.85
            b.armL.rotation.x = 0.25; b.armL.rotation.z = -0.85
          }
        } else {
          idlePose(a, t); idlePose(b, t + 2)
          a.armR.rotation.z = 0.85; b.armL.rotation.z = -0.85
        }
        // gentle camera follow behind couple
        camTarget.set(couple.position.x * 0.55, 3.15, couple.position.z + 6.1)
        camera.position.lerp(camTarget, 1 - Math.exp(-dt * 2.2))
        camera.lookAt(couple.position.x * 0.7, 1.35, couple.position.z - 2.2)
      },
      debug: () => ({ game: 'dil-safar', target: walkRef.current.target, walking: walkRef.current.walking }),
      act: (name, arg) => {
        if (name === 'goto') { walkRef.current = { target: arg, walking: true } }
        if (name === 'fill') {
          const h = heartPieces[arg]
          if (h) { h.material = new THREE.MeshStandardMaterial({ color: 0xe7548f, roughness: 0.35, emissive: 0x7c1d4e, emissiveIntensity: 0.4 }) }
        }
        if (name === 'finale') {
          bigHeart.material.opacity = 1
          confetti.burst()
        }
      },
    }
  }, [])

  useEffect(() => {
    const onArrived = () => setPhase('ask')
    window.addEventListener('babu-safar-arrived', onArrived)
    return () => window.removeEventListener('babu-safar-arrived', onArrived)
  }, [])

  const goStop = (i) => {
    setStop(i); setPhase('walking')
    window.__babuGames?.act?.('goto', i)
  }
  const answer = (opt) => {
    if (phase !== 'ask') return
    const q = quiz[stop % quiz.length]
    const right = opt === q.correct
    setPhase(right ? 'right' : 'wrong')
    window.__babuGames?.act?.('fill', stop)
    setFilled((f) => Math.max(f, stop + 1))
    if (stop === stops.length - 1) window.__babuGames?.act?.('finale')
  }
  const q = stop >= 0 && stop < stops.length ? quiz[stop % quiz.length] : null
  const mile = stop >= 0 && stop < stops.length ? stops[stop] : null
  const photo = photos.length && stop >= 0 ? photos[stop % photos.length] : null
  const last = stop === stops.length - 1
  return (
    <div className="game3d-wrap">
      <div className="game3d-hud" role="status" aria-live="polite">
        <span>💗 Dil Wala Safar</span>
        <span>Stop <b>{Math.max(0, Math.min(stop + 1, stops.length))}/{stops.length}</b></span>
        <span>❤️ <b>{filled}/{stops.length}</b></span>
      </div>
      <div className="game3d-stage">
        <canvas ref={canvasRef} className="game3d-canvas" aria-label="3D Dil Wala Safar game scene" />
        {phase === 'ready' && (
          <div className="game3d-overlay">
            <h3>💗 Dil Wala Safar</h3>
            <p>Walk hand in hand through {stops.length} stops of your story, {cfg.name}. Answer a question at every stop to fill a piece of the heart — the last stop opens the way to the vow. 💍</p>
            <button type="button" className="btn bd-big-btn" onClick={() => goStop(0)}>Start our journey 💗</button>
          </div>
        )}
        {phase === 'walking' && (
          <div className="game3d-toast" role="status">Walking hand in hand… 💗</div>
        )}
      </div>
      {(phase === 'ask' || phase === 'right' || phase === 'wrong') && mile && q && (
        <div className="game3d-panel" role="group" aria-label="Story stop question">
          <h3>{mile.title}</h3>
          {photo && <img className="game3d-stop-photo" src={photo.src} alt={photo.caption || mile.title} />}
          <p>{mile.body}</p>
          <h4>{q.q}</h4>
          {phase === 'ask' && (
            <div className="game3d-options">
              {options.map((opt, i) => (
                <button key={opt + i} type="button" className="game3d-option"
                  style={{ '--opt': ['#e7548f', '#a78bfa', '#e8b26a'][i] }} onClick={() => answer(opt)}>
                  <span aria-hidden="true">💗</span> {opt}
                </button>
              ))}
            </div>
          )}
          {phase === 'right' && (
            <div className="game3d-result right" role="status">
              <b>A piece of the heart is full! ❤️</b>
              {last
                ? <button type="button" className="btn bd-big-btn" onClick={onAdvance}>The heart is whole — to my vow 💍</button>
                : <button type="button" className="btn bd-big-btn" onClick={() => goStop(stop + 1)}>Next stop →</button>}
            </div>
          )}
          {phase === 'wrong' && (
            <div className="game3d-result wrong" role="status">
              <b>{q.hint || 'Remember, my love… 🥺'}</b>
              <p>The answer was: <b>{q.correct}</b> — the heart fills anyway, because our story never stops. 💗</p>
              {last
                ? <button type="button" className="btn bd-big-btn" onClick={onAdvance}>The heart is whole — to my vow 💍</button>
                : <button type="button" className="btn bd-big-btn" onClick={() => goStop(stop + 1)}>Next stop →</button>}
            </div>
          )}
        </div>
      )}
      <p className="game3d-hint">Every stop is a chapter of us 🌹
        <button type="button" className="game3d-skip" onClick={onAdvance}>Skip game →</button>
      </p>
    </div>
  )
}
