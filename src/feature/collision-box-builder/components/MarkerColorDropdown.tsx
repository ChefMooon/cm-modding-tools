import { ChevronDown } from 'lucide-react'
import { Select } from 'radix-ui'

import { AnchoredSelectContent, AnchoredSelectItem } from '@/components/ui/anchored-menu'
import { cn } from '@/lib/utils'
import type { MarkerColor } from '../types/types'
import { MARKER_COLORS } from '../types/types'

interface MarkerColorDropdownProps {
  value: MarkerColor
  onChange: (value: MarkerColor) => void
}

const COLOR_SWATCHES: Record<MarkerColor, string> = {
  'Light Blue': '#60a5fa', Yellow: '#facc15', Orange: '#fb923c', Red: '#ef4444', Purple: '#a855f7',
  Blue: '#3b82f6', Green: '#22c55e', Lime: '#84cc16', Pink: '#ec4899', Silver: '#cbd5e1',
}

export function MarkerColorDropdown({ value, onChange }: MarkerColorDropdownProps) {
  return (
    <Select.Root value={value} onValueChange={(next) => onChange(next as MarkerColor)}>
      <Select.Trigger aria-label="Marker color" className="flex w-full items-center justify-between gap-2 rounded-md border border-border bg-background px-2.5 py-2 text-left text-xs text-foreground shadow-xs transition hover:bg-accent focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50">
        <span className="flex min-w-0 items-center gap-2">
          <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full border border-foreground/10" style={{ backgroundColor: COLOR_SWATCHES[value] }} />
          <Select.Value className="truncate" />
        </span>
        <Select.Icon><ChevronDown aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" /></Select.Icon>
      </Select.Trigger>
      <AnchoredSelectContent align="start" className="w-[var(--radix-select-trigger-width)] min-w-[min(220px,calc(100vw-1rem))]">
        {MARKER_COLORS.map((color) => (
          <AnchoredSelectItem key={color} value={color} className={cn('px-2.5 text-xs')}>
            <span className="flex min-w-0 items-center gap-2">
              <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full border border-foreground/10" style={{ backgroundColor: COLOR_SWATCHES[color] }} />
              <span className="truncate">{color}</span>
            </span>
          </AnchoredSelectItem>
        ))}
      </AnchoredSelectContent>
    </Select.Root>
  )
}
