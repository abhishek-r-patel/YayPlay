import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import type { PublicGame } from '../../../games/color-clash/types'

const colors = { red: 0xb71c1c, blue: 0x0d47a1, green: 0x1b5e20, yellow: 0xffe082 }

type Props = { game: PublicGame; onFailure: () => void }

export function TableScene({ game, onFailure }: Props) {
  const container = useRef<HTMLDivElement>(null)
  const failure = useRef(onFailure)
  failure.current = onFailure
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
    element.appendChild(renderer.domElement)
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(42, 1, .1, 100)
    camera.position.set(0, 9.5, 11)
    camera.lookAt(0, 0, 0)
    scene.add(new THREE.AmbientLight(0xffffff, 1.4))
    const light = new THREE.DirectionalLight(0xffffff, 2)
    light.position.set(2, 8, 4)
    scene.add(light)

    const table = new THREE.Mesh(
      new THREE.CylinderGeometry(4.5, 4.7, .35, 64),
      new THREE.MeshStandardMaterial({ color: 0x263957, roughness: .8 }),
    )
    scene.add(table)
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(3.35, .08, 12, 72),
      new THREE.MeshBasicMaterial({ color: colors[game.activeColor] }),
    )
    ring.rotation.x = Math.PI / 2
    ring.position.y = .2
    scene.add(ring)
    const directionRing = new THREE.Mesh(
      new THREE.TorusGeometry(4.13, .025, 8, 64, Math.PI * 1.72),
      new THREE.MeshBasicMaterial({ color: 0xd1d8e8 }),
    )
    directionRing.rotation.x = Math.PI / 2
    directionRing.rotation.z = game.direction === 1 ? 0 : Math.PI
    directionRing.position.y = .2
    scene.add(directionRing)
    const arrow = new THREE.Mesh(
      new THREE.ConeGeometry(.15, .35, 3),
      new THREE.MeshBasicMaterial({ color: 0xd1d8e8 }),
    )
    arrow.position.set(4.1, .24, 0)
    arrow.rotation.z = game.direction === 1 ? -Math.PI / 2 : Math.PI / 2
    scene.add(arrow)

    const canvas = document.createElement('canvas')
    canvas.width = 256
    canvas.height = 384
    const context = canvas.getContext('2d')
    if (!context) {
      renderer.dispose()
      renderer.domElement.remove()
      failure.current()
      return
    }
    const top = game.topCard
    const fill = top.color === null ? '#343c55' : `#${colors[top.color].toString(16).padStart(6, '0')}`
    context.fillStyle = fill
    context.fillRect(0, 0, 256, 384)
    context.strokeStyle = '#ffffff'
    context.lineWidth = 12
    context.strokeRect(12, 12, 232, 360)
    context.fillStyle = top.color === 'yellow' ? '#101321' : '#ffffff'
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.font = 'bold 52px sans-serif'
    const label = top.kind === 'number' ? String(top.value) :
      ({ skip: 'SKIP', reverse: 'REVERSE', draw2: '+2', wild: 'WILD', wild4: '+4' }[top.kind])
    context.fillText(label, 128, 180, 210)
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    const card = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 2.3), new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide }))
    card.rotation.x = -Math.PI / 2
    card.position.y = .23
    scene.add(card)

    game.players.forEach((player, index) => {
      const angle = index * Math.PI * 2 / game.players.length - Math.PI / 2
      const avatar = new THREE.Mesh(
        new THREE.SphereGeometry(.31, 16, 12),
        new THREE.MeshStandardMaterial({ color: player.color }),
      )
      avatar.position.set(Math.cos(angle) * 3.75, .55, Math.sin(angle) * 3.75)
      scene.add(avatar)
      if (index === game.current && game.phase !== 'finished') {
        const spotlight = new THREE.PointLight(0xffe082, 20, 4)
        spotlight.position.set(avatar.position.x, 2, avatar.position.z)
        scene.add(spotlight)
      }
    })

    const resize = () => {
      const width = Math.max(1, element.clientWidth)
      const height = Math.max(1, element.clientHeight)
      renderer.setSize(width, height, false)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      renderer.render(scene, camera)
    }
    const observer = new ResizeObserver(resize)
    observer.observe(element)
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame = 0
    const render = () => {
      if (!reduceMotion) card.rotation.z += .004
      renderer.render(scene, camera)
      if (!reduceMotion) frame = requestAnimationFrame(render)
    }
    const lost = (event: Event) => { event.preventDefault(); failure.current() }
    renderer.domElement.addEventListener('webglcontextlost', lost)
    resize()
    render()
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      renderer.domElement.removeEventListener('webglcontextlost', lost)
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose()
          const materials = Array.isArray(object.material) ? object.material : [object.material]
          materials.forEach((material) => material.dispose())
        }
      })
      texture.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
    }
  }, [sceneKey])

  return <div ref={container} className="table-scene" aria-hidden="true" />
}
