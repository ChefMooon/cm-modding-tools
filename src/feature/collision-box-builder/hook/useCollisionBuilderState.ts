import { useEffect, useMemo, useRef, useState } from 'react'
import {
  clampCollisionCoordinate,
  createDefaultState,
  createProject,
  createShape,
  downloadBackup,
  getRandomMarkerColor,
  getStorageUsage,
  normalizeState,
  readStoredState,
  resolveActiveProjectId,
  validateImportPayload,
  writeStoredState,
} from '../lib/persistence'
import {
  SHAPE_LIMIT_MESSAGE,
  appendShapes,
  canAddShapes,
  copyShapeToSet,
  moveShapeToSet,
  otherSet,
  removeShapesInSet,
  shapesInSet,
} from '../lib/shapeSets'
import type { CollisionBox, CollisionShape, MarkerColor, MoveAxis, RotationAxisValue, ShapeSet, VoxelProject } from '../types/types'
import { COORDINATE_MAX, COORDINATE_MIN, MARKER_COLORS, MAX_PROJECTS, ROTATION_VALUES } from '../types/types'

type NumericCoordKey = 'minX' | 'minY' | 'minZ' | 'maxX' | 'maxY' | 'maxZ';
type ShapeInteraction = { projectId: string; shapes: CollisionShape[]; working: CollisionShape[]; shapeId: string; previewed: boolean }

