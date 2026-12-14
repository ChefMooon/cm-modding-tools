import { MAX_SHAPES_PER_PROJECT, type CollisionShape, type ShapeSet } from '../types/types'

export const SHAPE_LIMIT_MESSAGE = 'This project has reached 50 shapes (collision and selection combined). Remove a shape first.'

/** Returns a new array containing only shapes belonging to the given set. */
export function shapesInSet(shapes: readonly CollisionShape[], set: ShapeSet): CollisionShape[] {
  return shapes.filter((shape) => shape.set === set)
}

/** Returns the opposite shape set. */
export function otherSet(set: ShapeSet): ShapeSet {
  return set === 'collision' ? 'selection' : 'collision'
}

/** Returns whether adding `count` shapes stays within the project-wide 50-shape limit. */
export function canAddShapes(shapes: readonly CollisionShape[], count = 1): boolean {
  if (count <= 0) {
    return true
  }

  return shapes.length + count <= MAX_SHAPES_PER_PROJECT
}

/** Copies the shape with `id` into `targetSet` with a new id, or returns null at the limit or if missing. */
export function copyShapeToSet(
  shapes: readonly CollisionShape[],
  id: string,
  targetSet: ShapeSet,
): CollisionShape[] | null {
  if (!canAddShapes(shapes, 1)) {
    return null
  }

  const source = shapes.find((shape) => shape.id === id)
  if (!source) {
    return null
  }

  const copied: CollisionShape = {
    ...source,
    id: crypto.randomUUID(),
    set: targetSet,
  }

  return [...shapes, copied]
}

/** Moves the shape with `id` to `targetSet`, keeping its id and all other fields intact. */
export function moveShapeToSet(
  shapes: readonly CollisionShape[],
  id: string,
  targetSet: ShapeSet,
): CollisionShape[] {
  return shapes.map((shape) => (shape.id === id ? { ...shape, set: targetSet } : shape))
}

/** Returns a new array with all shapes in `set` removed. */
export function removeShapesInSet(shapes: readonly CollisionShape[], set: ShapeSet): CollisionShape[] {
  return shapes.filter((shape) => shape.set !== set)
}

/** Appends `incoming` shapes to `shapes`, or returns null if the combined total would exceed 50. */
export function appendShapes(
  shapes: readonly CollisionShape[],
  incoming: readonly CollisionShape[],
): CollisionShape[] | null {
  if (!canAddShapes(shapes, incoming.length)) {
    return null
  }

  return [...shapes, ...incoming.map((shape) => ({ ...shape }))]
}
