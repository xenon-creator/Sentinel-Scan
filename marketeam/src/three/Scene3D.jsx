import { useRef, useEffect } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { AdaptiveDpr } from '@react-three/drei'
import { EffectComposer, Bloom } from '@react-three/postprocessing'
import RingSystem from './RingSystem'
import ParticleField from './ParticleField'
import CenterLabel3D from './CenterLabel3D'

function SceneContent() {
  const groupRef = useRef()
  const mouseTarget = useRef({ x: 0, y: 0 })

  useEffect(() => {
    const handler = (e) => {
      mouseTarget.current = {
        x: (e.clientX / window.innerWidth) * 2 - 1,
        y: -(e.clientY / window.innerHeight) * 2 + 1,
      }
    }
    window.addEventListener('mousemove', handler)
    return () => window.removeEventListener('mousemove', handler)
  }, [])

  useFrame((_, delta) => {
    if (groupRef.current) {
      const t = mouseTarget.current
      groupRef.current.rotation.x += (t.y * 0.08 - groupRef.current.rotation.x) * delta * 2
      groupRef.current.rotation.y += (t.x * 0.08 - groupRef.current.rotation.y) * delta * 2
    }
  })

  return (
    <group ref={groupRef}>
      <RingSystem />
      <ParticleField />
      <CenterLabel3D />
    </group>
  )
}

export default function Scene3D() {
  return (
    <Canvas
      camera={{ position: [0, 0.5, 8], fov: 55 }}
      dpr={[1, 1.5]}
      gl={{ antialias: true, alpha: true }}
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100vh',
        zIndex: 0,
      }}
    >
      <AdaptiveDpr pixelated />
      <ambientLight intensity={0.6} />
      <directionalLight position={[5, 5, 5]} intensity={0.5} />
      <pointLight position={[-3, 2, 3]} intensity={1.5} color="#A068FF" />
      <pointLight position={[3, -2, -3]} intensity={0.8} color="#6B3FA0" />

      <SceneContent />

      <EffectComposer>
        <Bloom
          luminanceThreshold={0.05}
          luminanceSmoothing={0.85}
          intensity={0.6}
          mipmapBlur
        />
      </EffectComposer>
    </Canvas>
  )
}
