import { Tooltip as PrimitiveTooltip } from 'radix-ui'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

export function TooltipProvider(props: ComponentProps<typeof PrimitiveTooltip.Provider>) {
  return <PrimitiveTooltip.Provider {...props} />
}

export function Tooltip(props: ComponentProps<typeof PrimitiveTooltip.Root>) {
  return <PrimitiveTooltip.Root {...props} />
}

export function TooltipTrigger(props: ComponentProps<typeof PrimitiveTooltip.Trigger>) {
  return <PrimitiveTooltip.Trigger {...props} />
}

export function TooltipContent({ className, sideOffset = 4, ...props }: ComponentProps<typeof PrimitiveTooltip.Content>) {
  return (
    <PrimitiveTooltip.Portal>
      <PrimitiveTooltip.Content sideOffset={sideOffset} className={cn('z-[80] rounded border border-border bg-popover px-2 py-1 text-xs text-popover-foreground shadow-md', className)} {...props} />
    </PrimitiveTooltip.Portal>
  )
}
