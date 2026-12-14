import { describe, expect, it } from 'vitest'
import { createShape } from './persistence'
import {
  appendShapes,
  canAddShapes,
  copyShapeToSet,
  moveShapeToSet,
  otherSet,
  removeShapesInSet,
  shapesInSet,
} from './shapeSets'
import type { CollisionShape, ShapeSet } from '../types/types'

function makeShapes(count: number, set: ShapeSet, prefix: string = set): readonly CollisionShape[] {
  return Object.freeze(
    Array.from({ length: count }, (_, index) =>
      Object.freeze(
        createShape({
          id: `${prefix}-${index + 1}`,
          name: `${prefix}_${index + 1}`,
          set,
          minX: index % 10,
          maxX: (index % 10) + 2,
        }),
      ),
    ),
  )
}

describe('shapeSets', () => {
  it('filters shapes by set and switches sets without mutating input', () => {
    const collisionA = createShape({ id: 'c1', name: 'col_1', set: 'collision' })
    const selectionA = createShape({ id: 's1', name: 'sel_1', set: 'selection' })
    const collisionB = createShape({ id: 'c2', name: 'col_2', set: 'collision' })
    const all = Object.freeze([Object.freeze(collisionA), Object.freeze(selectionA), Object.freeze(collisionB)])

    expect(shapesInSet(all, 'collision').map((shape) => shape.id)).toEqual(['c1', 'c2'])
    expect(shapesInSet(all, 'selection').map((shape) => shape.id)).toEqual(['s1'])
    expect(otherSet('collision')).toBe('selection')
    expect(otherSet('selection')).toBe('collision')
  })

  it('checks the 50-shape project-wide limit for combined sets', () => {
    const thirtyCollision = makeShapes(30, 'collision')
    const twentySelection = makeShapes(20, 'selection')
    const fiftyCombined = Object.freeze([...thirtyCollision, ...twentySelection])

    expect(canAddShapes(thirtyCollision, 20)).toBe(true)
    expect(canAddShapes(thirtyCollision, 21)).toBe(false)
    expect(canAddShapes(fiftyCombined, 1)).toBe(false)
    expect(canAddShapes(fiftyCombined, 0)).toBe(true)
  })

  it('copyShapeToSet creates a new id in the other set, leaves source intact, and refuses at 50 combined', () => {
    const source = Object.freeze(
      createShape({
        id: 'orig-1',
        name: 'pillar',
        set: 'collision',
        visible: false,
        markerColor: 'Orange',
        markerColorSource: 'selected',
        minX: 2,
        minY: 0,
        minZ: 2,
        maxX: 14,
        maxY: 16,
        maxZ: 14,
        pivotX: 8,
        pivotY: 8,
        pivotZ: 8,
        rotationX: 22.5,
        rotationY: -45,
        rotationZ: 0,
      }),
    )
    const input = Object.freeze([source])

    const copiedResult = copyShapeToSet(input, 'orig-1', 'selection')
    expect(copiedResult).not.toBeNull()
    expect(copiedResult).toHaveLength(2)
    expect(copiedResult![0]).toEqual(source)
    expect(copiedResult![1]!.id).not.toBe(source.id)
    expect(copiedResult![1]).toEqual({
      ...source,
      id: copiedResult![1]!.id,
      set: 'selection',
    })
    expect(input).toHaveLength(1)

    expect(copyShapeToSet(input, 'missing-id', 'selection')).toBeNull()

    const fiftyCombined = Object.freeze([
      ...makeShapes(30, 'collision'),
      ...makeShapes(20, 'selection'),
    ])
    expect(copyShapeToSet(fiftyCombined, 'collision-1', 'selection')).toBeNull()
  })

  it('moveShapeToSet keeps the shape id, updates only set, and still works at 50 combined', () => {
    const fiftyCombined = Object.freeze([
      ...makeShapes(30, 'collision'),
      ...makeShapes(20, 'selection'),
    ])

    const moved = moveShapeToSet(fiftyCombined, 'collision-1', 'selection')
    expect(moved).toHaveLength(50)
    expect(shapesInSet(moved, 'collision')).toHaveLength(29)
    expect(shapesInSet(moved, 'selection')).toHaveLength(21)

    const movedShape = moved.find((shape) => shape.id === 'collision-1')
    expect(movedShape).toBeDefined()
    expect(movedShape?.id).toBe('collision-1')
    expect(movedShape?.set).toBe('selection')
    expect(fiftyCombined[0]?.set).toBe('collision')
  })

  it('removeShapesInSet clears only the targeted set without mutating input', () => {
    const thirtyCollision = makeShapes(3, 'collision')
    const twoSelection = makeShapes(2, 'selection')
    const all = Object.freeze([...thirtyCollision, ...twoSelection])

    const afterClearCollision = removeShapesInSet(all, 'collision')
    expect(afterClearCollision.map((shape) => shape.id)).toEqual(['selection-1', 'selection-2'])

    const afterClearSelection = removeShapesInSet(all, 'selection')
    expect(afterClearSelection.map((shape) => shape.id)).toEqual(['collision-1', 'collision-2', 'collision-3'])

    expect(all).toHaveLength(5)
  })

  it('appendShapes appends up to 50 combined and returns null when exceeding 50', () => {
    const thirtyCollision = makeShapes(30, 'collision')
    const twentySelection = makeShapes(20, 'selection')
    const twentyOneSelection = makeShapes(21, 'selection')

    const appended = appendShapes(thirtyCollision, twentySelection)
    expect(appended).not.toBeNull()
    expect(appended).toHaveLength(50)
    expect(thirtyCollision).toHaveLength(30)

    expect(appendShapes(thirtyCollision, twentyOneSelection)).toBeNull()
    expect(appendShapes(Object.freeze([...thirtyCollision, ...twentySelection]), makeShapes(1, 'collision', 'extra'))).toBeNull()
  })
})
