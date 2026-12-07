import { useFrame, useThree } from '@react-three/fiber'
import type { ThreeEvent } from '@react-three/fiber'
import { useMemo, useRef, useState } from 'react'
import { Quaternion, Vector3 } from 'three'
import type { CollisionBox, MoveAxis } from '../types/types'
import type { ResizeFace } from '../lib/viewportInteraction'

export interface ResizeHandleStart {
  (event: ThreeEvent<PointerEvent>, box: CollisionBox, face: ResizeFace, origin: Vector3, direction: Vector3): void
}

export function ShapeResizeHandles({ box, center, dimensions, onStart, onHover }: {
  box: CollisionBox; center: [number, number, number]; dimensions: [number, number, number];
  onStart: ResizeHandleStart; onHover: (face: ResizeFace | null) => void;
}) {
  const { camera, size } = useThree()
  const faceGroups = useRef<Array<import('three').Group | null>>([])
  const [hovered, setHovered] = useState<ResizeFace | null>(null)
  const scale = useRef(1)
  useFrame(() => {
    const fov = 'fov' in camera ? camera.fov : 45
    faceGroups.current.forEach((faceGroup) => {
      const inner = faceGroup?.children[0]
      if (!faceGroup || !inner) return
      const distance = camera.position.distanceTo(faceGroup.getWorldPosition(new Vector3()))
      scale.current = distance * 2 * Math.tan((fov * Math.PI / 180) / 2) / Math.max(1, size.height) * 24
      inner.scale.setScalar(scale.current)
    })
  })
  const faces = useMemo(() => ([
    { axis: 'X' as MoveAxis, side: 'min' as const, pos: [-dimensions[0] / 2, 0, 0] as [number, number, number], dir: [-1, 0, 0] as [number, number, number] },
    { axis: 'X' as MoveAxis, side: 'max' as const, pos: [dimensions[0] / 2, 0, 0] as [number, number, number], dir: [1, 0, 0] as [number, number, number] },
    { axis: 'Y' as MoveAxis, side: 'min' as const, pos: [0, -dimensions[1] / 2, 0] as [number, number, number], dir: [0, -1, 0] as [number, number, number] },
    { axis: 'Y' as MoveAxis, side: 'max' as const, pos: [0, dimensions[1] / 2, 0] as [number, number, number], dir: [0, 1, 0] as [number, number, number] },
    { axis: 'Z' as MoveAxis, side: 'min' as const, pos: [0, 0, -dimensions[2] / 2] as [number, number, number], dir: [0, 0, -1] as [number, number, number] },
    { axis: 'Z' as MoveAxis, side: 'max' as const, pos: [0, 0, dimensions[2] / 2] as [number, number, number], dir: [0, 0, 1] as [number, number, number] },
  ]), [dimensions])
  const hoveredKey = hovered ? `${hovered.side}${hovered.axis}` : ''
  return <group position={center}>
    {faces.map((face) => {
      const key = `${face.side}${face.axis}`
      const active = hoveredKey === key
      return <group key={key} ref={(node) => { faceGroups.current[faces.indexOf(face)] = node }} position={face.pos}>
        <group>
        <mesh position={face.dir.map((n) => n * 0.01) as [number, number, number]}
          onPointerOver={(event) => { event.stopPropagation(); setHovered(face); onHover(face); document.body.style.cursor = face.axis === 'X' ? 'ew-resize' : face.axis === 'Y' ? 'ns-resize' : 'nesw-resize' }}
          onPointerOut={(event) => { event.stopPropagation(); setHovered(null); onHover(null); document.body.style.cursor = '' }}
          onPointerDown={(event) => { event.stopPropagation(); const origin = new Vector3(); const faceGroup = faceGroups.current[faces.indexOf(face)]; faceGroup?.getWorldPosition(origin); const direction = new Vector3(...face.dir).applyQuaternion(faceGroup?.getWorldQuaternion(new Quaternion()) ?? new Quaternion()).normalize(); onStart(event, box, face, origin, direction) }}>
          <boxGeometry args={[1, 1, 1]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
        <mesh position={face.dir.map((n) => n * 0.012) as [number, number, number]} scale={0.5}>
          <boxGeometry args={[1, 1, 1]} />
          <meshBasicMaterial color="#27272a" />
        </mesh>
        <mesh position={face.dir.map((n) => n * 0.013) as [number, number, number]} scale={0.42}>
          <boxGeometry args={[1, 1, 1]} />
          <meshBasicMaterial color={active ? '#f59e0b' : '#ffffff'} />
        </mesh>
        </group>
      </group>
    })}
  </group>
}
