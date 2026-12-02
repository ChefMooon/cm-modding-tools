import { AlertTriangle } from 'lucide-react'
import { useRef, type ReactNode } from 'react'
import { Button } from './button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './dialog'

interface ConfirmationDialogProps {
  isOpen: boolean
  title: string
  description: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  confirmVariant?: React.ComponentProps<typeof Button>['variant']
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmationDialog({
  isOpen,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  confirmVariant = 'destructive',
  onConfirm,
  onCancel,
}: ConfirmationDialogProps) {
  const cancelButtonRef = useRef<HTMLButtonElement>(null)
  const invokingElementRef = useRef<HTMLElement | null>(null)

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onCancel() }}>
      <DialogContent
        className="z-[71]"
        overlayClassName="z-[70]"
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          invokingElementRef.current = document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null
          cancelButtonRef.current?.focus({ preventScroll: true })
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          const invokingElement = invokingElementRef.current
          invokingElementRef.current = null

          if (invokingElement?.isConnected) {
            invokingElement.focus({ preventScroll: true })
          } else {
            const parentDialog = Array.from(document.querySelectorAll<HTMLElement>('[data-radix-dialog-content]'))
              .find((content) => content !== event.currentTarget && content.dataset.state !== 'closed')
            if (parentDialog) parentDialog.focus({ preventScroll: true })
            else document.body.focus({ preventScroll: true })
          }
        }}
      >
        <div className="flex gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="min-w-0 space-y-2">
            <DialogTitle className="text-base font-semibold text-foreground">{title}</DialogTitle>
            <DialogDescription asChild>
              <div className="text-sm leading-6 text-muted-foreground">{description}</div>
            </DialogDescription>
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <Button ref={cancelButtonRef} type="button" variant="outline" size="sm" onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button type="button" variant={confirmVariant} size="sm" onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
