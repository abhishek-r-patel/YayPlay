import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { reportSlowDrawing, slowFrameWatch } from '../../lib/boardView'

export type TabletopThemeColors = {
  felt: number
  wood: number
  brass: number
  bg: number
}

function readThemeColors(): TabletopThemeColors {
  const light = typeof document !== 'undefined' && document.documentElement.dataset.theme === 'light'
  return light
    ? { felt: 0x2f5d4e, wood: 0xa8764a, brass: 0xc28a20, bg: 0xefe9dc }
    : { felt: 0x1e282b, wood: 0x5a3a24, brass: 0xd9a441, bg: 0x13161b }
}

function createFeltTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#808080'
    ctx.fillRect(0, 0, 128, 128)
    for (let i = 0; i < 2400; i++) {
      const x = Math.random() * 128
      const y = Math.random() * 128
      const v = 105 + Math.floor(Math.random() * 48)
      ctx.fillStyle = `rgb(${v},${v},${v})`
      ctx.fillRect(x, y, 2, 2)
    }
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(4, 4)
  return tex
}

export type SceneContext = {
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  content: THREE.Group
  colors: TabletopThemeColors
}

export type TabletopProps = {
  className?: string
  ariaLabel: string
  tableRadius?: number
  cameraPos?: [number, number, number]
  onReady?: (ctx: SceneContext) => void
  onUpdate?: (ctx: SceneContext) => void
  onTick?: (ctx: SceneContext, dt: number, elapsed: number) => void
  updateKey?: unknown
  onFallback: () => void
}

export function TabletopFrame({
  className = 'table-scene',
  ariaLabel,
  tableRadius = 5.4,
  cameraPos = [0, 7.6, 5.4],
  onReady,
  onUpdate,
  onTick,
  updateKey,
  onFallback,
}: TabletopProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const ctxRef = useRef<SceneContext | null>(null)
  const renderNowRef = useRef<(() => void) | null>(null)
  const settleRef = useRef<() => void>(() => {})
  const onReadyRef = useRef(onReady)
  const onUpdateRef = useRef(onUpdate)
  const onTickRef = useRef(onTick)
  const onFallbackRef = useRef(onFallback)
  onReadyRef.current = onReady
  onUpdateRef.current = onUpdate
  onTickRef.current = onTick
  onFallbackRef.current = onFallback

  useEffect(() => {
    const el = hostRef.current
    if (!el) return
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    } catch {
      onFallbackRef.current()
      return
    }
    const colors = readThemeColors()
    const scene = new THREE.Scene()
    const width = el.clientWidth || 640
    const height = el.clientHeight || 400
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100)
    camera.position.set(cameraPos[0], cameraPos[1], cameraPos[2])
    camera.lookAt(0, 0, 0)

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(width, height)
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    el.innerHTML = ''
    el.appendChild(renderer.domElement)
    const lost = (event: Event) => { event.preventDefault(); onFallbackRef.current() }
    renderer.domElement.addEventListener('webglcontextlost', lost)

    const ambient = new THREE.AmbientLight(0xfff4e0, 0.78)
    scene.add(ambient)
    const key = new THREE.DirectionalLight(0xfff0d2, 1.35)
    key.position.set(4, 9, 5)
    key.castShadow = true
    key.shadow.mapSize.set(1024, 1024)
    scene.add(key)
    const rim = new THREE.DirectionalLight(0x7fd4c8, 0.48)
    rim.position.set(-5, 4, -5)
    scene.add(rim)

    const bump = createFeltTexture()
    const feltMat = new THREE.MeshStandardMaterial({
      color: colors.felt,
      roughness: 0.92,
      metalness: 0.02,
      bumpMap: bump,
      bumpScale: 0.04,
    })
    const felt = new THREE.Mesh(new THREE.CylinderGeometry(tableRadius, tableRadius, 0.24, 64), feltMat)
    felt.position.y = -0.12
    felt.receiveShadow = true
    scene.add(felt)

    const woodMat = new THREE.MeshStandardMaterial({ color: colors.wood, roughness: 0.58, metalness: 0.08 })
    const rimMesh = new THREE.Mesh(new THREE.TorusGeometry(tableRadius + 0.18, 0.26, 16, 64), woodMat)
    rimMesh.rotation.x = Math.PI / 2
    rimMesh.position.y = -0.04
    rimMesh.receiveShadow = true
    scene.add(rimMesh)

    const brassMat = new THREE.MeshStandardMaterial({ color: colors.brass, roughness: 0.32, metalness: 0.85 })
    const inlay = new THREE.Mesh(new THREE.TorusGeometry(tableRadius - 0.12, 0.045, 12, 64), brassMat)
    inlay.rotation.x = Math.PI / 2
    inlay.position.y = 0.01
    scene.add(inlay)

    const content = new THREE.Group()
    scene.add(content)

    const ctx: SceneContext = { scene, camera, content, colors }
    ctxRef.current = ctx
    const reduceMotion = typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    // Without animation, pieces go straight to where they would have landed.
    settleRef.current = () => {
      if (!reduceMotion) return
      for (let step = 0; step < 80; step++) onTickRef.current?.(ctx, 0.05, 0)
    }
    onReadyRef.current?.(ctx)
    onUpdateRef.current?.(ctx)
    settleRef.current()

    let raf = 0
    let last = performance.now()
    const start = last
    const watch = slowFrameWatch(reportSlowDrawing)
    const render = (now: number) => {
      if (!reduceMotion) watch(now)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const elapsed = (now - start) / 1000
      if (!reduceMotion) {
        onTickRef.current?.(ctx, dt, elapsed)
      }
      renderer.render(scene, camera)
      if (!reduceMotion) {
        raf = window.requestAnimationFrame(render)
      }
    }
    renderNowRef.current = () => renderer.render(scene, camera)
    render(last)

    const observer = new ResizeObserver(() => {
      const w = el.clientWidth || 640
      const h = el.clientHeight || 400
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
      if (reduceMotion) renderer.render(scene, camera)
    })
    observer.observe(el)

    return () => {
      window.cancelAnimationFrame(raf)
      observer.disconnect()
      renderer.domElement.removeEventListener('webglcontextlost', lost)
      bump.dispose()
      renderer.dispose()
      renderNowRef.current = null
      ctxRef.current = null
    }
  }, [tableRadius, cameraPos[0], cameraPos[1], cameraPos[2]])

  useEffect(() => {
    const ctx = ctxRef.current
    if (!ctx) return
    ctx.content.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry?.dispose()
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
        for (const mat of mats) {
          if (mat && 'map' in mat && mat.map instanceof THREE.Texture) mat.map.dispose()
          mat?.dispose()
        }
      }
    })
    onUpdateRef.current?.(ctx)
    settleRef.current()
    renderNowRef.current?.()
  }, [updateKey])

  return <div ref={hostRef} className={className} role="img" aria-label={ariaLabel} />
}
