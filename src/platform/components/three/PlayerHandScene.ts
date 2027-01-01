import * as THREE from 'three'
import { drawCardFace } from '../../../games/yuno/cardArt'
import type { Card } from '../../../games/yuno/types'

export function mountPlayerHandScene(
  stage: HTMLElement,
  scroll: HTMLElement,
  cards: Card[],
  onFailure: () => void,
): () => void {
  const textures = new Map<string, THREE.CanvasTexture>()
  try {
    for (const card of cards) {
      const key = `${card.color}:${card.kind}:${card.value ?? ''}`
      if (!textures.has(key)) {
        const texture = new THREE.CanvasTexture(drawCardFace(card))
        texture.colorSpace = THREE.SRGBColorSpace
        textures.set(key, texture)
      }
    }
  } catch (error) {
    textures.forEach((texture) => texture.dispose())
    throw error
  }

  let renderer: THREE.WebGLRenderer
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
  } catch (error) {
    textures.forEach((texture) => texture.dispose())
    throw error
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  stage.appendChild(renderer.domElement)
  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 2000)
  camera.position.z = 1000
  scene.add(new THREE.AmbientLight(0xffffff, 1.8))
  const light = new THREE.DirectionalLight(0xffe6f4, 1.5)
  light.position.set(-100, 150, 500)
  scene.add(light)

  const shape = new THREE.Shape()
  const width = 112, height = 160, radius = 10
  shape.moveTo(-width / 2 + radius, -height / 2)
  shape.lineTo(width / 2 - radius, -height / 2)
  shape.quadraticCurveTo(width / 2, -height / 2, width / 2, -height / 2 + radius)
  shape.lineTo(width / 2, height / 2 - radius)
  shape.quadraticCurveTo(width / 2, height / 2, width / 2 - radius, height / 2)
  shape.lineTo(-width / 2 + radius, height / 2)
  shape.quadraticCurveTo(-width / 2, height / 2, -width / 2, height / 2 - radius)
  shape.lineTo(-width / 2, -height / 2 + radius)
  shape.quadraticCurveTo(-width / 2, -height / 2, -width / 2 + radius, -height / 2)
  const bodyGeometry = new THREE.ExtrudeGeometry(shape, {
    depth: 3, bevelEnabled: true, bevelSize: 1, bevelThickness: 1, bevelSegments: 2,
  })
  const faceGeometry = new THREE.PlaneGeometry(width, height)
  const bodyMaterial = new THREE.MeshStandardMaterial({ color: 0xf3e7f2, roughness: .7 })
  const faceMaterials = new Map<string, THREE.MeshStandardMaterial>()
  textures.forEach((texture, key) => {
    faceMaterials.set(key, new THREE.MeshStandardMaterial({ map: texture, transparent: true, roughness: .65 }))
  })
  const meshes = cards.map((card) => {
    const group = new THREE.Group()
    const body = new THREE.Mesh(bodyGeometry, bodyMaterial)
    const face = new THREE.Mesh(faceGeometry, faceMaterials.get(`${card.color}:${card.kind}:${card.value ?? ''}`)!)
    face.position.z = 4.1
    group.add(body, face)
    scene.add(group)
    return group
  })

  let lastWidth = 0
  let lastHeight = 0
  const render = () => {
    const bounds = stage.getBoundingClientRect()
    const stageWidth = Math.max(1, bounds.width)
    const stageHeight = Math.max(1, bounds.height)
    if (stageWidth !== lastWidth || stageHeight !== lastHeight) {
      renderer.setSize(stageWidth, stageHeight, false)
      camera.left = -stageWidth / 2
      camera.right = stageWidth / 2
      camera.top = stageHeight / 2
      camera.bottom = -stageHeight / 2
      camera.updateProjectionMatrix()
      lastWidth = stageWidth
      lastHeight = stageHeight
    }
    const buttons = scroll.querySelectorAll<HTMLButtonElement>('.hand-card')
    meshes.forEach((mesh, index) => {
      const button = buttons[index]
      if (!button) { mesh.visible = false; return }
      const rect = button.getBoundingClientRect()
      const x = rect.left - bounds.left + rect.width / 2
      mesh.visible = x + rect.width / 2 >= 0 && x - rect.width / 2 <= stageWidth
      const angle = Math.max(-1, Math.min(1, (x - stageWidth / 2) / (stageWidth / 2)))
      mesh.position.set(x - stageWidth / 2, stageHeight / 2 - (rect.top - bounds.top + rect.height / 2), 0)
      mesh.scale.setScalar(rect.width / width)
      // A slight turn shows the card's edge without letting neighbours overlap.
      mesh.rotation.set(-.1, angle * -.12, 0)
    })
    renderer.render(scene, camera)
  }
  const lost = (event: Event) => { event.preventDefault(); onFailure() }
  const renderSafely = () => {
    try { render() } catch (error) {
      console.error('Player 3D card rendering failed.', error)
      onFailure()
    }
  }
  let observer: ResizeObserver | undefined
  const dispose = () => {
    observer?.disconnect()
    scroll.removeEventListener('scroll', renderSafely)
    renderer.domElement.removeEventListener('webglcontextlost', lost)
    bodyGeometry.dispose()
    faceGeometry.dispose()
    bodyMaterial.dispose()
    faceMaterials.forEach((material) => material.dispose())
    textures.forEach((texture) => texture.dispose())
    renderer.dispose()
    renderer.forceContextLoss()
    renderer.domElement.remove()
  }
  try {
    renderer.domElement.addEventListener('webglcontextlost', lost)
    scroll.addEventListener('scroll', renderSafely, { passive: true })
    observer = new ResizeObserver(renderSafely)
    observer.observe(stage)
    // The cards change size when the phone is turned, which the stage alone does not show.
    const firstCard = scroll.querySelector('.hand-card')
    if (firstCard) observer.observe(firstCard)
    render()
  } catch (error) {
    dispose()
    throw error
  }
  return dispose
}
