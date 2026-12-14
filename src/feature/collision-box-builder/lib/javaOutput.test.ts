import { describe, expect, it } from 'vitest'
import { createShape } from './persistence'
import {
  generateJavaOutput,
  generateSingleConstantOutput,
  getRedundancyWarnings,
  getSetRedundancyWarnings,
  resolveConstantNames,
} from './javaOutput'

const oneShape = [
  createShape({
    id: 's1',
    name: 'lantern_base',
    minX: 2,
    minY: 0,
    minZ: 2,
    maxX: 14,
    maxY: 8,
    maxZ: 14,
  }),
]

const threeShapes = [
  createShape({
    id: 's1',
    name: 'base',
    minX: 2,
    minY: 0,
    minZ: 2,
    maxX: 14,
    maxY: 4,
    maxZ: 14,
  }),
  createShape({
    id: 's2',
    name: '   ',
    minX: 4,
    minY: 4,
    minZ: 4,
    maxX: 12,
    maxY: 12,
    maxZ: 12,
  }),
  createShape({
    id: 's3',
    name: 'cap',
    minX: 0,
    minY: 12,
    minZ: 0,
    maxX: 16,
    maxY: 16,
    maxZ: 16,
  }),
]

describe('javaOutput baseline (pinned single-constant strings)', () => {
  it('generates exact output for 0 shapes with blank or custom name', () => {
    const blank = generateSingleConstantOutput([], {
      variableName: '   ',
      includeElementComments: true,
      outputFlavor: 'standard',
    })
    expect(blank.code).toBe('public static final VoxelShape SHAPE = Shapes.or(\n);\n')
    expect(blank.rows).toEqual([
      { content: 'public static final VoxelShape SHAPE = Shapes.or(' },
      { content: ');' },
    ])

    const custom = generateSingleConstantOutput([], {
      variableName: 'LAMP',
      includeElementComments: false,
      outputFlavor: 'absolute',
    })
    expect(custom.code).toBe('public static final VoxelShape LAMP = Shapes.or(\n);\n')
  })

  it('generates exact output for 1 shape across both flavors, comments on/off, and blank shape name', () => {
    expect(
      generateSingleConstantOutput(oneShape, {
        variableName: '',
        includeElementComments: true,
        outputFlavor: 'standard',
      }),
    ).toEqual({
      name: 'SHAPE',
      code: 'public static final VoxelShape SHAPE = Block.box(2, 0, 2, 14, 8, 14); // lantern_base\n',
      rows: [{ content: 'public static final VoxelShape SHAPE = Block.box(2, 0, 2, 14, 8, 14); // lantern_base' }],
    })

    expect(
      generateSingleConstantOutput(oneShape, {
        variableName: 'SHAPE',
        includeElementComments: false,
        outputFlavor: 'standard',
      }).code,
    ).toBe('public static final VoxelShape SHAPE = Block.box(2, 0, 2, 14, 8, 14);\n')

    expect(
      generateSingleConstantOutput(oneShape, {
        variableName: 'LAMP',
        includeElementComments: true,
        outputFlavor: 'absolute',
      }).code,
    ).toBe('public static final VoxelShape LAMP = Shapes.box(0.1250D, 0.0D, 0.1250D, 0.8750D, 0.5000D, 0.8750D); // lantern_base\n')

    expect(
      generateSingleConstantOutput(oneShape, {
        variableName: 'LAMP',
        includeElementComments: false,
        outputFlavor: 'absolute',
      }).code,
    ).toBe('public static final VoxelShape LAMP = Shapes.box(0.1250D, 0.0D, 0.1250D, 0.8750D, 0.5000D, 0.8750D);\n')

    const unnamedSingle = [createShape({ id: 'u1', name: '  ', minX: 0, minY: 0, minZ: 0, maxX: 16, maxY: 16, maxZ: 16 })]
    expect(
      generateSingleConstantOutput(unnamedSingle, {
        variableName: '',
        includeElementComments: true,
        outputFlavor: 'standard',
      }).code,
    ).toBe('public static final VoxelShape SHAPE = Block.box(0, 0, 0, 16, 16, 16);\n')
  })

  it('generates exact output for 3 shapes across both flavors, comments on/off, and per-row copyValue', () => {
    const stdComments = generateSingleConstantOutput(threeShapes, {
      variableName: '',
      includeElementComments: true,
      outputFlavor: 'standard',
    })
    expect(stdComments.code).toBe(
      [
        'public static final VoxelShape SHAPE = Shapes.or(',
        '    Block.box(2, 0, 2, 14, 4, 14), // base',
        '    Block.box(4, 4, 4, 12, 12, 12),',
        '    Block.box(0, 12, 0, 16, 16, 16) // cap',
        ');',
        '',
      ].join('\n'),
    )
    expect(stdComments.rows).toEqual([
      { content: 'public static final VoxelShape SHAPE = Shapes.or(' },
      { content: '    Block.box(2, 0, 2, 14, 4, 14), // base', copyValue: '(2, 0, 2, 14, 4, 14)' },
      { content: '    Block.box(4, 4, 4, 12, 12, 12),', copyValue: '(4, 4, 4, 12, 12, 12)' },
      { content: '    Block.box(0, 12, 0, 16, 16, 16) // cap', copyValue: '(0, 12, 0, 16, 16, 16)' },
      { content: ');' },
    ])

    expect(
      generateSingleConstantOutput(threeShapes, {
        variableName: '',
        includeElementComments: false,
        outputFlavor: 'standard',
      }).code,
    ).toBe(
      [
        'public static final VoxelShape SHAPE = Shapes.or(',
        '    Block.box(2, 0, 2, 14, 4, 14),',
        '    Block.box(4, 4, 4, 12, 12, 12),',
        '    Block.box(0, 12, 0, 16, 16, 16)',
        ');',
        '',
      ].join('\n'),
    )

    const absComments = generateSingleConstantOutput(threeShapes, {
      variableName: 'LANTERN',
      includeElementComments: true,
      outputFlavor: 'absolute',
    })
    expect(absComments.code).toBe(
      [
        'public static final VoxelShape LANTERN = Shapes.or(',
        '    Shapes.box(0.1250D, 0.0D, 0.1250D, 0.8750D, 0.2500D, 0.8750D), // base',
        '    Shapes.box(0.2500D, 0.2500D, 0.2500D, 0.7500D, 0.7500D, 0.7500D),',
        '    Shapes.box(0.0D, 0.7500D, 0.0D, 1.0D, 1.0D, 1.0D) // cap',
        ');',
        '',
      ].join('\n'),
    )
    expect(absComments.rows[1]?.copyValue).toBe('(0.1250D, 0.0D, 0.1250D, 0.8750D, 0.2500D, 0.8750D)')

    expect(
      generateSingleConstantOutput(threeShapes, {
        variableName: 'LANTERN',
        includeElementComments: false,
        outputFlavor: 'absolute',
      }).code,
    ).toBe(
      [
        'public static final VoxelShape LANTERN = Shapes.or(',
        '    Shapes.box(0.1250D, 0.0D, 0.1250D, 0.8750D, 0.2500D, 0.8750D),',
        '    Shapes.box(0.2500D, 0.2500D, 0.2500D, 0.7500D, 0.7500D, 0.7500D),',
        '    Shapes.box(0.0D, 0.7500D, 0.0D, 1.0D, 1.0D, 1.0D)',
        ');',
        '',
      ].join('\n'),
    )
  })

  it('detects enclosed shapes as redundancy warnings', () => {
    const outer = createShape({ id: 'o', name: 'outer', minX: 0, minY: 0, minZ: 0, maxX: 16, maxY: 16, maxZ: 16 })
    const inner = createShape({ id: 'i', name: 'inner', minX: 2, minY: 2, minZ: 2, maxX: 14, maxY: 14, maxZ: 14 })
    expect(getRedundancyWarnings([outer, inner])).toEqual([
      'inner is fully enclosed by outer and may be redundant.',
    ])
  })
})

