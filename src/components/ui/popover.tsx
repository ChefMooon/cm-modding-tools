import { useRef, type ComponentProps } from 'react'
import { Popover as PrimitivePopover } from 'radix-ui'
import { cn } from '@/lib/utils'

export function Popover(props: ComponentProps<typeof PrimitivePopover.Root>) {
  return <PrimitivePopover.Root {...props} />
}

export function PopoverTrigger(props: ComponentProps<typeof PrimitivePopover.Trigger>) {
  return <PrimitivePopover.Trigger {...props} />
}

type PopoverContentProps = ComponentProps<typeof PrimitivePopover.Content>

function getOutsideFocusTarget(target: EventTarget | null) {
  if (!(target instanceof Element)) return null
  return target.closest<HTMLElement>('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
}

export function PopoverContent({ className, side = 'bottom', align = 'center', sideOffset = 0, collisionPadding = 8, onInteractOutside, onCloseAutoFocus, ...props }: PopoverContentProps) {
  const outsidePointerTarget = useRef<HTMLElement | null>(null)

  return (
    <PrimitivePopover.Portal>
      <PrimitivePopover.Content
        side={side}
        align={align}
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        avoidCollisions
        onInteractOutside={(event) => {
          if (event.detail.originalEvent.type === 'pointerdown') {
            outsidePointerTarget.current = getOutsideFocusTarget(event.detail.originalEvent.target)
          }
          onInteractOutside?.(event)
        }}
        onCloseAutoFocus={(event) => {
          if (outsidePointerTarget.current) {
            event.preventDefault()
            outsidePointerTarget.current.focus({ preventScroll: true })
            outsidePointerTarget.current = null
          }
          onCloseAutoFocus?.(event)
        }}
        className={cn('z-50 max-h-[calc(100dvh-1rem)] max-w-[calc(100vw-1rem)] overflow-y-auto outline-none', className)}
        {...props}
      />
    </PrimitivePopover.Portal>
  )

  return typeof document !== 'undefined' ? createPortal(content, document.body) : null
}
