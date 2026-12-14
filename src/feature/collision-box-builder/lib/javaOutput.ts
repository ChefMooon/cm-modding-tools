import { shapesInSet } from './shapeSets'
import type { CollisionBox, CollisionShape } from '../types/types'

export type OutputFlavor = 'standard' | 'absolute'

export interface JavaSnippetRow {
  content: string
  copyValue?: string
}

export interface JavaOutputOptions {
  variableName: string
  includeElementComments: boolean
  outputFlavor: OutputFlavor
}

export interface JavaConstantBlock {
  key: 'single' | 'collision' | 'selection'
  name: string
  code: string
  rows: JavaSnippetRow[]
}

export interface JavaOutputResult {
  constants: JavaConstantBlock[]
  allCode: string
  note: string | null
}

function formatAbsoluteDoubleValue(value: number) {
  const normalized = Number((value / 16).toFixed(4))
  const stringValue = Number.isInteger(normalized) ? normalized.toFixed(1) : normalized.toFixed(4)
  return `${stringValue}D`
}

export function getIndividualShapeCopyValue(shape: CollisionBox, outputFlavor: OutputFlavor) {
  const values = outputFlavor === 'absolute'
    ? [shape.minX, shape.minY, shape.minZ, shape.maxX, shape.maxY, shape.maxZ].map(formatAbsoluteDoubleValue)
    : [shape.minX, shape.minY, shape.minZ, shape.maxX, shape.maxY, shape.maxZ]

  return `(${values.join(', ')})`
}

function buildShapeSnippets(
  shapes: readonly CollisionShape[],
  includeElementComments: boolean,
  outputFlavor: OutputFlavor,
) {
  return shapes.map((shape, index) => {
    const baseLine = outputFlavor === 'absolute'
      ? `Shapes.box(${[shape.minX, shape.minY, shape.minZ, shape.maxX, shape.maxY, shape.maxZ].map(formatAbsoluteDoubleValue).join(', ')})`
      : `Block.box(${[shape.minX, shape.minY, shape.minZ, shape.maxX, shape.maxY, shape.maxZ].join(', ')})`

    if (!includeElementComments || !shape.name.trim()) {
      if (shapes.length === 1) {
        return `${baseLine};`
      }

      if (index < shapes.length - 1) {
        return `${baseLine},`
      }

      return baseLine
    }

    if (shapes.length === 1) {
      return `${baseLine}; // ${shape.name.trim()}`
    }

    if (index < shapes.length - 1) {
      return `${baseLine}, // ${shape.name.trim()}`
    }

    return `${baseLine} // ${shape.name.trim()}`
  })
}

export function generateSingleConstantOutput(
  shapes: readonly CollisionShape[],
  options: JavaOutputOptions,
): { name: string; code: string; rows: JavaSnippetRow[] } {
  const normalizedVariableName = options.variableName.trim() || 'SHAPE'
  const shapeLines = buildShapeSnippets(shapes, options.includeElementComments, options.outputFlavor)

  if (shapes.length === 1) {
    const line = `public static final VoxelShape ${normalizedVariableName} = ${shapeLines[0]}`
    return {
      name: normalizedVariableName,
      code: [line, ''].join('\n'),
      rows: [{ content: line }],
    }
  }

  if (shapes.length === 0) {
    return {
      name: normalizedVariableName,
      code: [`public static final VoxelShape ${normalizedVariableName} = Shapes.or(`, ');', ''].join('\n'),
      rows: [
        { content: `public static final VoxelShape ${normalizedVariableName} = Shapes.or(` },
        { content: ');' },
      ],
    }
  }

  const renderedLines = shapeLines.map((line) => `    ${line}`)
  return {
    name: normalizedVariableName,
    code: [`public static final VoxelShape ${normalizedVariableName} = Shapes.or(`, ...renderedLines, ');', ''].join('\n'),
    rows: [
      { content: `public static final VoxelShape ${normalizedVariableName} = Shapes.or(` },
      ...shapeLines.map((line, index) => ({
        content: `    ${line}`,
        copyValue: getIndividualShapeCopyValue(shapes[index]!, options.outputFlavor),
      })),
      { content: ');' },
    ],
  }
}

