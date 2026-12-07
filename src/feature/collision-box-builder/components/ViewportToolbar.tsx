import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Tooltip, TooltipContent, TooltipTrigger } from '../../../components/ui/tooltip'
import { cn } from '@/lib/utils'
import { ChevronLeft, ChevronRight, Compass, RotateCcw, Scaling } from 'lucide-react'

export type PreviewDirection = 'NORTH' | 'SOUTH' | 'EAST' | 'WEST'

interface ViewportToolbarProps {
  activeDirection: PreviewDirection
  showResizeHandles: boolean
  isOpen: boolean
  onDirectionChange: (dir: PreviewDirection) => void
  onResizeHandlesChange: (show: boolean) => void
  onToggle: () => void
}

const directionLabels: Record<PreviewDirection, string> = {
  NORTH: 'North',
  SOUTH: 'South',
  EAST: 'East',
  WEST: 'West',
}

export function ViewportToolbar({ activeDirection, showResizeHandles, isOpen, onDirectionChange, onResizeHandlesChange, onToggle }: ViewportToolbarProps) {
  const directions: PreviewDirection[] = ['NORTH', 'SOUTH', 'EAST', 'WEST']
  const [isPopoverOpen, setIsPopoverOpen] = useState(false)
  const effectivePopoverOpen = isOpen && isPopoverOpen

  const handleToggle = () => {
    if (isOpen) {
      setIsPopoverOpen(false)
    }
    onToggle()
  }

  return (
    <div
      className="pointer-events-none absolute left-2 top-2 z-10 flex flex-col gap-2"
      onPointerDown={(event) => event.stopPropagation()}
      onPointerMove={(event) => event.stopPropagation()}
      onPointerUp={(event) => event.stopPropagation()}
    >
      <div 
        className={cn(
          "pointer-events-auto flex flex-col rounded-xl border border-border bg-background/80 p-1.5 shadow-lg backdrop-blur-md transition-all duration-300",
          isOpen ? "gap-2" : "gap-0" // <-- Fixed: Removes the ghost gap when collapsed
        )}
      >
        <Tooltip disableHoverableContent>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-9 w-9 rounded-lg border border-border/40 text-muted-foreground hover:text-foreground"
              onClick={handleToggle}
              aria-label={isOpen ? 'Collapse toolbar' : 'Expand toolbar'}
              aria-expanded={isOpen}
              aria-controls="viewport-toolbar-controls"
            >
              {isOpen ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top" className="pointer-events-none">{isOpen ? 'Collapse toolbar' : 'Expand toolbar'}</TooltipContent>
        </Tooltip>

        <div
          id="viewport-toolbar-controls"
          aria-hidden={!isOpen}
          inert={!isOpen}
          className={cn(
            'relative z-20 flex flex-col gap-1.5 transition-all duration-300',
            isOpen ? 'max-h-56 overflow-visible opacity-100 visible' : 'max-h-0 overflow-hidden opacity-0 invisible pointer-events-none',
          )}
        >
          <Popover
            open={effectivePopoverOpen}
            onOpenChange={(open) => setIsPopoverOpen(isOpen ? open : false)}
          >
            <Tooltip disableHoverableContent>
              <TooltipTrigger asChild>
                <PopoverTrigger
                  type="button"
                  className={cn(
                    'flex h-9 w-9 items-center justify-center rounded-lg border border-border/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    activeDirection !== 'NORTH' ? 'bg-accent text-accent-foreground shadow-sm' : 'bg-background/90 text-foreground hover:bg-accent/80',
                  )}
                  aria-label="Change preview direction"
                  onClick={(event) => event.stopPropagation()}
                >
                  <Compass className="h-4 w-4" />
                </PopoverTrigger>
              </TooltipTrigger>
              <TooltipContent side="right" className="pointer-events-none">Change preview direction</TooltipContent>
            </Tooltip>
            <PopoverContent
              side="right"
              align="start"
              sideOffset={10}
              className="flex w-44 flex-col gap-1.5 rounded-xl border border-border bg-background/95 p-2 shadow-xl backdrop-blur-md"
            >
              <span className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Directional Preview
              </span>
              {directions.map((dir) => (
                <Button
                  key={dir}
                  type="button"
                  variant={activeDirection === dir ? 'secondary' : 'ghost'}
                  className="h-8 w-full justify-start text-xs font-medium"
                  onClick={() => {
                    onDirectionChange(dir)
                    setIsPopoverOpen(false)
                  }}
                >
                  <span className={cn('mr-2 h-2 w-2 rounded-full', activeDirection === dir ? 'bg-primary' : 'bg-transparent')} />
                  {directionLabels[dir]} {dir === 'NORTH' ? '(Base)' : null}
                </Button>
              ))}
              {activeDirection !== 'NORTH' ? (
                <Button
                  type="button"
                  variant="outline"
                  className="mt-1 h-7 w-full text-xs text-destructive hover:bg-destructive/10"
                  onClick={() => {
                    onDirectionChange('NORTH')
                    setIsPopoverOpen(false)
                  }}
                >
                  <RotateCcw className="mr-1.5 h-3 w-3" /> Reset View
                </Button>
              ) : null}
            </PopoverContent>
          </Popover>
          <Tooltip disableHoverableContent>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className={cn(
                  'h-9 w-9 rounded-lg border border-border/50',
                  showResizeHandles
                    ? 'border-foreground bg-foreground text-background hover:bg-foreground/90 hover:text-background dark:hover:bg-foreground/90'
                    : 'bg-background/90 text-foreground hover:bg-accent/80',
                )}
                aria-label="Resize handles"
                aria-pressed={showResizeHandles}
                onClick={() => onResizeHandlesChange(!showResizeHandles)}
              >
                <Scaling className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right" className="pointer-events-none">Resize handles: {showResizeHandles ? 'On' : 'Off'}</TooltipContent>
          </Tooltip>
        </div>
      </div>
    </div>
  )
}
