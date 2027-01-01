import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import type { PublicGame } from '../../../games/yuno/types'
import { drawCardFace } from '../../../games/yuno/cardArt'
import { reportSlowDrawing, slowFrameWatch } from '../../lib/boardView'

const colors = { red: 0xa92d32, blue: 0x1f5796, green: 0x1e6d61, yellow: 0xd5a32b }

type Props = { game: PublicGame; onFailure: () => void }

function createFeltTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#1f2b2e'
    ctx.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 4200; i += 1) {
      const x = (i * 73) % 256
      const y = (i * 151) % 256
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)'
      ctx.fillRect(x, y, 2, 2)
    }
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(3, 3)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function createCardBackTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 160
  canvas.height = 232
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#f3ece0'
    ctx.beginPath()
    ctx.roundRect(0, 0, 160, 232, 16)
    ctx.fill()
    ctx.fillStyle = '#202933'
    ctx.beginPath()
    ctx.roundRect(10, 10, 140, 212, 11)
    ctx.fill()
    ctx.strokeStyle = '#d9a441'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.roundRect(20, 20, 120, 192, 8)
    ctx.stroke()
    ctx.fillStyle = '#d9a441'
    ctx.font = '700 28px Fredoka, Nunito, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('yUno', 80, 116)
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

export function TableScene({ game, onFailure }: Props) {
  const container = useRef<HTMLDivElement>(null)
  const failure = useRef(onFailure)
  failure.current = onFailure
  // Kept between cards, because the whole scene is rebuilt for every card played.
  const watch = useRef(slowFrameWatch(reportSlowDrawing))
  const sceneKey = JSON.stringify([
    game.topCard, game.activeColor, game.direction, game.current, game.phase,
    game.players.map((player) => [player.id, player.color]),
  ])

  useEffect(() => {
    const element = container.current
    if (!element) return
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    } catch {
      failure.current()
      return
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFShadowMap
    element.appendChild(renderer.domElement)
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(40, 1, .1, 100)
    camera.position.set(0, 8.6, 10.6)
    camera.lookAt(0, 0, 0)

    // Warm tungsten key light + soft fill + subtle cool rim
    scene.add(new THREE.AmbientLight(0xfff4e0, 0.95))
    const key = new THREE.DirectionalLight(0xffe8c2, 1.9)
    key.position.set(-4, 10, 5)
    key.castShadow = true
    key.shadow.mapSize.set(1024, 1024)
    key.shadow.radius = 4
    scene.add(key)
    const rim = new THREE.DirectionalLight(0x9be6de, 0.65)
    rim.position.set(6, 5, -6)
    scene.add(rim)

    // Wool-felt surface with procedural texture & bump
    const feltTexture = createFeltTexture()
    const table = new THREE.Mesh(
      new THREE.CylinderGeometry(4.35, 4.5, .36, 72),
      new THREE.MeshStandardMaterial({
        map: feltTexture,
        bumpMap: feltTexture,
        bumpScale: 0.02,
        roughness: 0.94,
        metalness: 0.02,
      }),
    )
    table.receiveShadow = true
    scene.add(table)

    // Walnut outer rim rail
    const woodRim = new THREE.Mesh(
      new THREE.TorusGeometry(4.42, 0.28, 18, 72),
      new THREE.MeshStandardMaterial({ color: 0x5a3a24, roughness: 0.72, metalness: 0.05 }),
    )
    woodRim.rotation.x = Math.PI / 2
    woodRim.position.y = 0.08
    woodRim.castShadow = true
    woodRim.receiveShadow = true
    scene.add(woodRim)

    // Subtle brass inlay ring + active color indicator ring
    const brassRing = new THREE.Mesh(
      new THREE.TorusGeometry(4.1, 0.035, 10, 72),
      new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.35, metalness: 0.72 }),
    )
    brassRing.rotation.x = Math.PI / 2
    brassRing.position.y = 0.195
    scene.add(brassRing)

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(3.25, .07, 12, 72),
      new THREE.MeshStandardMaterial({ color: colors[game.activeColor], roughness: 0.45 }),
    )
    ring.rotation.x = Math.PI / 2
    ring.position.y = .2
    scene.add(ring)

    const directionRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.85, .025, 8, 64, Math.PI * 1.68),
      new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.4, metalness: 0.5 }),
    )
    directionRing.rotation.x = Math.PI / 2
    directionRing.rotation.z = game.direction === 1 ? 0 : Math.PI
    directionRing.position.y = .205
    scene.add(directionRing)

    const arrow = new THREE.Mesh(
      new THREE.ConeGeometry(.15, .36, 3),
      new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.4, metalness: 0.5 }),
    )
    arrow.position.set(3.83, .24, 0)
    arrow.rotation.z = game.direction === 1 ? -Math.PI / 2 : Math.PI / 2
    scene.add(arrow)

    // Physical stacked draw deck (left of center)
    const backTexture = createCardBackTexture()
    const deck = new THREE.Group()
    const deckBody = new THREE.Mesh(
      new THREE.BoxGeometry(1.42, 0.32, 2.08),
      new THREE.MeshStandardMaterial({ color: 0xeae1d0, roughness: 0.85 }),
    )
    deckBody.castShadow = true
    deckBody.receiveShadow = true
    const deckTop = new THREE.Mesh(
      new THREE.PlaneGeometry(1.44, 2.1),
      new THREE.MeshStandardMaterial({ map: backTexture, roughness: 0.72 }),
    )
    deckTop.rotation.x = -Math.PI / 2
    deckTop.position.y = 0.165
    deck.add(deckBody, deckTop)
    deck.position.set(-1.35, 0.34, 0.08)
    deck.rotation.y = 0.14
    scene.add(deck)

    // Crooked lower discard card under top card
    const discardGhost = new THREE.Mesh(
      new THREE.BoxGeometry(1.44, 0.04, 2.1),
      new THREE.MeshStandardMaterial({ color: 0xd8cebc, roughness: 0.85 }),
    )
    discardGhost.position.set(1.05, 0.21, -0.05)
    discardGhost.rotation.y = -0.22
    discardGhost.castShadow = true
    discardGhost.receiveShadow = true
    scene.add(discardGhost)

    let canvas: HTMLCanvasElement
    try {
      canvas = drawCardFace(game.topCard)
    } catch (error) {
      console.error('Table card artwork is unavailable.', error)
      feltTexture.dispose()
      backTexture.dispose()
      renderer.dispose()
      renderer.domElement.remove()
      failure.current()
      return
    }
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    const card = new THREE.Group()
    const cardBody = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, .045, 2.18),
      new THREE.MeshStandardMaterial({ color: 0xf3ece0, roughness: 0.82 }),
    )
    cardBody.castShadow = true
    cardBody.receiveShadow = true
    const cardFace = new THREE.Mesh(
      new THREE.PlaneGeometry(1.52, 2.2),
      new THREE.MeshStandardMaterial({ map: texture, transparent: true, roughness: 0.76, side: THREE.DoubleSide }),
    )
    cardFace.rotation.x = -Math.PI / 2
    cardFace.position.y = .026
    card.add(cardBody, cardFace)
    card.position.set(1.08, .265, 0.04)
    card.rotation.y = 0.09
    scene.add(card)

    // Raised tactile player tokens around the rim
    game.players.forEach((player, index) => {
      const angle = index * Math.PI * 2 / game.players.length - Math.PI / 2
      const isCurrent = index === game.current && game.phase !== 'finished'
      const token = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.34, isCurrent ? 0.22 : 0.14, 28),
        new THREE.MeshStandardMaterial({ color: player.color, roughness: 0.52, metalness: 0.08 }),
      )
      token.position.set(Math.cos(angle) * 3.55, isCurrent ? 0.3 : 0.25, Math.sin(angle) * 3.55)
      token.castShadow = true
      token.receiveShadow = true
      scene.add(token)
      if (isCurrent) {
        const spotlight = new THREE.PointLight(0xffe082, 14, 4.5)
        spotlight.position.set(token.position.x, 2.2, token.position.z)
        scene.add(spotlight)
      }
    })

    let resizeFrame = 0
    const resize = () => {
      const width = Math.max(1, element.clientWidth)
      const height = Math.max(1, element.clientHeight)
      cancelAnimationFrame(resizeFrame)
      resizeFrame = requestAnimationFrame(() => {
        renderer.setSize(width, height, false)
        camera.aspect = width / height
        // Just wide enough for the whole table, so the cards are as large as the space allows.
        const halfWidth = Math.tan(THREE.MathUtils.degToRad(20))
        camera.fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(Math.atan(halfWidth / camera.aspect)) * 2, 27, 52)
        camera.updateProjectionMatrix()
        renderer.render(scene, camera)
      })
    }
    const observer = new ResizeObserver(resize)
    observer.observe(element)
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame = 0
    let t = 0
    const render = () => {
      if (!reduceMotion) {
        watch.current(performance.now())
        t += 0.008
        card.rotation.y = 0.09 + Math.sin(t) * 0.03
      }
      renderer.render(scene, camera)
      if (!reduceMotion) frame = requestAnimationFrame(render)
    }
    const lost = (event: Event) => { event.preventDefault(); failure.current() }
    renderer.domElement.addEventListener('webglcontextlost', lost)
    resize()
    render()
    return () => {
      cancelAnimationFrame(frame)
      cancelAnimationFrame(resizeFrame)
      observer.disconnect()
      renderer.domElement.removeEventListener('webglcontextlost', lost)
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose()
          const materials = Array.isArray(object.material) ? object.material : [object.material]
          materials.forEach((material) => material.dispose())
        }
      })
      feltTexture.dispose()
      backTexture.dispose()
      texture.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
    }
  }, [sceneKey])

  return <div ref={container} className="table-scene" aria-hidden="true" />
}
