import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, ChevronUp, Copy, Info } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipTrigger } from '../../../components/ui/tooltip'
import { generateJavaOutput, getSetRedundancyWarnings, type OutputFlavor } from '../lib/javaOutput'
import type { CollisionShape } from '../types/types'

interface JavaCodeGeneratorProps {
  shapes: CollisionShape[]
  copyToClipboard: (text: string) => Promise<void>
}

export function JavaCodeGenerator({ shapes, copyToClipboard }: JavaCodeGeneratorProps) {
  const [includeElementComments, setIncludeElementComments] = useState(true)
  const [outputFlavor, setOutputFlavor] = useState<OutputFlavor>('standard')
  const [shapeVariableName, setShapeVariableName] = useState('')
  const [showOutputOptions, setShowOutputOptions] = useState(false)
  const [copiedActionId, setCopiedActionId] = useState<string | null>(null)
  const resetCopyTimeoutRef = useRef<number | null>(null)

  const output = useMemo(
    () => generateJavaOutput(shapes, {
      variableName: shapeVariableName,
      includeElementComments,
      outputFlavor,
    }),
    [includeElementComments, outputFlavor, shapeVariableName, shapes],
  )

  const redundancyWarnings = useMemo(() => getSetRedundancyWarnings(shapes), [shapes])
  const helperNamesText = output.constants.map((constant) => constant.name).join(', ')

  const handleCopyValue = useCallback(async (text: string, actionId: string) => {
    try {
      await copyToClipboard(text)
      setCopiedActionId(actionId)

      if (resetCopyTimeoutRef.current !== null) {
        window.clearTimeout(resetCopyTimeoutRef.current)
      }

      resetCopyTimeoutRef.current = window.setTimeout(() => {
        setCopiedActionId((current) => current === actionId ? null : current)
      }, 1400)
    } catch {
      setCopiedActionId(null)
    }
  }, [copyToClipboard])

  useEffect(() => {
    return () => {
      if (resetCopyTimeoutRef.current !== null) {
        window.clearTimeout(resetCopyTimeoutRef.current)
      }
    }
  }, [])

  const copyAllButton = (
    <Tooltip disableHoverableContent>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={() => { void handleCopyValue(output.allCode, 'all-snippet') }}
          className={`flex min-w-[86px] shrink-0 items-center justify-center rounded border border-border/70 px-2 py-1 text-[10px] font-medium transition-[transform,background-color,border-color,color,box-shadow,opacity] duration-200 ease-out active:scale-[0.96] ${copiedActionId === 'all-snippet' ? 'bg-emerald-600 text-white shadow-sm' : 'bg-foreground/10 text-foreground hover:bg-foreground/20'}`}
        >
          {copiedActionId === 'all-snippet' ? <Check className="mr-1 inline h-3 w-3 shrink-0" /> : <Copy className="mr-1 inline h-3 w-3 shrink-0" />}
          <span className="whitespace-nowrap">{copiedActionId === 'all-snippet' ? 'Copied' : 'Copy All'}</span>
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" className="pointer-events-none">{copiedActionId === 'all-snippet' ? 'Copied entire snippet' : 'Copy entire snippet'}</TooltipContent>
    </Tooltip>
  )

  const renderRows = (rows: typeof output.constants[number]['rows'], blockKey: string) => (
    <div className="overflow-x-auto border-t border-border bg-muted/40 p-2 font-mono text-[11px] text-amber-600 sm:text-xs">
      {rows.map((row, index) => {
        const actionId = `${blockKey}-shape-${index}`
        return (
          <div key={`snippet-row-${blockKey}-${index}`} className="flex min-h-[1.25rem] items-center justify-between gap-2">
            <span className="min-w-0 whitespace-pre-wrap break-words">{row.content}</span>
            {row.copyValue !== undefined ? (
              <Tooltip disableHoverableContent>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label={`Copy element values for row ${index + 1}`}
                    onClick={() => { if (row.copyValue !== undefined) { void handleCopyValue(row.copyValue, actionId) } }}
                    className={`flex-shrink-0 rounded border border-border/70 px-2 py-1 text-[10px] font-medium transition-[transform,background-color,border-color,color,box-shadow,opacity] duration-200 ease-out active:scale-[0.96] ${copiedActionId === actionId ? 'bg-emerald-600 text-white shadow-sm' : 'bg-foreground/10 text-foreground hover:bg-foreground/20'}`}
                  >
                    {copiedActionId === actionId ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  </button>
                </TooltipTrigger>
                <TooltipContent side="top" className="pointer-events-none">{copiedActionId === actionId ? 'Copied element values' : 'Copy element values'}</TooltipContent>
              </Tooltip>
            ) : null}
          </div>
        )
      })}
    </div>
  )

  return (
    <div className="min-w-0 rounded-xl border border-border bg-muted p-3 space-y-3">
      <div className="space-y-3 rounded border border-border bg-background/70 p-2.5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h3 className="text-xs font-medium text-muted-foreground">Java Code Output</h3>
            <p className="text-[10px] text-muted-foreground">Generate clean, copy-ready registration code for your current shape set.</p>
          </div>
          <Tooltip disableHoverableContent>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={() => setShowOutputOptions((current) => !current)}
                aria-expanded={showOutputOptions}
                className="flex items-center gap-1.5 rounded border border-border bg-background px-2.5 py-1.5 text-[11px] font-medium text-foreground transition hover:bg-muted"
              >
                {showOutputOptions ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                {showOutputOptions ? 'Hide options' : 'Show options'}
              </button>
            </TooltipTrigger>
            <TooltipContent side="top" className="pointer-events-none">{showOutputOptions ? 'Hide output options' : 'Show output options'}</TooltipContent>
          </Tooltip>
        </div>

        {showOutputOptions ? (
          <div className="space-y-2 rounded border border-border/70 bg-muted/40 p-2">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <label className="flex items-center gap-2 rounded border border-border bg-background px-2 py-1 text-[11px] text-foreground">
                <input
                  type="checkbox"
                  checked={includeElementComments}
                  onChange={(event) => setIncludeElementComments(event.target.checked)}
                  className="h-3.5 w-3.5 rounded border-border accent-foreground"
                />
                <span>Include Element Comments</span>
              </label>
              <select
                value={outputFlavor}
                onChange={(event) => setOutputFlavor(event.target.value as OutputFlavor)}
                className="rounded border border-border bg-background px-2 py-1 text-[11px] text-foreground"
              >
                <option value="standard">Standard (Block.box)</option>
                <option value="absolute">Absolute Doubles (Shapes.box)</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-muted-foreground">
                Name prefix
                <input
                  type="text"
                  value={shapeVariableName}
                  onChange={(event) => setShapeVariableName(event.target.value)}
                  className="mt-1 w-full rounded border border-border bg-background px-2 py-1 font-mono text-[11px] text-foreground"
                  placeholder="SHAPE"
                />
              </label>
              <p className="break-words [overflow-wrap:anywhere] font-mono text-[10px] text-muted-foreground">{helperNamesText}</p>
            </div>
          </div>
        ) : null}
      </div>

      {output.note ? (
        <div className="flex items-start gap-2 rounded border border-border bg-muted/60 p-2 text-[11px] text-muted-foreground">
          <Info size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>{output.note}</span>
        </div>
      ) : null}

      {redundancyWarnings.length > 0 ? (
        <div className="rounded border border-amber-500/40 bg-amber-500/10 p-2 text-[11px] text-amber-700">
          <div className="font-medium">Structural warning</div>
          <ul className="mt-1 list-disc space-y-1 pl-4">
            {redundancyWarnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {output.constants.length === 1 ? (
        <div className="overflow-hidden rounded border border-border bg-background">
          <div className="flex items-center justify-between gap-2 border-b border-border bg-muted/50 px-2 py-1.5">
            <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Code Snippet</span>
            {copyAllButton}
          </div>
          {renderRows(output.constants[0]!.rows, output.constants[0]!.key)}
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Code Snippet</span>
            {copyAllButton}
          </div>
          {output.constants.map((constant) => {
            const copyActionId = `copy-${constant.key}`
            const isCopied = copiedActionId === copyActionId

            return (
              <div key={constant.key} className="overflow-hidden rounded border border-border bg-background">
                <div className="flex items-center justify-between gap-2 border-b border-border bg-muted/50 px-2 py-1.5">
                  <span className="min-w-0 truncate font-mono text-[11px] font-medium text-foreground" title={constant.name}>
                    {constant.name}
                  </span>
                  <Tooltip disableHoverableContent>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        aria-label={isCopied ? `Copied ${constant.name}` : `Copy ${constant.name}`}
                        onClick={() => { void handleCopyValue(constant.code, copyActionId) }}
                        className={`flex min-w-[86px] shrink-0 items-center justify-center rounded border border-border/70 px-2 py-1 text-[10px] font-medium transition-[transform,background-color,border-color,color,box-shadow,opacity] duration-200 ease-out active:scale-[0.96] ${isCopied ? 'bg-emerald-600 text-white shadow-sm' : 'bg-foreground/10 text-foreground hover:bg-foreground/20'}`}
                      >
                        {isCopied ? <Check className="mr-1 inline h-3 w-3 shrink-0" /> : <Copy className="mr-1 inline h-3 w-3 shrink-0" />}
                        <span className="whitespace-nowrap">{isCopied ? 'Copied' : 'Copy'}</span>
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="top" className="pointer-events-none">{isCopied ? `Copied ${constant.name}` : `Copy ${constant.name}`}</TooltipContent>
                  </Tooltip>
                </div>
                {renderRows(constant.rows, constant.key)}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
