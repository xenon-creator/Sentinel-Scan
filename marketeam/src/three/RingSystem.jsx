import { useRef, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'

const RINGS = [
  {
    radius: 2.5, tube: 0.02, speed: 0.2, dir: -1,
    avatars: [
      { angle: 270, size: 0.2, color: '#A068FF' },
    ],
  },
  {
    radius: 3.8, tube: 0.02, speed: 0.16, dir: 1,
    avatars: [
      { angle: 60, size: 0.18, color: '#FFD700' },
      { angle: 180, size: 0.26, color: '#FF6B9D' },
      { angle: 300, size: 0.2, color: '#6B9DFF' },
    ],
  },
  {
    radius: 5.0, tube: 0.025, speed: 0.12, dir: 1,
    avatars: [
      { angle: 130, size: 0.3, color: '#FF6B9D' },
    ],
  },
  {
    radius: 6.2, tube: 0.025, speed: 0.09, dir: -1,
    avatars: [
      { angle: 30, size: 0.2, color: '#A068FF' },
      { angle: 95, size: 0.3, color: '#FF9D6B' },
      { angle: 220, size: 0.3, color: '#FF6B9D' },
      { angle: 320, size: 0.2, color: '#A068FF' },
    ],
  },
]

function Ring({ radius, tube, speed, dir, avatars }) {
  const groupRef = useRef()

  useFrame((_, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * speed * dir
    }
  })

  return (
    <group ref={groupRef}>
      <mesh>
        <torusGeometry args={[radius, tube, 64, 64]} />
        <meshBasicMaterial color="#A068FF" transparent opacity={0.25} toneMapped={false} />
      </mesh>
      {avatars.map((a, i) => {
        const rad = (a.angle * Math.PI) / 180
        const x = radius * Math.sin(rad)
        const z = radius * Math.cos(rad)
        return (
          <mesh key={i} position={[x, 0, z]}>
            <sphereGeometry args={[a.size * 0.5, 20, 20]} />
            <meshBasicMaterial color={a.color} transparent opacity={0.9} toneMapped={false} />
          </mesh>
        )
      })}
    </group>
  )
}

export default function RingSystem() {
  return RINGS.map((r, i) => (
    <Ring key={i} {...r} />
  ))
}
