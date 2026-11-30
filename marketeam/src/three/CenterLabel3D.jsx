import { useRef, useState, useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'

export default function CenterLabel3D() {
  const groupRef = useRef()
  const [count, setCount] = useState(0)

  useEffect(() => {
    const timer = setTimeout(() => {
      const startTime = performance.now()
      const duration = 2000
      const easeOut = (t) => 1 - Math.pow(1 - t, 3)
      const animate = (now) => {
        const elapsed = now - startTime
        const progress = Math.min(elapsed / duration, 1)
        setCount(Math.round(easeOut(progress) * 20))
        if (progress < 1) requestAnimationFrame(animate)
      }
      requestAnimationFrame(animate)
    }, 1200)
    return () => clearTimeout(timer)
  }, [])

  useFrame(({ camera }) => {
    if (groupRef.current) {
      groupRef.current.lookAt(camera.position)
    }
  })

  return (
    <group ref={groupRef} position={[0, 0, 0]}>
      <Text
        fontSize={0.75}
        fontWeight={600}
        color="#ffffff"
        position={[0, 0.15, 0]}
        anchorX="center"
        anchorY="middle"
      >
        {count}k+
      </Text>
      <Text
        fontSize={0.22}
        fontWeight={600}
        color="rgba(255,255,255,0.7)"
        position={[0, -0.4, 0]}
        anchorX="center"
        anchorY="middle"
      >
        Specialists
      </Text>
    </group>
  )
}
