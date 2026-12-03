import { Quaternion, Vector3 } from 'three'
import type { MoveAxis } from '../types/types'

export type PreviewDirection = 'NORTH' | 'SOUTH' | 'EAST' | 'WEST'

/** Maps a preview-space keyboard delta back to the stored shape axes. */
export function mapPreviewAxisDelta(axis: MoveAxis, sign: -1 | 1, direction: PreviewDirection): { axis: MoveAxis; sign: -1 | 1 } {
  switch (direction) {
    case 'SOUTH': return { axis, sign: axis === 'Y' ? sign : -sign as -1 | 1 }
    case 'WEST': return axis === 'X' ? { axis: 'Z', sign } : axis === 'Z' ? { axis: 'X', sign: -sign as -1 | 1 } : { axis, sign }
    case 'EAST': return axis === 'X' ? { axis: 'Z', sign: -sign as -1 | 1 } : axis === 'Z' ? { axis: 'X', sign } : { axis, sign }
    case 'NORTH': return { axis, sign }
  }
}

export type ArrowMoveKey = 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown' | 'PageUp' | 'PageDown'

/** Maps a screen-relative movement key onto one world axis. */
export function getArrowAxisDelta(key: ArrowMoveKey, cameraQuaternion: Quaternion): { axis: MoveAxis; sign: -1 | 1 } {
  const right = new Vector3(1, 0, 0).applyQuaternion(cameraQuaternion)
  const up = new Vector3(0, 1, 0).applyQuaternion(cameraQuaternion)
  const forward = new Vector3(0, 0, -1).applyQuaternion(cameraQuaternion)
  const axisFor = (vector: Vector3, excluded?: 'X' | 'Z'): 'X' | 'Z' => {
    const components: Array<['X' | 'Z', number]> = [['X', Math.abs(vector.x)], ['Z', Math.abs(vector.z)]]
    return components.filter(([axis]) => axis !== excluded).sort((a, b) => b[1] - a[1])[0][0]
  }
  const componentFor = (vector: Vector3, axis: 'X' | 'Y' | 'Z') => axis === 'X' ? vector.x : axis === 'Y' ? vector.y : vector.z

  if (key === 'PageUp') return { axis: 'Y', sign: 1 }
  if (key === 'PageDown') return { axis: 'Y', sign: -1 }

  if (key === 'ArrowLeft' || key === 'ArrowRight') {
    const vector = right.clone().multiplyScalar(key === 'ArrowLeft' ? -1 : 1)
    const axis = axisFor(right)
    return { axis, sign: componentFor(vector, axis) < 0 ? -1 : 1 }
  }
  {
    const rightAxis = axisFor(right)
    const axis = axisFor(right, rightAxis)
    const projectedForward = new Vector3(forward.x, 0, forward.z)
    const direction = projectedForward.length() < 0.2
      ? new Vector3(up.x, 0, up.z)
      : projectedForward
    const vector = direction.multiplyScalar(key === 'ArrowUp' ? 1 : -1)
    return { axis, sign: componentFor(vector, axis) < 0 ? -1 : 1 }
  }
}