export function useCollisionBuilderState() {
  const interactionRef = useRef<ShapeInteraction | null>(null)
  const getRequestedProjectId = () => {
    if (typeof window === 'undefined') {
      return null
    }

    return new URLSearchParams(window.location.search).get('project')
  }

  const [storageState, setStorageState] = useState(() => {
    const state = normalizeState(readStoredState())
    return {
      ...state,
      activeProjectId: resolveActiveProjectId(state, getRequestedProjectId()),
    }
  })
  const [activeProjectId, setActiveProjectId] = useState<string | null>(() => resolveActiveProjectId(readStoredState(), getRequestedProjectId()))
  const [activeSet, setActiveSetState] = useState<ShapeSet>('collision')
  const [selectedShapeId, setSelectedShapeId] = useState<string>('')
  const [copiedShape, setCopiedShape] = useState<CollisionShape | null>(null)
  const [historyMap, setHistoryMap] = useState<Record<string, CollisionShape[][]>>({})
  const [redoMap, setRedoMap] = useState<Record<string, CollisionShape[][]>>({})
  const [statusMessage, setStatusMessage] = useState<string | null>(null)

  const requestedProjectId = typeof window === 'undefined'
    ? null
    : new URLSearchParams(window.location.search).get('project')

  const effectiveActiveProjectId = useMemo(() => {
    if (activeProjectId && storageState.projects.some((project) => project.id === activeProjectId)) {
      return activeProjectId
    }

    return resolveActiveProjectId(storageState, requestedProjectId)
  }, [activeProjectId, requestedProjectId, storageState])

  const activeProject = useMemo(() => {
    const existing = storageState.projects.find((project) => project.id === effectiveActiveProjectId)
    return existing ?? storageState.projects[0] ?? null
  }, [effectiveActiveProjectId, storageState.projects])

  const shapes = useMemo(
    () => shapesInSet(activeProject?.shapes ?? [], activeSet),
    [activeProject, activeSet],
  )
  const effectiveSelectedShapeId = selectedShapeId && shapes.some((shape) => shape.id === selectedShapeId)
    ? selectedShapeId
    : shapes[0]?.id ?? ''
  const selectedShape = shapes.find((shape) => shape.id === effectiveSelectedShapeId) ?? null

  useEffect(() => {
    writeStoredState(normalizeState(storageState))
  }, [storageState])

  useEffect(() => {
    if (!statusMessage) {
      return
    }

    const timer = window.setTimeout(() => setStatusMessage(null), 4000)
    return () => window.clearTimeout(timer)
  }, [statusMessage])

  const clampCoordValue = (value: number) => clampCollisionCoordinate(value)
  const clampPivotValue = (value: number) => Math.max(-8, Math.min(8, Number(value.toFixed(2))))

  const formatShapeDimensions = (shape: CollisionBox) => [shape.minX, shape.minY, shape.minZ, shape.maxX, shape.maxY, shape.maxZ].join(', ')

  const copyToClipboard = async (text: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text)
        return
      }
    } catch {
      // Fall back to the legacy execCommand path below.
    }

    const textArea = document.createElement('textarea')
    textArea.value = text
    textArea.setAttribute('readonly', '')
    textArea.style.position = 'fixed'
    textArea.style.left = '-9999px'
    document.body.appendChild(textArea)
    textArea.select()
    document.execCommand('copy')
    document.body.removeChild(textArea)
  }

  const copyShapeDimensions = async (shape: CollisionBox) => {
    await copyToClipboard(formatShapeDimensions(shape))
  }

  const storageUsage = useMemo(() => getStorageUsage(storageState.projects), [storageState.projects])

  const history = effectiveActiveProjectId ? historyMap[effectiveActiveProjectId] ?? [] : []
  const redoStack = effectiveActiveProjectId ? redoMap[effectiveActiveProjectId] ?? [] : []

  const saveHistoryState = (projectId: string, currentShapes: CollisionShape[]) => {
    const clone = currentShapes.map((shape) => ({ ...shape }))
    setHistoryMap((prev) => ({ ...prev, [projectId]: [...(prev[projectId] ?? []), clone] }))
    setRedoMap((prev) => ({ ...prev, [projectId]: [] }))
  }

  const updateProject = (projectId: string, updater: (project: VoxelProject) => VoxelProject) => {
    setStorageState((prev) => {
      const nextProjects = prev.projects.map((project) => {
        if (project.id !== projectId) {
          return project
        }

        const nextProject = updater({ ...project, shapes: project.shapes.map((shape) => ({ ...shape })) })
        return { ...nextProject, lastModified: Date.now() }
      })

      return normalizeState({ ...prev, activeProjectId: projectId, projects: nextProjects })
    })
  }

  const handleUndo = () => {
    if (!activeProject || history.length === 0) return

    const previous = history[history.length - 1]
    setRedoMap((prev) => ({ ...prev, [activeProject.id]: [activeProject.shapes.map((shape) => ({ ...shape })), ...(prev[activeProject.id] ?? [])] }))
    updateProject(activeProject.id, (project) => ({ ...project, shapes: previous.map((shape) => ({ ...shape })) }))
    setHistoryMap((prev) => ({ ...prev, [activeProject.id]: prev[activeProject.id]?.slice(0, -1) ?? [] }))
  }

  const handleRedo = () => {
    if (!activeProject || redoStack.length === 0) return

    const next = redoStack[0]
    setHistoryMap((prev) => ({ ...prev, [activeProject.id]: [...(prev[activeProject.id] ?? []), activeProject.shapes.map((shape) => ({ ...shape }))] }))
    updateProject(activeProject.id, (project) => ({ ...project, shapes: next.map((shape) => ({ ...shape })) }))
    setRedoMap((prev) => ({ ...prev, [activeProject.id]: prev[activeProject.id]?.slice(1) ?? [] }))
  }

  const clearActiveSetShapes = () => {
    if (!activeProject) return

    if (shapes.length === 0) {
      setStatusMessage(`The current project already has no ${activeSet} shapes.`)
      return
    }

    saveHistoryState(activeProject.id, activeProject.shapes)
    updateProject(activeProject.id, (project) => ({
      ...project,
      shapes: removeShapesInSet(project.shapes, activeSet),
    }))
    setSelectedShapeId('')
    setStatusMessage(`${activeSet === 'collision' ? 'Collision' : 'Selection'} shapes cleared.`)
  }

  const pasteCopiedShape = () => {
    if (!activeProject || !copiedShape) return

    if (!canAddShapes(activeProject.shapes, 1)) {
      setStatusMessage(SHAPE_LIMIT_MESSAGE)
      return
    }

    saveHistoryState(activeProject.id, activeProject.shapes)
    const pastedShape: CollisionShape = {
      ...copiedShape,
      id: crypto.randomUUID(),
      name: `${copiedShape.name || 'unnamed'}_copy`,
      set: activeSet,
    }

    updateProject(activeProject.id, (project) => ({ ...project, shapes: [...project.shapes, pastedShape] }))
    setSelectedShapeId(pastedShape.id)
  }

  const addNewShape = () => {
    if (!activeProject) return

    if (!canAddShapes(activeProject.shapes, 1)) {
      setStatusMessage(SHAPE_LIMIT_MESSAGE)
      return
    }

    saveHistoryState(activeProject.id, activeProject.shapes)
    const newShape = createShape({
      name: `shape_${shapes.length + 1}`,
      set: activeSet,
    })
    updateProject(activeProject.id, (project) => ({ ...project, shapes: [...project.shapes, newShape] }))
    setSelectedShapeId(newShape.id)
  }

  const duplicateSelectedShape = () => {
    if (!activeProject || !selectedShape) return

    if (!canAddShapes(activeProject.shapes, 1)) {
      setStatusMessage(SHAPE_LIMIT_MESSAGE)
      return
    }

    saveHistoryState(activeProject.id, activeProject.shapes)
    const duplicatedShape: CollisionShape = {
      ...selectedShape,
      id: crypto.randomUUID(),
      name: `${selectedShape.name || 'unnamed'}_copy`,
      set: selectedShape.set,
      visible: selectedShape.visible,
    }

    updateProject(activeProject.id, (project) => ({ ...project, shapes: [...project.shapes, duplicatedShape] }))
    setSelectedShapeId(duplicatedShape.id)
  }

  const removeShape = (id: string) => {
    if (!activeProject) return

    const targetShape = activeProject.shapes.find((shape) => shape.id === id)
    if (!targetShape) return

    const sourceSetShapes = shapesInSet(activeProject.shapes, targetShape.set)
    const removedIndex = sourceSetShapes.findIndex((shape) => shape.id === id)
    const nextProjectShapes = activeProject.shapes.filter((shape) => shape.id !== id)

    saveHistoryState(activeProject.id, activeProject.shapes)
    updateProject(activeProject.id, (project) => ({ ...project, shapes: nextProjectShapes }))

    if (selectedShapeId === id || effectiveSelectedShapeId === id) {
      const nextSetShapes = shapesInSet(nextProjectShapes, targetShape.set)
      const fallbackShape = nextSetShapes[removedIndex] ?? nextSetShapes[removedIndex - 1] ?? nextSetShapes[0] ?? null
      setSelectedShapeId(fallbackShape?.id ?? '')
    }
  }

  const copyShapeToOtherSet = (id: string) => {
    if (!activeProject) return null

    const sourceShape = activeProject.shapes.find((shape) => shape.id === id)
    if (!sourceShape) return null

    const targetSet = otherSet(sourceShape.set)
    const nextShapes = copyShapeToSet(activeProject.shapes, id, targetSet)
    if (!nextShapes) {
      setStatusMessage(SHAPE_LIMIT_MESSAGE)
      return null
    }

    saveHistoryState(activeProject.id, activeProject.shapes)
    updateProject(activeProject.id, (project) => ({ ...project, shapes: nextShapes }))
    return { sourceShape, targetSet }
  }

  const moveShapeToOtherSet = (id: string) => {
    if (!activeProject) return null

    const sourceShape = activeProject.shapes.find((shape) => shape.id === id)
    if (!sourceShape) return null

    const targetSet = otherSet(sourceShape.set)
    const nextShapes = moveShapeToSet(activeProject.shapes, id, targetSet)

    saveHistoryState(activeProject.id, activeProject.shapes)
    updateProject(activeProject.id, (project) => ({ ...project, shapes: nextShapes }))
    if (selectedShapeId === id || effectiveSelectedShapeId === id) {
      const remainingInSourceSet = shapesInSet(nextShapes, sourceShape.set)
      setSelectedShapeId(remainingInSourceSet[0]?.id ?? '')
    }
    return { sourceShape, targetSet }
  }

  const toggleVisibility = (id: string) => {
    if (!activeProject) return

    saveHistoryState(activeProject.id, activeProject.shapes)
    updateProject(activeProject.id, (project) => ({
      ...project,
      shapes: project.shapes.map((shape: CollisionShape) => (shape.id === id ? { ...shape, visible: !shape.visible } : shape)),
    }))
  }

  const resetSelectedShape = () => {
    if (!activeProject || !selectedShape) return

    saveHistoryState(activeProject.id, activeProject.shapes)
    const { minX, minY, minZ, maxX, maxY, maxZ, pivotX, pivotY, pivotZ, rotationX, rotationY, rotationZ } = createShape()
    updateProject(activeProject.id, (project) => ({
      ...project,
      shapes: project.shapes.map((shape: CollisionShape) => (shape.id === selectedShape.id ? {
        ...shape,
        minX,
        minY,
        minZ,
        maxX,
        maxY,
        maxZ,
        pivotX,
        pivotY,
        pivotZ,
        rotationX,
        rotationY,
        rotationZ,
      } : shape)),
    }))
  }

  const getShapeSizeValue = (shape: CollisionShape, axis: 'X' | 'Y' | 'Z') => {
    const minKey = `min${axis}` as 'minX' | 'minY' | 'minZ'
    const maxKey = `max${axis}` as 'maxX' | 'maxY' | 'maxZ'
    const size = (shape[maxKey] as number) - (shape[minKey] as number)
    return clampCoordValue(Number(size.toFixed(2)))
  }

  const updateShapeSize = (id: string, axis: 'X' | 'Y' | 'Z', value: number) => {
    if (!activeProject) return

    const minKey = `min${axis}` as 'minX' | 'minY' | 'minZ'
    const maxKey = `max${axis}` as 'maxX' | 'maxY' | 'maxZ'
    const nextSize = clampCoordValue(value)

    saveHistoryState(activeProject.id, activeProject.shapes)
    updateProject(activeProject.id, (project) => ({
      ...project,
      shapes: project.shapes.map((shape: CollisionShape) => {
        if (shape.id !== id) {
          return shape
        }

        const updated = { ...shape }
        const currentMin = shape[minKey] as number
        updated[maxKey] = clampCoordValue(currentMin + nextSize)
        return updated
      }),
    }))
  }

  const updateShapeAttribute = (id: string, key: keyof CollisionShape, value: CollisionShape[keyof CollisionShape]) => {
    if (!activeProject) return

    saveHistoryState(activeProject.id, activeProject.shapes)
    updateProject(activeProject.id, (project) => ({
      ...project,
      shapes: project.shapes.map((shape: CollisionShape) => {
        if (shape.id !== id) {
          return shape
        }

        const updated = { ...shape }
        if (typeof value === 'number' && ['minX', 'minY', 'minZ'].includes(key)) {
          const numericKey = key as 'minX' | 'minY' | 'minZ'
          const currentMin = shape[numericKey] as number
          const currentMax = shape[`max${numericKey.slice(3)}` as NumericCoordKey] as number
          const nextMin = clampCoordValue(value)
          const delta = nextMin - currentMin
          const nextMax = currentMax + delta
          const maxKey = `max${numericKey.slice(3)}` as NumericCoordKey

          if (nextMin < COORDINATE_MIN || nextMax > COORDINATE_MAX || nextMax < COORDINATE_MIN) {
            return shape
          }

          updated[numericKey] = nextMin
          updated[maxKey] = nextMax
        } else if (typeof value === 'number' && ['maxX', 'maxY', 'maxZ'].includes(key)) {
          const numericKey = key as 'maxX' | 'maxY' | 'maxZ'
          const clamped = clampCoordValue(value)
          const minKey = `min${numericKey.slice(3)}` as NumericCoordKey
          updated[numericKey] = clamped
          updated[minKey] = Math.min(shape[minKey] as number, clamped)
        } else if (typeof value === 'number' && ['pivotX', 'pivotY', 'pivotZ'].includes(key)) {
          updated[key as 'pivotX' | 'pivotY' | 'pivotZ'] = clampPivotValue(value)
        } else if (typeof value === 'number' && ['rotationX', 'rotationY', 'rotationZ'].includes(key)) {
          const rotationValue = value as RotationAxisValue
          updated[key as 'rotationX' | 'rotationY' | 'rotationZ'] = ROTATION_VALUES.includes(rotationValue) ? rotationValue : 0
        } else if (key === 'name' && typeof value === 'string') {
          updated.name = value
        } else if (key === 'visible' && typeof value === 'boolean') {
          updated.visible = value
        } else if (key === 'markerColor' && typeof value === 'string') {
          const markerColor = value as MarkerColor
          updated.markerColor = MARKER_COLORS.includes(markerColor) ? markerColor : getRandomMarkerColor()
          updated.markerColorSource = MARKER_COLORS.includes(markerColor) ? 'selected' : 'random'
        }

        return updated
      }),
    }))
  }

  const handleImport = (payload: {
    projects: Array<{
      sourceType: 'model' | 'backup'
      importTarget: 'current-project' | 'new-projects'
      existingProjectId?: string | null
      conflictAction?: 'skip' | 'overwrite' | 'create' | 'import'
      name: string
      shapes: CollisionShape[]
    }>
  }) => {
    const currentProjectImports = payload.projects.filter((project) => project.importTarget === 'current-project')
    const newProjectImports = payload.projects.filter((project) => project.importTarget === 'new-projects')
    const importableNewProjectImports = newProjectImports.filter((project) => project.conflictAction !== 'skip')

    if (currentProjectImports.length > 0 && !activeProject) return

    const hasOverLimitNewModel = importableNewProjectImports.some(
      (project) => project.sourceType === 'model' && !canAddShapes([], project.shapes.length),
    )
    if (hasOverLimitNewModel) {
      setStatusMessage(SHAPE_LIMIT_MESSAGE)
      return
    }

    const targetShapes = currentProjectImports.flatMap((project) =>
      project.shapes.map((shape) => (project.sourceType === 'model' ? { ...shape, set: 'collision' as const } : { ...shape })),
    )
    const mergedCurrentShapes = currentProjectImports.length > 0 && targetShapes.length > 0
      ? appendShapes(activeProject!.shapes, targetShapes)
      : activeProject?.shapes ?? []

    if (currentProjectImports.length > 0 && targetShapes.length > 0 && !mergedCurrentShapes) {
      setStatusMessage(SHAPE_LIMIT_MESSAGE)
      return
    }

    const incomingProjectCount = importableNewProjectImports.length
    const incomingShapeCount = importableNewProjectImports.reduce((total, project) => total + project.shapes.length, 0)
    const validation = validateImportPayload(storageState.projects, incomingProjectCount, incomingShapeCount)

    if (!validation.ok) {
      setStatusMessage(validation.message ?? 'Import aborted: This operation would exceed your maximum storage limit of 50 projects or 50 shapes per project.')
      return
    }

    if (currentProjectImports.length > 0 && mergedCurrentShapes) {
      updateProject(activeProject!.id, (project) => ({ ...project, shapes: mergedCurrentShapes }))
      if (importableNewProjectImports.length === 0) {
        const firstImportedShape = targetShapes[0]
        if (firstImportedShape) {
          setActiveSetState(firstImportedShape.set)
          setSelectedShapeId(firstImportedShape.id)
        } else {
          setSelectedShapeId(mergedCurrentShapes[0]?.id ?? '')
        }
      }
    }

    if (importableNewProjectImports.length > 0) {
      const nextProjects = importableNewProjectImports.flatMap((project) => {
        if (project.conflictAction === 'skip') {
          return []
        }

        const nextProjectShapes = project.shapes.map((shape) => (
          project.sourceType === 'model' ? { ...shape, set: 'collision' as const } : { ...shape }
        ))

        const existingProject = storageState.projects.find((candidate) => candidate.id === project.existingProjectId)
        if (project.conflictAction === 'overwrite' && existingProject) {
          return [{
            ...existingProject,
            id: existingProject.id,
            name: project.name,
            createdAt: existingProject.createdAt,
            lastModified: Date.now(),
            shapes: nextProjectShapes,
          }]
        }

        return [createProject({
          id: crypto.randomUUID(),
          name: project.name,
          shapes: nextProjectShapes,
        })]
      })

      const nextActiveProjectId = nextProjects[0]?.id ?? null

      setStorageState((prev) => normalizeState({
        ...prev,
        activeProjectId: nextActiveProjectId ?? prev.activeProjectId,
        projects: projectConflictsToProjects(prev.projects, nextProjects, importableNewProjectImports),
      }))
      setActiveProjectId(nextActiveProjectId)
      setActiveSetState('collision')
      setSelectedShapeId(shapesInSet(nextProjects[0]?.shapes ?? [], 'collision')[0]?.id ?? '')
    }
  }

  const projectConflictsToProjects = (existingProjects: VoxelProject[], incomingProjects: VoxelProject[], importPayloads: Array<{ existingProjectId?: string | null; conflictAction?: 'skip' | 'overwrite' | 'create' | 'import' }>) => {
    const projectIdMap = new Map(existingProjects.map((project) => [project.id, project]))
    const nextProjects = [...existingProjects]

    incomingProjects.forEach((project, index) => {
      const importPayload = importPayloads[index]
      if (!importPayload) return

      if (importPayload.conflictAction === 'skip') return

      const existingProjectId = importPayload.existingProjectId
      if (importPayload.conflictAction === 'overwrite' && existingProjectId && projectIdMap.has(existingProjectId)) {
        const projectIndex = nextProjects.findIndex((candidate) => candidate.id === existingProjectId)
        if (projectIndex >= 0) {
          nextProjects[projectIndex] = project
        }
        return
      }

      if (existingProjectId && projectIdMap.has(existingProjectId)) {
        nextProjects.push(project)
        return
      }

      nextProjects.push(project)
    })

    return normalizeState({
      version: storageState.version,
      activeProjectId: storageState.activeProjectId,
      projects: nextProjects,
    }).projects
  }

  const moveShapeByDelta = (id: string, axis: MoveAxis, delta: number) => {
    if (!activeProject) return

    const roundedDelta = Number(delta.toFixed(2))
    if (roundedDelta === 0) return

    const nextShapes = activeProject.shapes.map((shape: CollisionShape) => {
      if (shape.id !== id) return shape

      if (axis === 'X') {
        const nextMin = Number((shape.minX + roundedDelta).toFixed(2))
        const nextMax = Number((shape.maxX + roundedDelta).toFixed(2))

        if (nextMin < COORDINATE_MIN || nextMax > COORDINATE_MAX) {
          return shape
        }

        return {
          ...shape,
          minX: nextMin,
          maxX: nextMax,
        }
      }

      if (axis === 'Y') {
        const nextMin = Number((shape.minY + roundedDelta).toFixed(2))
        const nextMax = Number((shape.maxY + roundedDelta).toFixed(2))

        if (nextMin < COORDINATE_MIN || nextMax > COORDINATE_MAX) {
          return shape
        }

        return {
          ...shape,
          minY: nextMin,
          maxY: nextMax,
        }
      }

      const nextMin = Number((shape.minZ + roundedDelta).toFixed(2))
      const nextMax = Number((shape.maxZ + roundedDelta).toFixed(2))

      if (nextMin < COORDINATE_MIN || nextMax > COORDINATE_MAX) {
        return shape
      }

      return {
        ...shape,
        minZ: nextMin,
        maxZ: nextMax,
      }
    })

    const didMove = nextShapes.some((shape: CollisionShape, index: number) => shape !== activeProject.shapes[index])
    if (!didMove) return

    saveHistoryState(activeProject.id, activeProject.shapes)
    updateProject(activeProject.id, (project) => ({
      ...project,
      shapes: nextShapes,
    }))
  }

  const beginShapeInteraction = (id: string) => {
    if (!activeProject) return
    const snapshot = activeProject.shapes.map((shape) => ({ ...shape }))
    interactionRef.current = { projectId: activeProject.id, shapes: snapshot, working: snapshot.map((shape) => ({ ...shape })), shapeId: id, previewed: false }
  }

  const previewShapeBounds = (id: string, patch: Partial<Pick<CollisionShape, NumericCoordKey>>) => {
    const interaction = interactionRef.current
    if (!interaction || interaction.shapeId !== id) return
    interaction.previewed = true
    interaction.working = interaction.working.map((shape) => shape.id === id ? { ...shape, ...patch } : shape)
    updateProject(interaction.projectId, (project) => ({ ...project, shapes: project.shapes.map((shape) => shape.id === id ? { ...shape, ...patch } : shape) }))
  }

  const commitShapeInteraction = () => {
    const interaction = interactionRef.current
    interactionRef.current = null
    if (!interaction?.previewed) return
    const original = interaction.shapes.find((shape) => shape.id === interaction.shapeId)
    const current = interaction.working.find((shape) => shape.id === interaction.shapeId)
    if (!original || !current || (['minX', 'minY', 'minZ', 'maxX', 'maxY', 'maxZ'] as const).every((key) => original[key] === current[key])) return
    saveHistoryState(interaction.projectId, interaction.shapes)
  }

  const cancelShapeInteraction = () => {
    const interaction = interactionRef.current
    interactionRef.current = null
    if (!interaction?.previewed) return
    updateProject(interaction.projectId, (project) => ({ ...project, shapes: interaction.shapes.map((shape) => ({ ...shape })) }))
  }

  const setActiveSet = (nextSet: ShapeSet) => {
    cancelShapeInteraction()
    setSelectedShapeId('')
    setActiveSetState(nextSet)
  }

  const createNewProject = () => {
    const projectCount = storageState.projects.length
    if (projectCount >= MAX_PROJECTS) {
      setStatusMessage('Import aborted: This operation would exceed your maximum storage limit of 50 projects or 50 shapes per project.')
      return
    }

    cancelShapeInteraction()
    const newProject = createProject({ name: `Project ${projectCount + 1}` })
    setStorageState((prev) => normalizeState({ ...prev, activeProjectId: newProject.id, projects: [...prev.projects, newProject] }))
    setActiveProjectId(newProject.id)
    setActiveSetState('collision')
    setSelectedShapeId('')
  }

  const switchProject = (projectId: string) => {
    cancelShapeInteraction()
    setStorageState((prev) => normalizeState({ ...prev, activeProjectId: projectId, projects: prev.projects }))
    setActiveProjectId(projectId)
    setActiveSetState('collision')
    setSelectedShapeId('')
  }

  const deleteProject = (projectId: string) => {
    if (!storageState.projects.some((project) => project.id === projectId)) return
    cancelShapeInteraction()
    if (storageState.projects.length === 1) {
      setStorageState(createDefaultState())
      setActiveProjectId(null)
      setActiveSetState('collision')
      setSelectedShapeId('')
      return
    }

    const remainingProjects = storageState.projects.filter((project) => project.id !== projectId)
    const isDeletingActiveProject = effectiveActiveProjectId === projectId
    const nextActiveProjectId = isDeletingActiveProject ? (remainingProjects[0]?.id ?? null) : effectiveActiveProjectId
    setStorageState((prev) => normalizeState({ ...prev, activeProjectId: nextActiveProjectId, projects: remainingProjects }))
    setActiveProjectId(nextActiveProjectId)
    setActiveSetState('collision')
    setSelectedShapeId('')
  }

  const renameProject = (projectId: string, name: string) => {
    updateProject(projectId, (project) => ({ ...project, name }))
  }

  const exportBackup = () => {
    downloadBackup(normalizeState(storageState))
  }

  const clearStorage = () => {
    cancelShapeInteraction()
    window.localStorage.removeItem('cm-modding-tools:collision-builder-state')
    setStorageState(createDefaultState())
    setActiveProjectId(null)
    setActiveSetState('collision')
    setSelectedShapeId('')
    setHistoryMap({})
    setRedoMap({})
  }

  return {
    storageState,
    activeProjectId,
    effectiveActiveProjectId,
    activeProject,
    activeSet,
    setActiveSet,
    shapes,
    selectedShapeId,
    effectiveSelectedShapeId,
    selectedShape,
    setSelectedShapeId,
    copiedShape,
    setCopiedShape,
    history,
    redoStack,
    statusMessage,
    setStatusMessage,
    storageUsage,
    addNewShape,
    duplicateSelectedShape,
    removeShape,
    copyShapeToOtherSet,
    moveShapeToOtherSet,
    toggleVisibility,
    resetSelectedShape,
    getShapeSizeValue,
    updateShapeSize,
    updateShapeAttribute,
    moveShapeByDelta,
    beginShapeInteraction,
    previewShapeBounds,
    commitShapeInteraction,
    cancelShapeInteraction,
    handleUndo,
    handleRedo,
    clearActiveSetShapes,
    pasteCopiedShape,
    createNewProject,
    switchProject,
    deleteProject,
    renameProject,
    exportBackup,
    clearStorage,
    handleImport,
    copyShapeDimensions,
    copyToClipboard,
  }
}
