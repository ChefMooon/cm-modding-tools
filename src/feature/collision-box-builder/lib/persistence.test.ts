import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import backupFixture from './__fixtures__/backup-1.1.0.json'
import stateFixture from './__fixtures__/state-1.1.0.json'
import {
  clampCollisionCoordinate,
  createBackupPayload,
  parseBackupPayload,
  readStoredState,
  writeStoredState,
} from './persistence'
import {
  MARKER_COLORS,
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
})