export function resolveConstantNames(
  variableName: string,
  hasSelectionShapes: boolean,
):
  | { mode: 'single'; singleName: string }
  | { mode: 'dual'; collisionName: string; selectionName: string } {
  const typed = variableName.trim()

  if (!hasSelectionShapes) {
    return {
      mode: 'single',
      singleName: typed || 'SHAPE',
    }
  }

  let prefix = typed
  let previous: string
  do {
    previous = prefix
    prefix = prefix
      .replace(/_+$/, '')
      .replace(/(?:^|_)(?:COLLISION_SHAPE|SELECTION_SHAPE|SHAPE)$/i, '')
      .replace(/_+$/, '')
  } while (prefix !== previous)

  return {
    mode: 'dual',
    collisionName: prefix ? `${prefix}_COLLISION_SHAPE` : 'COLLISION_SHAPE',
    selectionName: prefix ? `${prefix}_SELECTION_SHAPE` : 'SELECTION_SHAPE',
  }
}

export function generateJavaOutput(
  shapes: readonly CollisionShape[],
  options: JavaOutputOptions,
): JavaOutputResult {
  const collisionShapes = shapesInSet(shapes, 'collision')
  const selectionShapes = shapesInSet(shapes, 'selection')
  const names = resolveConstantNames(options.variableName, selectionShapes.length > 0)

  if (names.mode === 'single') {
    const single = generateSingleConstantOutput(collisionShapes, {
      ...options,
      variableName: names.singleName,
    })

    return {
      constants: [{ key: 'single', ...single }],
      allCode: single.code,
      note: collisionShapes.length > 0 ? 'No selection shapes: selection reuses this shape.' : null,
    }
  }

  const collisionBlock: JavaConstantBlock = collisionShapes.length === 0
    ? {
        key: 'collision',
        name: names.collisionName,
        code: `public static final VoxelShape ${names.collisionName} = Shapes.empty();\n`,
        rows: [{ content: `public static final VoxelShape ${names.collisionName} = Shapes.empty();` }],
      }
    : {
        key: 'collision',
        ...generateSingleConstantOutput(collisionShapes, {
          ...options,
          variableName: names.collisionName,
        }),
      }

  const selectionBlock: JavaConstantBlock = {
    key: 'selection',
    ...generateSingleConstantOutput(selectionShapes, {
      ...options,
      variableName: names.selectionName,
    }),
  }

  const constants = [collisionBlock, selectionBlock]
  const allCode = `${constants.map((constant) => constant.code.trimEnd()).join('\n\n')}\n`

  return {
    constants,
    allCode,
    note: collisionShapes.length === 0
      ? 'No collision shapes: the block can be clicked but walked through.'
      : null,
  }
}

export function getSetRedundancyWarnings(shapes: readonly CollisionShape[]): string[] {
  const collisionShapes = shapesInSet(shapes, 'collision')
  const selectionShapes = shapesInSet(shapes, 'selection')

  if (selectionShapes.length === 0) {
    return getRedundancyWarnings(collisionShapes)
  }

  return [
    ...getRedundancyWarnings(collisionShapes).map((warning) => `Collision: ${warning}`),
    ...getRedundancyWarnings(selectionShapes).map((warning) => `Selection: ${warning}`),
  ]
}

export function getRedundancyWarnings(shapes: readonly CollisionShape[]): string[] {
  const warnings = new Set<string>()

  shapes.forEach((shape, index) => {
    shapes.forEach((otherShape, otherIndex) => {
      if (index === otherIndex) return

      const isEnclosed = shape.minX <= otherShape.minX
        && shape.minY <= otherShape.minY
        && shape.minZ <= otherShape.minZ
        && shape.maxX >= otherShape.maxX
        && shape.maxY >= otherShape.maxY
        && shape.maxZ >= otherShape.maxZ

      if (isEnclosed) {
        const outerName = shape.name.trim() || 'unnamed'
        const innerName = otherShape.name.trim() || 'unnamed'
        warnings.add(`${innerName} is fully enclosed by ${outerName} and may be redundant.`)
      }
    })
  })

  return Array.from(warnings)
}
