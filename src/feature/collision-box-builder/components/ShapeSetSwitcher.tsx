import { Box, Eye, EyeOff, SquareDashed } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipTrigger } from '../../../components/ui/tooltip'
import type { ShapeSet } from '../types/types'

interface ShapeSetSwitcherProps {
  activeSet: ShapeSet
  collisionCount: number
  selectionCount: number
  setVisibility: Record<ShapeSet, boolean>
  onSelectSet: (set: ShapeSet) => void
  onToggleSetVisibility: (set: ShapeSet) => void
}

export function ShapeSetSwitcher({
  activeSet,
  collisionCount,
  selectionCount,
  setVisibility,
  onSelectSet,
  onToggleSetVisibility,
}: ShapeSetSwitcherProps) {
  const sets: Array<{ id: ShapeSet; label: string; count: number; Icon: typeof Box }> = [
    { id: 'collision', label: 'Collision', count: collisionCount, Icon: Box },
    { id: 'selection', label: 'Selection', count: selectionCount, Icon: SquareDashed },
  ]

  return (
    <div className="grid grid-cols-2 gap-1">
      {sets.map(({ id, label, count, Icon }) => {
        const isActive = activeSet === id
        const isHidden = !setVisibility[id]
        const eyeLabel = isHidden ? `Show ${id} shapes` : `Hide ${id} shapes`

        return (
          <div key={id} className="flex min-w-0 items-center gap-1">
            <button
              type="button"
              aria-pressed={isActive}
              onClick={() => onSelectSet(id)}
              className={`flex h-8 min-w-0 flex-1 cursor-pointer items-center justify-between gap-1 rounded border px-1.5 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                isActive
                  ? 'border-foreground bg-foreground text-background'
                  : 'border-border bg-background text-foreground hover:bg-accent'
              }`}
            >
              <span className="flex min-w-0 items-center gap-1.5">
                <Icon size={13} className="shrink-0" aria-hidden="true" />
                <span className="truncate">{label}</span>
              </span>
              <span className="min-w-[2ch] shrink-0 text-right text-[11px] tabular-nums">{count}</span>
            </button>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-pressed={isHidden}
                  aria-label={eyeLabel}
                  onClick={() => onToggleSetVisibility(id)}
                  className={`flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded border border-border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    isHidden
                      ? 'bg-muted text-foreground'
                      : 'bg-background text-muted-foreground hover:bg-accent hover:text-foreground'
                  }`}
                >
                  {isHidden ? <EyeOff size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />}
                </button>
              </TooltipTrigger>
              <TooltipContent side="top">{eyeLabel}</TooltipContent>
            </Tooltip>
          </div>
        )
      })}
    </div>
  )
}
