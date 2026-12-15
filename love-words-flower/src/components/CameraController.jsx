import { useLayoutEffect, useMemo, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { MathUtils, Vector3 } from 'three'

export default function CameraController({ bounds, reset, rotating }) {
  const { camera, size } = useThree()
  const controls = useRef()
  const { x, y, z, width, height, depth } = bounds
  const target = useMemo(() => new Vector3(x, y, z), [x, y, z])
  const aspect = size.width / Math.max(1, size.height)
  const fit = Math.max(height, width / Math.max(0.2, aspect)) / (2 * Math.tan(MathUtils.degToRad(camera.fov / 2)))
  const distance = Math.max(8, fit * 1.19 + depth * 0.35)

  useLayoutEffect(() => {
    const orbit = controls.current
    orbit.target.copy(target)
    camera.position.set(target.x + distance * 0.24, target.y + distance * 0.13, target.z + distance * 0.96)
    orbit.update()
  }, [camera, distance, reset, target])

  return (
    <OrbitControls
      ref={controls}
      enablePan={false}
      enableDamping
      dampingFactor={0.09}
      rotateSpeed={0.65}
      zoomSpeed={0.86}
      autoRotate={rotating}
      autoRotateSpeed={0.65}
      minDistance={2.6}
      maxDistance={Math.max(34, distance * 1.6)}
      minPolarAngle={0.22}
      maxPolarAngle={Math.PI * 0.83}
    />
  )
}
