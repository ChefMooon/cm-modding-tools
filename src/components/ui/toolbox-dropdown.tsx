import { Check, ChevronDown } from 'lucide-react'
import { Link, useLocation } from '@tanstack/react-router'
import { DropdownMenu } from 'radix-ui'

import { AnchoredMenuContent, AnchoredMenuItem } from './anchored-menu'
import { cn } from '@/lib/utils'

const TOOLBOX_ITEMS = [{ id: 'collision-box-builder', label: 'Collision Box Builder', to: '/collision-box-builder' as const }]

export function ToolboxDropdown() {
  const location = useLocation()
  const active = TOOLBOX_ITEMS.some((item) => item.to === location.pathname)

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          aria-label="Toolbox"
          className={cn('inline-flex min-w-[8.5rem] items-center justify-between gap-2 rounded-full border border-border bg-background px-3 py-1.5 text-sm font-medium text-foreground transition hover:bg-muted focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50', active && 'border-primary/40')}
        >
          <span className="truncate">Toolbox</span>
          <ChevronDown aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
        </button>
      </DropdownMenu.Trigger>
      <AnchoredMenuContent align="start" className="min-w-[min(14rem,calc(100vw-1rem))]">
        <DropdownMenu.Label className="px-2.5 py-1.5 text-xs font-medium text-muted-foreground">Toolbox</DropdownMenu.Label>
        {TOOLBOX_ITEMS.map((item) => {
          const selected = item.to === location.pathname
          return (
            <AnchoredMenuItem key={item.id} asChild className={selected ? 'bg-accent text-accent-foreground' : undefined}>
              <Link to={item.to} aria-current={selected ? 'page' : undefined}>
                <span className="truncate font-medium">{item.label}</span>
                {selected ? <Check aria-label="Current page" className="size-3.5 shrink-0 text-primary" /> : null}
              </Link>
            </AnchoredMenuItem>
          )
        })}
      </AnchoredMenuContent>
    </DropdownMenu.Root>
  )
}
