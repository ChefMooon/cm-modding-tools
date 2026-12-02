import { Dialog as PrimitiveDialog } from 'radix-ui'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

export function Dialog(props: ComponentProps<typeof PrimitiveDialog.Root>) {
  return <PrimitiveDialog.Root {...props} />
}

export function DialogTrigger(props: ComponentProps<typeof PrimitiveDialog.Trigger>) {
  return <PrimitiveDialog.Trigger {...props} />
}

export function DialogPortal(props: ComponentProps<typeof PrimitiveDialog.Portal>) {
  return <PrimitiveDialog.Portal {...props} />
}

export function DialogOverlay({ className, ...props }: ComponentProps<typeof PrimitiveDialog.Overlay>) {
  return <PrimitiveDialog.Overlay className={cn('fixed inset-0 z-[60] bg-background/80 backdrop-blur-sm', className)} {...props} />
}

type DialogContentProps = ComponentProps<typeof PrimitiveDialog.Content> & { overlayClassName?: string }

export function DialogContent({ className, overlayClassName, onOpenAutoFocus, ...props }: DialogContentProps) {
  return (
    <DialogPortal>
      <DialogOverlay className={overlayClassName} />
      <PrimitiveDialog.Content
        onOpenAutoFocus={onOpenAutoFocus}
        className={cn('fixed left-1/2 top-1/2 z-[61] max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-border bg-card p-5 text-card-foreground shadow-2xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background', className)}
        {...props}
      />
    </DialogPortal>
  )
}

export function DialogTitle(props: ComponentProps<typeof PrimitiveDialog.Title>) {
  return <PrimitiveDialog.Title {...props} />
}

export function DialogDescription(props: ComponentProps<typeof PrimitiveDialog.Description>) {
  return <PrimitiveDialog.Description {...props} />
}

export function DialogClose(props: ComponentProps<typeof PrimitiveDialog.Close>) {
  return <PrimitiveDialog.Close {...props} />
}
