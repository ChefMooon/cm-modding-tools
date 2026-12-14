import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import backupFixture from './__fixtures__/backup-1.1.0.json'
import stateFixture from './__fixtures__/state-1.1.0.json'
import {
  clampCollisionCoordinate,
  cloneBackupProjects,
  createBackupPayload,
  createShape,
  normalizeShapeSet,
  normalizeState,
  parseBackupPayload,
  readStoredState,
  writeStoredState,
} from './persistence'
import {
  MARKER_COLORS,
  SHAPE_SETS,
  STORAGE_KEY,
  STORAGE_VERSION,
  type LocalStorageState,
} from '../types/types'

function createMemoryStorage(initial: Record<string, string> = {}) {
  const store = new Map<string, string>(Object.entries(initial))

  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value)
    },
    removeItem: (key: string) => {
      store.delete(key)
    },
    clear: () => {
      store.clear()
    },
  }
}

describe('persistence', () => {
  beforeEach(() => {
    vi.stubGlobal('window', {
      localStorage: createMemoryStorage(),
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('readStoredState loads the 1.1.0 state fixture with every project and shape field preserved', () => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stateFixture))

    const loaded = readStoredState()

    expect(loaded.version).toBe(stateFixture.version)
    expect(loaded.activeProjectId).toBe(stateFixture.activeProjectId)
    expect(loaded.projects).toHaveLength(stateFixture.projects.length)

    stateFixture.projects.forEach((expectedProject, projectIndex) => {
      const actualProject = loaded.projects[projectIndex]
      expect(actualProject).toMatchObject({
        id: expectedProject.id,
        name: expectedProject.name,
        createdAt: expectedProject.createdAt,
        lastModified: expectedProject.lastModified,
      })
      expect(actualProject.shapes).toHaveLength(expectedProject.shapes.length)

      expectedProject.shapes.forEach((expectedShape, shapeIndex) => {
        expect(actualProject.shapes[shapeIndex]).toMatchObject(expectedShape)
      })
    })
  })

  it('readStoredState returns a default state for missing value, invalid JSON, and empty project list', () => {
    const emptyStorageState = readStoredState()
    expect(emptyStorageState.version).toBe(STORAGE_VERSION)
    expect(emptyStorageState.projects).toHaveLength(1)
    expect(emptyStorageState.projects[0]?.name).toBe('Untitled Project')
    expect(emptyStorageState.projects[0]?.shapes).toEqual([])
    expect(emptyStorageState.activeProjectId).toBe(emptyStorageState.projects[0]?.id)

    window.localStorage.setItem(STORAGE_KEY, '{not-valid-json')
    const invalidJsonState = readStoredState()
    expect(invalidJsonState.version).toBe(STORAGE_VERSION)
    expect(invalidJsonState.projects).toHaveLength(1)
    expect(invalidJsonState.projects[0]?.shapes).toEqual([])

    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ version: '1.1.0', activeProjectId: null, projects: [] }),
    )
    const emptyProjectsState = readStoredState()
    expect(emptyProjectsState.version).toBe(STORAGE_VERSION)
    expect(emptyProjectsState.projects).toHaveLength(1)
    expect(emptyProjectsState.projects[0]?.shapes).toEqual([])
  })

  it('normalizes legacy shapes missing pivot, rotation, or markerColorSource and resets invalid rotations', () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: '1.0.0',
        activeProjectId: 'legacy-proj',
        projects: [
          {
            id: 'legacy-proj',
            name: 'Legacy Project',
            createdAt: 1000,
            lastModified: 2000,
            shapes: [
              {
                id: 'legacy-1',
                name: 'legacy_box',
                visible: true,
                markerColor: 'Red',
                minX: 0,
                minY: 0,
                minZ: 0,
                maxX: 4,
                maxY: 4,
                maxZ: 4,
              },
              {
                id: 'legacy-2',
                name: 'invalid_rotation_box',
                visible: false,
                minX: 1,
                minY: 1,
                minZ: 1,
                maxX: 3,
                maxY: 3,
                maxZ: 3,
                rotationX: 15,
                rotationY: '45',
                rotationZ: 90,
              },
            ],
          },
        ],
      }),
    )

    const loaded = readStoredState()
    const [firstShape, secondShape] = loaded.projects[0].shapes

    expect(firstShape).toMatchObject({
      id: 'legacy-1',
      markerColor: 'Red',
      markerColorSource: 'selected',
      pivotX: 0,
      pivotY: 0,
      pivotZ: 0,
      rotationX: 0,
      rotationY: 0,
      rotationZ: 0,
    })

    expect(MARKER_COLORS).toContain(secondShape.markerColor)
    expect(secondShape).toMatchObject({
      id: 'legacy-2',
      markerColorSource: 'random',
      pivotX: 0,
      pivotY: 0,
      pivotZ: 0,
      rotationX: 0,
      rotationY: 0,
      rotationZ: 0,
    })
  })

  it('parseBackupPayload loads the 1.1.0 backup fixture and rejects invalid inputs', () => {
    const parsed = parseBackupPayload(backupFixture)

    expect(parsed).not.toBeNull()
    expect(parsed?.version).toBe(STORAGE_VERSION)
    expect(parsed?.activeProjectId).toBe(backupFixture.activeProjectId)
    expect(parsed?.projects).toHaveLength(backupFixture.projects.length)

    backupFixture.projects.forEach((expectedProject, projectIndex) => {
      const actualProject = parsed!.projects[projectIndex]
      expect(actualProject).toMatchObject({
        id: expectedProject.id,
        name: expectedProject.name,
        createdAt: expectedProject.createdAt,
        lastModified: expectedProject.lastModified,
      })
      expect(actualProject.shapes).toHaveLength(expectedProject.shapes.length)

      expectedProject.shapes.forEach((expectedShape, shapeIndex) => {
        expect(actualProject.shapes[shapeIndex]).toMatchObject(expectedShape)
      })
    })

    expect(parseBackupPayload(null)).toBeNull()
    expect(parseBackupPayload('not-an-object')).toBeNull()
    expect(parseBackupPayload(123)).toBeNull()
    expect(parseBackupPayload([])).toBeNull()
    expect(parseBackupPayload({})).toBeNull()
    expect(parseBackupPayload({ elements: [] })).toBeNull()
  })

  it('createBackupPayload -> JSON.stringify -> parseBackupPayload round trips the fixture projects', () => {
    const payload = createBackupPayload(stateFixture as LocalStorageState)

    expect(payload.format).toBe('cm-modding-tools-collision-builder-backup')
    expect(payload.version).toBe(STORAGE_VERSION)

    const roundTripped = parseBackupPayload(JSON.parse(JSON.stringify(payload)))

    expect(roundTripped).not.toBeNull()
    expect(roundTripped?.version).toBe(STORAGE_VERSION)
    expect(roundTripped?.activeProjectId).toBe(stateFixture.activeProjectId)
    expect(roundTripped?.projects).toHaveLength(stateFixture.projects.length)

    stateFixture.projects.forEach((expectedProject, projectIndex) => {
      const actualProject = roundTripped!.projects[projectIndex]
      expect(actualProject).toMatchObject({
        id: expectedProject.id,
        name: expectedProject.name,
        createdAt: expectedProject.createdAt,
        lastModified: expectedProject.lastModified,
      })
      expectedProject.shapes.forEach((expectedShape, shapeIndex) => {
        expect(actualProject.shapes[shapeIndex]).toMatchObject(expectedShape)
      })
    })
  })

  it('writeStoredState then readStoredState round trips and ignores localStorage write errors', () => {
    writeStoredState(stateFixture as LocalStorageState)
    const loaded = readStoredState()

    expect(loaded.activeProjectId).toBe(stateFixture.activeProjectId)
    expect(loaded.projects).toHaveLength(stateFixture.projects.length)
    stateFixture.projects.forEach((expectedProject, projectIndex) => {
      expectedProject.shapes.forEach((expectedShape, shapeIndex) => {
        expect(loaded.projects[projectIndex].shapes[shapeIndex]).toMatchObject(expectedShape)
      })
    })

    vi.stubGlobal('window', {
      localStorage: {
        ...createMemoryStorage(),
        setItem: () => {
          throw new Error('QuotaExceededError')
        },
      },
    })

    expect(() => writeStoredState(stateFixture as LocalStorageState)).not.toThrow()
  })

  it('clampCollisionCoordinate clamps to -16..32 and rounds to 2 decimals', () => {
    expect(clampCollisionCoordinate(-20)).toBe(-16)
    expect(clampCollisionCoordinate(-16)).toBe(-16)
    expect(clampCollisionCoordinate(32)).toBe(32)
    expect(clampCollisionCoordinate(40)).toBe(32)
    expect(clampCollisionCoordinate(1.234)).toBe(1.23)
    expect(clampCollisionCoordinate(1.235)).toBe(1.24)
    expect(clampCollisionCoordinate(-3.456)).toBe(-3.46)
  })

  it('uses storage version 1.2.0 and defaults new shapes to the collision set', () => {
    expect(STORAGE_VERSION).toBe('1.2.0')
    expect(SHAPE_SETS).toEqual(['collision', 'selection'])
    expect(createShape().set).toBe('collision')
    expect(createShape({ set: 'selection' }).set).toBe('selection')
    expect(normalizeShapeSet('collision')).toBe('collision')
    expect(normalizeShapeSet('selection')).toBe('selection')
    expect(normalizeShapeSet(undefined)).toBe('collision')
    expect(normalizeShapeSet('bogus')).toBe('collision')
  })

  it('migrates both 1.1.0 fixtures so every shape lands in collision with all other fields unchanged', () => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stateFixture))
    const loadedState = readStoredState()

    stateFixture.projects.forEach((expectedProject, projectIndex) => {
      expectedProject.shapes.forEach((expectedShape, shapeIndex) => {
        expect(loadedState.projects[projectIndex]?.shapes[shapeIndex]).toEqual({
          ...expectedShape,
          set: 'collision',
        })
      })
    })

    const parsedBackup = parseBackupPayload(backupFixture)
    expect(parsedBackup).not.toBeNull()

    backupFixture.projects.forEach((expectedProject, projectIndex) => {
      expectedProject.shapes.forEach((expectedShape, shapeIndex) => {
        expect(parsedBackup!.projects[projectIndex]?.shapes[shapeIndex]).toEqual({
          ...expectedShape,
          set: 'collision',
        })
      })
    })

    const clonedProjects = cloneBackupProjects(parsedBackup!)
    backupFixture.projects.forEach((expectedProject, projectIndex) => {
      const clonedProject = clonedProjects[projectIndex]
      expect(clonedProject?.name).toBe(expectedProject.name)
      expect(clonedProject?.shapes).toHaveLength(expectedProject.shapes.length)

      expectedProject.shapes.forEach((expectedShape, shapeIndex) => {
        const clonedShape = clonedProject!.shapes[shapeIndex]!
        expect(clonedShape.id).not.toBe(expectedShape.id)
        expect(clonedShape).toEqual({
          ...expectedShape,
          id: clonedShape.id,
          set: 'collision',
        })
      })
    })
  })

  it('preserves both collision and selection sets across write/read, backup/parse, and cloneBackupProjects', () => {
    const state120: LocalStorageState = {
      version: '1.2.0',
      activeProjectId: 'proj-sets',
      projects: [
        {
          id: 'proj-sets',
          name: 'Dual Set Project',
          createdAt: 1000,
          lastModified: 2000,
          shapes: [
            createShape({
              id: 'shape-col',
              name: 'body_col',
              set: 'collision',
              visible: true,
              markerColor: 'Orange',
              markerColorSource: 'selected',
              minX: 1,
              minY: 0,
              minZ: 1,
              maxX: 15,
              maxY: 12,
              maxZ: 15,
              pivotX: 8,
              pivotY: 6,
              pivotZ: 8,
              rotationX: 22.5,
              rotationY: 0,
              rotationZ: -45,
            }),
            createShape({
              id: 'shape-sel',
              name: 'outline_sel',
              set: 'selection',
              visible: false,
              markerColor: 'Light Blue',
              markerColorSource: 'random',
              minX: 0,
              minY: 0,
              minZ: 0,
              maxX: 16,
              maxY: 16,
              maxZ: 16,
              pivotX: 8,
              pivotY: 8,
              pivotZ: 8,
              rotationX: 0,
              rotationY: 45,
              rotationZ: 0,
            }),
          ],
        },
      ],
    }

    writeStoredState(state120)
    const readBack = readStoredState()
    expect(readBack.version).toBe('1.2.0')
    expect(readBack.projects[0]?.shapes.map((shape) => shape.set)).toEqual(['collision', 'selection'])
    expect(readBack.projects[0]?.shapes).toEqual(state120.projects[0]?.shapes)

    const backupPayload = createBackupPayload(state120)
    const parsedBackup = parseBackupPayload(JSON.parse(JSON.stringify(backupPayload)))
    expect(parsedBackup).not.toBeNull()
    expect(parsedBackup?.version).toBe('1.2.0')
    expect(parsedBackup?.projects[0]?.shapes).toEqual(state120.projects[0]?.shapes)

    const clonedProjects = cloneBackupProjects(parsedBackup!)
    expect(clonedProjects).toHaveLength(1)
    expect(clonedProjects[0]?.shapes).toHaveLength(2)

    state120.projects[0]!.shapes.forEach((sourceShape, index) => {
      const cloned = clonedProjects[0]!.shapes[index]!
      expect(cloned.id).not.toBe(sourceShape.id)
      expect(cloned).toEqual({
        ...sourceShape,
        id: cloned.id,
      })
    })
  })

  it('normalizes mixed shape set values while preserving valid collision and selection sets', () => {
    const mixedRawState = {
      version: '1.2.0',
      activeProjectId: 'proj-mixed',
      projects: [
        {
          id: 'proj-mixed',
          name: 'Mixed Sets',
          createdAt: 1000,
          lastModified: 2000,
          shapes: [
            {
              id: 's-valid-sel',
              name: 'sel_box',
              set: 'selection',
              visible: true,
              markerColor: 'Blue',
              markerColorSource: 'selected',
              minX: 0,
              minY: 0,
              minZ: 0,
              maxX: 4,
              maxY: 4,
              maxZ: 4,
              pivotX: 0,
              pivotY: 0,
              pivotZ: 0,
              rotationX: 0,
              rotationY: 0,
              rotationZ: 0,
            },
            {
              id: 's-valid-col',
              name: 'col_box',
              set: 'collision',
              visible: true,
              markerColor: 'Green',
              markerColorSource: 'selected',
              minX: 0,
              minY: 0,
              minZ: 0,
              maxX: 4,
              maxY: 4,
              maxZ: 4,
              pivotX: 0,
              pivotY: 0,
              pivotZ: 0,
              rotationX: 0,
              rotationY: 0,
              rotationZ: 0,
            },
            {
              id: 's-missing',
              name: 'missing_set_box',
              visible: true,
              markerColor: 'Red',
              markerColorSource: 'selected',
              minX: 0,
              minY: 0,
              minZ: 0,
              maxX: 4,
              maxY: 4,
              maxZ: 4,
              pivotX: 0,
              pivotY: 0,
              pivotZ: 0,
              rotationX: 0,
              rotationY: 0,
              rotationZ: 0,
            },
            {
              id: 's-bogus',
              name: 'bogus_set_box',
              set: 'bogus',
              visible: true,
              markerColor: 'Purple',
              markerColorSource: 'selected',
              minX: 0,
              minY: 0,
              minZ: 0,
              maxX: 4,
              maxY: 4,
              maxZ: 4,
              pivotX: 0,
              pivotY: 0,
              pivotZ: 0,
              rotationX: 0,
              rotationY: 0,
              rotationZ: 0,
            },
          ],
        },
      ],
    }

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(mixedRawState))
    const fromStorage = readStoredState()
    expect(fromStorage.projects[0]?.shapes.map((shape) => shape.set)).toEqual([
      'selection',
      'collision',
      'collision',
      'collision',
    ])

    const fromNormalize = normalizeState(mixedRawState as unknown as LocalStorageState)
    expect(fromNormalize.projects[0]?.shapes.map((shape) => shape.set)).toEqual([
      'selection',
      'collision',
      'collision',
      'collision',
    ])

    const fromBackup = parseBackupPayload(mixedRawState)
    expect(fromBackup?.projects[0]?.shapes.map((shape) => shape.set)).toEqual([
      'selection',
      'collision',
      'collision',
      'collision',
    ])
  })

  it('loads and clones projects containing more than 50 shapes without truncating', () => {
    const shapes = Array.from({ length: 55 }, (_, index) =>
      createShape({
        id: `shape-${index + 1}`,
        name: `shape_${index + 1}`,
        set: index % 2 === 0 ? 'collision' : 'selection',
      }),
    )

    const largeState: LocalStorageState = {
      version: '1.2.0',
      activeProjectId: 'proj-large',
      projects: [
        {
          id: 'proj-large',
          name: 'Large Project',
          createdAt: 1000,
          lastModified: 2000,
          shapes,
        },
      ],
    }

    writeStoredState(largeState)
    const loaded = readStoredState()
    expect(loaded.projects[0]?.shapes).toHaveLength(55)
    expect(loaded.projects[0]?.shapes[54]?.set).toBe('collision')
    expect(loaded.projects[0]?.shapes[53]?.set).toBe('selection')

    const parsed = parseBackupPayload(createBackupPayload(largeState))
    expect(parsed?.projects[0]?.shapes).toHaveLength(55)

    const cloned = cloneBackupProjects(parsed!)
    expect(cloned[0]?.shapes).toHaveLength(55)
    expect(cloned[0]?.shapes[53]?.set).toBe('selection')
  })
})
