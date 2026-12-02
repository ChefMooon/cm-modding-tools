import { useRef, type ComponentProps } from 'react'
import { Check } from 'lucide-react'
import { DropdownMenu, Select } from 'radix-ui'

import { cn } from '@/lib/utils'

/** Shared portaled, viewport-aware surface for anchored menus. */
const surfaceClassName =
  'z-50 max-h-[var(--radix-dropdown-menu-content-available-height)] min-w-[min(var(--radix-dropdown-menu-trigger-width),calc(100vw-1rem))] max-w-[calc(100vw-1rem)] overflow-y-auto rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-lg outline-none'

function getOutsideFocusTarget(target: EventTarget | null) {
  if (!(target instanceof Element)) return null
  return target.closest<HTMLElement>('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
}

export function AnchoredMenuContent({ className, sideOffset = 4, collisionPadding = 8, onInteractOutside, onCloseAutoFocus, ...props }: ComponentProps<typeof DropdownMenu.Content>) {
  const outsidePointerTarget = useRef<HTMLElement | null>(null)
  return (
    <DropdownMenu.Portal>
      <DropdownMenu.Content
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
        className={cn(surfaceClassName, 'data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0', className)}
        {...props}
      />
    </DropdownMenu.Portal>
  )
}

export function AnchoredMenuItem({ className, children, ...props }: ComponentProps<typeof DropdownMenu.Item>) {
  return (
    <DropdownMenu.Item
      className={cn('flex min-h-9 w-full cursor-default select-none items-center justify-between gap-3 rounded-md px-2.5 py-2 text-left text-sm outline-none focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50', className)}
      {...props}
    >
      {children}
    </DropdownMenu.Item>
  )
}

export function AnchoredMenuCheck({ selected }: { selected: boolean }) {
  return selected ? <Check aria-hidden="true" className="size-3.5 shrink-0 text-primary" /> : null
}

export function AnchoredSelectContent({ className, children, position = 'popper', sideOffset = 4, collisionPadding = 8, onPointerDownOutside, onCloseAutoFocus, ...props }: ComponentProps<typeof Select.Content>) {
  const outsidePointerTarget = useRef<HTMLElement | null>(null)
  return (
    <Select.Portal>
      <Select.Content
        position={position}
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        avoidCollisions
        onPointerDownOutside={(event) => {
          outsidePointerTarget.current = getOutsideFocusTarget(event.detail.originalEvent.target)
          onPointerDownOutside?.(event)
        }}
        onCloseAutoFocus={(event) => {
          if (outsidePointerTarget.current) {
            event.preventDefault()
            outsidePointerTarget.current.focus({ preventScroll: true })
            outsidePointerTarget.current = null
          }
          onCloseAutoFocus?.(event)
        }}
        className={cn('z-[60] max-h-[var(--radix-select-content-available-height)] min-w-[min(var(--radix-select-trigger-width),calc(100vw-1rem))] max-w-[calc(100vw-1rem)] overflow-hidden rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-lg outline-none', className)}
        {...props}
      >
        <Select.Viewport className="max-h-[var(--radix-select-content-available-height)] overflow-y-auto">{children}</Select.Viewport>
      </Select.Content>
    </Select.Portal>
  )
}

export function AnchoredSelectItem({ className, children, ...props }: ComponentProps<typeof Select.Item>) {
  return (
    <Select.Item
      className={cn('relative flex min-h-8 w-full cursor-default select-none items-center rounded-md py-2 pl-2.5 pr-8 text-left text-sm outline-none focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50', className)}
      {...props}
    >
      <Select.ItemText>{children}</Select.ItemText>
      <Select.ItemIndicator className="absolute right-2.5 inline-flex items-center text-primary"><Check aria-hidden="true" className="size-3.5" /></Select.ItemIndicator>
    </Select.Item>
  )
}
