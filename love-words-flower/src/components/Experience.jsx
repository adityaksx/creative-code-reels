import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import TypographyFlower from './TypographyFlower'
import CameraController from './CameraController'
import { createGrowthTimeline } from '../animations/growthTimeline'
import { STEM } from '../utils/petalCoordinates'

export default function Experience({ atlas, flower, playId, skipId, resetId, rotating, reducedMotion }) {
  const timeline = useRef()
  const bounds = useMemo(() => {
    const points = flower.attributes.iPos1
    const min = [Infinity, Infinity, Infinity]
    const max = [-Infinity, -Infinity, -Infinity]
    for (let i = 0; i < points.length; i++) {
      const axis = i % 3
      min[axis] = Math.min(min[axis], points[i])
      max[axis] = Math.max(max[axis], points[i])
    }
    if (!points.length) return { x: 0, y: 4, z: 0, width: 5, height: 8, depth: 4 }
    return {
      x: (max[0] + min[0]) / 2, y: (max[1] + min[1]) / 2, z: (max[2] + min[2]) / 2,
      width: max[0] - min[0], height: max[1] - min[1], depth: max[2] - min[2],
    }
  }, [flower])
  const uniforms = useMemo(() => ({
    uTime: { value: 0 }, uGrow: { value: 0 }, uAssemble: { value: 0 }, uBudScale: { value: 0.29 },
    uBloom: { value: 0 }, uLeaf: { value: 0 }, uLeafOpen: { value: 0 }, uSway: { value: 0 },
    uB0: { value: STEM.P0 }, uB1: { value: STEM.P1 }, uB2: { value: STEM.P2 }, uB3: { value: STEM.P3 },
    uHeadBase: { value: flower.headBase },
  }), [flower])

  useLayoutEffect(() => {
    const animation = createGrowthTimeline(uniforms)
    timeline.current = animation
    if (reducedMotion) animation.progress(1).pause()
    return () => animation.kill()
  }, [uniforms, playId, reducedMotion])

  useLayoutEffect(() => {
    if (skipId) timeline.current?.progress(1).pause()
  }, [skipId])

  useFrame((_, dt) => {
    if (!reducedMotion) uniforms.uTime.value += Math.min(dt, 0.05)
  })

  return (
    <>
      <TypographyFlower atlas={atlas} flower={flower} uniforms={uniforms} />
      <CameraController bounds={bounds} reset={resetId} rotating={rotating} />
    </>
  )
}
