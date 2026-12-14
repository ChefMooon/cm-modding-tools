import { ArrowRightLeft, Copy, Ellipsis, Eye, EyeOff, Plus, Trash2 } from 'lucide-react'
import { DropdownMenu } from 'radix-ui'
import { AnchoredMenuContent, AnchoredMenuItem } from '../../../components/ui/anchored-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '../../../components/ui/tooltip'
import { otherSet } from '../lib/shapeSets'
import type { CollisionShape, ShapeSet } from '../types/types'
import { ShapeSetSwitcher } from './ShapeSetSwitcher'

interface ShapesListSidebarProps {
  shapes: CollisionShape[]
  activeSet: ShapeSet
  collisionCount: number
  selectionCount: number
  setVisibility: Record<ShapeSet, boolean>
  isAtShapeLimit: boolean
  selectedShapeId: string
  onSelectShape: (shapeId: string) => void
  onSelectSet: (set: ShapeSet) => void
  onToggleSetVisibility: (set: ShapeSet) => void
  onAddShape: () => void
  onClearShapes: () => void
  onRemoveShape: (shapeId: string) => void
  onToggleVisibility: (shapeId: string) => void
  onCopyShapeDimensions: (shape: CollisionShape) => void | Promise<void>
  onCopyShapeToOtherSet: (shapeId: string) => void
  onMoveShapeToOtherSet: (shapeId: string) => void
}

function getMarkerColor(shape: CollisionShape) {
  switch (shape.markerColor) {
    case 'Light Blue':
      return '#60a5fa'
    case 'Yellow':
      return '#facc15'
    case 'Orange':
      return '#fb923c'
    case 'Red':
      return '#f87171'
    case 'Purple':
      return '#a78bfa'
    case 'Blue':
      return '#3b82f6'
    case 'Green':
      return '#34d399'
    case 'Lime':
      return '#a3e635'
    case 'Pink':
      return '#f472b6'
    default:
      return '#cbd5e1'
  }
}

export function ShapesListSidebar({
  shapes,
  activeSet,
  collisionCount,
  selectionCount,
  setVisibility,
  isAtShapeLimit,
  selectedShapeId,
  onSelectShape,
  onSelectSet,
  onToggleSetVisibility,
  onAddShape,
  onClearShapes,
  onRemoveShape,
  onToggleVisibility,
  onCopyShapeDimensions,
  onCopyShapeToOtherSet,
  onMoveShapeToOtherSet,
}: ShapesListSidebarProps) {
  const targetSet = otherSet(activeSet)
  const heading = activeSet === 'collision' ? 'Collision shapes' : 'Selection shapes'
  const copyLabel = isAtShapeLimit
    ? `Copy to ${targetSet} set (50-shape limit)`
    : `Copy to ${targetSet} set`
  const moveLabel = `Move to ${targetSet} set`

  const emptyMessage = collisionCount === 0 && selectionCount === 0
    ? 'No shapes yet.'
    : activeSet === 'selection'
      ? 'No selection shapes. Selection reuses the collision shape.'
      : 'No collision shapes. The block can be clicked but walked through.'

  return (
    <div className="space-y-2 rounded-xl border border-border bg-card p-2.5">
      <ShapeSetSwitcher
        activeSet={activeSet}
        collisionCount={collisionCount}
        selectionCount={selectionCount}
        setVisibility={setVisibility}
        onSelectSet={onSelectSet}
        onToggleSetVisibility={onToggleSetVisibility}
      />
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between lg:flex-col lg:items-stretch">
        <h2 className="min-w-0 truncate whitespace-nowrap text-xs font-medium uppercase tracking-wider text-muted-foreground">{heading}</h2>
        <div className="relative z-0 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onClearShapes}
            disabled={shapes.length === 0}
            className="flex cursor-pointer items-center justify-center gap-1 rounded border border-border bg-background px-2 py-1 text-xs font-medium text-foreground transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Trash2 size={13} /> Clear Shapes
          </button>
          <button
            type="button"
            onClick={onAddShape}
            className="flex cursor-pointer items-center justify-center gap-1 rounded bg-foreground px-2 py-1 text-xs font-medium text-background transition hover:opacity-90"
          >
            <Plus size={13} /> Add Shape
          </button>
        </div>
      </div>
      <div className="max-h-[220px] space-y-1 overflow-y-auto sm:max-h-[180px]">
        {shapes.length === 0 ? (
          <p className="px-1 py-2 text-xs text-muted-foreground">{emptyMessage}</p>
        ) : null}
        {shapes.map((shape) => (
          <div
            key={shape.id}
            onClick={() => onSelectShape(shape.id)}
            className={`flex items-center justify-between rounded border px-2.5 py-1.5 text-xs transition ${selectedShapeId === shape.id ? 'border-border bg-muted text-foreground' : 'border-transparent bg-transparent text-muted-foreground hover:border-border'}`}
          >
            <div className="flex min-w-0 items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: getMarkerColor(shape) }} />
              <span className="truncate font-mono">{shape.name || 'unnamed'}</span>
            </div>
            <div className="flex items-center gap-0.5" onClick={(event) => event.stopPropagation()}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => { void onCopyShapeDimensions(shape) }}
                    className="cursor-pointer p-1 text-muted-foreground hover:text-foreground"
                    aria-label={`Copy dimensions for ${shape.name || 'unnamed'}`}
                  >
                    <Copy size={13} />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="top">Copy dimensions</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => onToggleVisibility(shape.id)}
                    className="cursor-pointer p-1 text-muted-foreground hover:text-foreground"
                    aria-label={shape.visible ? `Hide ${shape.name || 'unnamed'}` : `Show ${shape.name || 'unnamed'}`}
                  >
                    {shape.visible ? <Eye size={13} /> : <EyeOff size={13} />}
                  </button>
                </TooltipTrigger>
                <TooltipContent side="top">{shape.visible ? 'Hide shape' : 'Show shape'}</TooltipContent>
              </Tooltip>
              <DropdownMenu.Root>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <DropdownMenu.Trigger asChild>
                      <button
                        type="button"
                        className="cursor-pointer p-1 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        aria-label={`More actions for ${shape.name || 'unnamed'}`}
                      >
                        <Ellipsis size={13} aria-hidden="true" />
                      </button>
                    </DropdownMenu.Trigger>
                  </TooltipTrigger>
                  <TooltipContent side="top">More actions</TooltipContent>
                </Tooltip>
                <AnchoredMenuContent align="end">
                  <AnchoredMenuItem
                    disabled={isAtShapeLimit}
                    onSelect={() => onCopyShapeToOtherSet(shape.id)}
                  >
                    <span className="flex items-center gap-2">
                      <Copy size={14} aria-hidden="true" />
                      <span>{copyLabel}</span>
                    </span>
                  </AnchoredMenuItem>
                  <AnchoredMenuItem
                    onSelect={() => onMoveShapeToOtherSet(shape.id)}
                  >
                    <span className="flex items-center gap-2">
                      <ArrowRightLeft size={14} aria-hidden="true" />
                      <span>{moveLabel}</span>
                    </span>
                  </AnchoredMenuItem>
                </AnchoredMenuContent>
              </DropdownMenu.Root>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => onRemoveShape(shape.id)}
                    className="cursor-pointer p-1 text-muted-foreground hover:text-red-500"
                    aria-label={`Remove ${shape.name || 'unnamed'}`}
                  >
                    <Trash2 size={13} />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="top">Remove shape</TooltipContent>
              </Tooltip>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
