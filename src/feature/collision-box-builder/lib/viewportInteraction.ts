import type { CollisionShape, MoveAxis } from '../types/types'
import { Matrix4, Vector3, Euler, MathUtils } from 'three'

export type DragAxisLock = MoveAxis | 'Free'
export type BoundsPatch = Partial<Pick<CollisionShape, 'minX' | 'minY' | 'minZ' | 'maxX' | 'maxY' | 'maxZ'>>
export const MIN_THICKNESS = 0.1

export type ResizeFace = { axis: MoveAxis; side: 'min' | 'max' }

export function clampResizeFace(shape: CollisionShape, face: ResizeFace, requested: number): { value: number; clamped: boolean } {
  const minKey = `min${face.axis}` as const
  const maxKey = `max${face.axis}` as const
  const opposite = face.side === 'min' ? shape[maxKey] : shape[minKey]
  const lower = face.side === 'min' ? Math.max(-16, opposite - 32) : Math.max(-16, opposite + MIN_THICKNESS)
  const upper = face.side === 'min' ? Math.min(32, opposite - MIN_THICKNESS) : Math.min(32, opposite + 32)
  const value = Number(Math.max(lower, Math.min(upper, requested)).toFixed(2))
  return { value, clamped: value !== Number(requested.toFixed(2)) }
}

export function closestAxisParameter(rayOrigin: Vector3, rayDirection: Vector3, axisOrigin: Vector3, axisDirection: Vector3): number | null {
  const dir = axisDirection.clone().normalize()
  const dot = rayDirection.dot(dir)
  if (Math.abs(dot) > 0.98) return null
  const offset = rayOrigin.clone().sub(axisOrigin)
  return (dir.dot(offset) - dot * rayDirection.dot(offset)) / (1 - dot * dot)
}

export function clampShapeDelta(shape: CollisionShape, axis: MoveAxis, delta: number): number {
  const min = shape[`min${axis}`]
  const max = shape[`max${axis}`]
  return Number(Math.max(-16 - min, Math.min(32 - max, delta)).toFixed(2))
}

export function worldDeltaToShapeDelta(delta: [number, number, number], shape: CollisionShape, direction: 'NORTH' | 'SOUTH' | 'EAST' | 'WEST'): [number, number, number] {
  const inverse = new Matrix4().makeRotationFromEuler(new Euler(MathUtils.degToRad(shape.rotationX), MathUtils.degToRad(shape.rotationY), MathUtils.degToRad(shape.rotationZ), 'XYZ')).invert()
  const v = new Vector3(...delta).applyMatrix4(inverse)
  const [lx, ly, z2] = [v.x, v.y, v.z]
  if (direction === 'SOUTH') return [-lx, ly, -z2]
  if (direction === 'WEST') return [-z2, ly, lx]
  if (direction === 'EAST') return [z2, ly, -lx]
  return [lx, ly, z2]
}

export function snappedMovePatch(shape: CollisionShape, delta: [number, number, number], step: number): BoundsPatch {
  const keys = [['minX','maxX'], ['minY','maxY'], ['minZ','maxZ']] as const
  const patch: BoundsPatch = {}
  keys.forEach(([minKey, maxKey], index) => {
    const value = Number((Math.round(delta[index] / step) * step).toFixed(2))
    const bounded = Math.max(-16 - shape[minKey], Math.min(32 - shape[maxKey], value))
    patch[minKey] = Number((shape[minKey] + bounded).toFixed(2))
    patch[maxKey] = Number((shape[maxKey] + bounded).toFixed(2))
  })
  return patch
}