describe('javaOutput dual-set generation and name rules', () => {
  const colShape = createShape({
    id: 'c1',
    name: 'body',
    set: 'collision',
    minX: 2,
    minY: 0,
    minZ: 2,
    maxX: 14,
    maxY: 10,
    maxZ: 14,
  })
  const selShape = createShape({
    id: 's1',
    name: 'outline',
    set: 'selection',
    minX: 0,
    minY: 0,
    minZ: 0,
    maxX: 16,
    maxY: 16,
    maxZ: 16,
  })

  it('resolves constant names across all required cases in both modes', () => {
    const cases: Array<{
      input: string
      single: string
      collision: string
      selection: string
    }> = [
      { input: '', single: 'SHAPE', collision: 'COLLISION_SHAPE', selection: 'SELECTION_SHAPE' },
      { input: '   ', single: 'SHAPE', collision: 'COLLISION_SHAPE', selection: 'SELECTION_SHAPE' },
      { input: 'SHAPE', single: 'SHAPE', collision: 'COLLISION_SHAPE', selection: 'SELECTION_SHAPE' },
      { input: 'shape', single: 'shape', collision: 'COLLISION_SHAPE', selection: 'SELECTION_SHAPE' },
      { input: 'LAMP', single: 'LAMP', collision: 'LAMP_COLLISION_SHAPE', selection: 'LAMP_SELECTION_SHAPE' },
      { input: 'LAMP_', single: 'LAMP_', collision: 'LAMP_COLLISION_SHAPE', selection: 'LAMP_SELECTION_SHAPE' },
      { input: 'LAMP_SHAPE', single: 'LAMP_SHAPE', collision: 'LAMP_COLLISION_SHAPE', selection: 'LAMP_SELECTION_SHAPE' },
      { input: 'COLLISION_SHAPE', single: 'COLLISION_SHAPE', collision: 'COLLISION_SHAPE', selection: 'SELECTION_SHAPE' },
      { input: 'SELECTION_SHAPE', single: 'SELECTION_SHAPE', collision: 'COLLISION_SHAPE', selection: 'SELECTION_SHAPE' },
      { input: 'LAMP_COLLISION_SHAPE', single: 'LAMP_COLLISION_SHAPE', collision: 'LAMP_COLLISION_SHAPE', selection: 'LAMP_SELECTION_SHAPE' },
      { input: 'MYSHAPE', single: 'MYSHAPE', collision: 'MYSHAPE_COLLISION_SHAPE', selection: 'MYSHAPE_SELECTION_SHAPE' },
      { input: 'SHAPE_SHAPE', single: 'SHAPE_SHAPE', collision: 'COLLISION_SHAPE', selection: 'SELECTION_SHAPE' },
    ]

    for (const testCase of cases) {
      expect(resolveConstantNames(testCase.input, false)).toEqual({
        mode: 'single',
        singleName: testCase.single,
      })

      const dual = resolveConstantNames(testCase.input, true)
      expect(dual).toEqual({
        mode: 'dual',
        collisionName: testCase.collision,
        selectionName: testCase.selection,
      })
      if (dual.mode === 'dual') {
        expect(dual.collisionName).not.toMatch(/(?:^|_)SHAPE_COLLISION_SHAPE/)
        expect(dual.selectionName).not.toMatch(/(?:^|_)SHAPE_SELECTION_SHAPE/)
      }
    }
  })

  it('keeps single-constant output byte-identical when no selection shapes exist and adds reuse note only if collision shapes exist', () => {
    const noShapes = generateJavaOutput([], {
      variableName: '',
      includeElementComments: true,
      outputFlavor: 'standard',
    })
    expect(noShapes.constants).toHaveLength(1)
    expect(noShapes.allCode).toBe('public static final VoxelShape SHAPE = Shapes.or(\n);\n')
    expect(noShapes.note).toBeNull()

    const collisionOnly = generateJavaOutput([colShape], {
      variableName: 'LAMP',
      includeElementComments: true,
      outputFlavor: 'standard',
    })
    expect(collisionOnly.constants).toHaveLength(1)
    expect(collisionOnly.constants[0]?.name).toBe('LAMP')
    expect(collisionOnly.allCode).toBe(
      generateSingleConstantOutput([colShape], {
        variableName: 'LAMP',
        includeElementComments: true,
        outputFlavor: 'standard',
      }).code,
    )
    expect(collisionOnly.note).toBe('No selection shapes: selection reuses this shape.')
  })

  it('emits two constants separated by a blank line when both sets exist, ignoring hidden visibility', () => {
    const hiddenCol = { ...colShape, visible: false }
    const hiddenSel = { ...selShape, visible: false }
    const dual = generateJavaOutput([hiddenCol, hiddenSel], {
      variableName: 'LAMP_SHAPE',
      includeElementComments: true,
      outputFlavor: 'standard',
    })

    expect(dual.note).toBeNull()
    expect(dual.constants).toHaveLength(2)
    expect(dual.constants[0]?.name).toBe('LAMP_COLLISION_SHAPE')
    expect(dual.constants[0]?.code).toBe(
      'public static final VoxelShape LAMP_COLLISION_SHAPE = Block.box(2, 0, 2, 14, 10, 14); // body\n',
    )
    expect(dual.constants[1]?.name).toBe('LAMP_SELECTION_SHAPE')
    expect(dual.constants[1]?.code).toBe(
      'public static final VoxelShape LAMP_SELECTION_SHAPE = Block.box(0, 0, 0, 16, 16, 16); // outline\n',
    )
    expect(dual.allCode).toBe(
      [
        'public static final VoxelShape LAMP_COLLISION_SHAPE = Block.box(2, 0, 2, 14, 10, 14); // body',
        '',
        'public static final VoxelShape LAMP_SELECTION_SHAPE = Block.box(0, 0, 0, 16, 16, 16); // outline',
        '',
      ].join('\n'),
    )
  })

  it('emits Shapes.empty() and the walk-through note when collision is empty and selection shapes exist', () => {
    const selectionOnly = generateJavaOutput([selShape], {
      variableName: '',
      includeElementComments: true,
      outputFlavor: 'standard',
    })

    expect(selectionOnly.note).toBe('No collision shapes: the block can be clicked but walked through.')
    expect(selectionOnly.constants).toHaveLength(2)
    expect(selectionOnly.constants[0]).toEqual({
      key: 'collision',
      name: 'COLLISION_SHAPE',
      code: 'public static final VoxelShape COLLISION_SHAPE = Shapes.empty();\n',
      rows: [{ content: 'public static final VoxelShape COLLISION_SHAPE = Shapes.empty();' }],
    })
    expect(selectionOnly.constants[1]?.name).toBe('SELECTION_SHAPE')
    expect(selectionOnly.constants[1]?.code).toBe(
      'public static final VoxelShape SELECTION_SHAPE = Block.box(0, 0, 0, 16, 16, 16); // outline\n',
    )
    expect(selectionOnly.allCode).toBe(
      [
        'public static final VoxelShape COLLISION_SHAPE = Shapes.empty();',
        '',
        'public static final VoxelShape SELECTION_SHAPE = Block.box(0, 0, 0, 16, 16, 16); // outline',
        '',
      ].join('\n'),
    )
  })

  it('computes redundancy warnings per set without warning when selection encloses collision', () => {
    expect(getSetRedundancyWarnings([colShape, selShape])).toEqual([])

    const innerCol = createShape({
      id: 'c2',
      name: 'inner_col',
      set: 'collision',
      minX: 4,
      minY: 2,
      minZ: 4,
      maxX: 10,
      maxY: 8,
      maxZ: 10,
    })
    const innerSel = createShape({
      id: 's2',
      name: 'inner_sel',
      set: 'selection',
      minX: 1,
      minY: 1,
      minZ: 1,
      maxX: 15,
      maxY: 15,
      maxZ: 15,
    })

    expect(getSetRedundancyWarnings([colShape, innerCol])).toEqual([
      'inner_col is fully enclosed by body and may be redundant.',
    ])
    expect(getSetRedundancyWarnings([colShape, innerCol, selShape, innerSel])).toEqual([
      'Collision: inner_col is fully enclosed by body and may be redundant.',
      'Selection: inner_sel is fully enclosed by outline and may be redundant.',
    ])
  })
})
