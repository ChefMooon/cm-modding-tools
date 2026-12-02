import { ChevronDown } from 'lucide-react'
import { Select } from 'radix-ui'

import { AnchoredSelectContent, AnchoredSelectItem } from '@/components/ui/anchored-menu'
import type { VoxelProject } from '../types/types'

interface ProjectSwitcherDropdownProps {
  activeProjectId: string | null
  projects: VoxelProject[]
  onProjectChange: (projectId: string) => void
}

export function ProjectSwitcherDropdown({ activeProjectId, projects, onProjectChange }: ProjectSwitcherDropdownProps) {
  const selectedProject = projects.find((project) => project.id === activeProjectId)
  const value = selectedProject?.id ?? ''

  return (
    <div className="relative z-0 min-w-0 flex-1">
    <Select.Root value={value} onValueChange={onProjectChange}>
      <Select.Trigger
        aria-label="Project"
        aria-labelledby="project-switcher-label"
        className="flex h-9 w-full min-w-0 max-w-full items-center justify-between gap-2 rounded-md border border-input bg-background px-3 py-2 text-left text-sm font-medium text-foreground shadow-xs transition hover:bg-accent/50 focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <Select.Value placeholder="Select project" className="truncate">{selectedProject?.name}</Select.Value>
        <Select.Icon><ChevronDown aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" /></Select.Icon>
      </Select.Trigger>
      <AnchoredSelectContent align="start" className="w-[var(--radix-select-trigger-width)] max-w-[calc(100vw-1rem)]">
        {projects.length ? projects.map((project) => (
          <AnchoredSelectItem key={project.id} value={project.id}>
            <span className="block truncate">{project.name}</span>
          </AnchoredSelectItem>
        )) : <div aria-disabled="true" className="px-2.5 py-2 text-sm text-muted-foreground">No projects available</div>}
      </AnchoredSelectContent>
    </Select.Root>
    </div>
  )
}
