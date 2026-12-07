# Button and panel styles specification

Use a common set of control and surface roles across creator and player tools. This proposal defines the roles and interaction requirements for the redesign. The redesign sets the final palette, typography, spacing, and corner radii.

## Buttons

Use the existing `Button` in `src/components/ui/button.tsx` as the styling entry point. Use a native button for actions and a link for navigation, with shared styling where a link needs button treatment.

| Role | Existing variant | Use |
| --- | --- | --- |
| Primary | `default` | The principal action in a panel or dialog, such as saving changes |
| Secondary | `secondary` or `outline` | Supporting actions. Use outline where a visible boundary helps users locate the control |
| Quiet | `ghost` | Toolbar actions and compact controls, such as undo, copy, and close |
| Destructive | `destructive` | Explicit destructive actions. Use a text label in confirmation dialogs |
| Inline navigation | `link` | Navigation within text or supporting content |

- Start with the existing 36px default and 32px compact sizes. Reserve 24px controls for dense groups where targets and spacing remain usable. Prefer larger targets for touch-heavy surfaces. Keep icon buttons square and keep their geometry stable when state changes.
- Use Lucide icons for familiar compact actions. Give icon-only buttons accessible names and tooltips that appear on hover and keyboard focus. Use visible text for primary, ambiguous, and destructive confirmation actions.
- Specify rest, hover, pressed, keyboard focus, disabled, expanded, and selected states where applicable. Pair selected styling with the appropriate semantic state. Use native disabled behavior for unavailable button actions. Keep loading labels or indicators inside the same footprint and announce meaningful asynchronous results.
- Use the existing foreground, primary, secondary, muted, destructive, border, and ring roles. Verify visible focus, readable text, and distinct interaction states in light and dark themes. Preserve focus visibility in forced colors and honor reduced motion.

## Panels

Use the existing surface utilities and theme roles in `src/index.css` as the starting point. Apply these roles to both editor and player surfaces during the redesign.

| Role | Existing foundation | Use |
| --- | --- | --- |
| Standard | `--app-surface` and `--app-border` | A tool's main content group, inputs, or results |
| Muted | `--app-surface-muted` | Supporting sections and inset groups where a tone change helps scanning |
| Raised | `--app-surface-raised` | Surfaces that need stronger separation from their surroundings |

- Prefer one surface around related content. Use spacing and dividers between subsections. Use shared header, body, and footer layout only where multiple consumers need the same structure.
- Use headings for named content groups and keep their levels consistent with the page outline. Use a landmark only when the region warrants one. Keep actions near the content they affect.
- At narrow widths, let controls wrap or stack in reading order. Keep long labels, numeric values, and output usable. Tool-specific canvases and code output may manage their own scrolling.
- Keep empty, pending, and error states in the associated content area. Give actionable errors a recovery action or instruction and preserve user input when possible.

## Redesign acceptance

- Review representative controls and panels in the Collision Box Builder and a player tool when available. Verify both compact and standard layouts and check both themes.
- At narrow and wide widths, verify labels, actions, and focus indicators stay visible and reachable. Exercise keyboard navigation, tooltips, disabled and selected states, reduced motion, and forced colors.
- Use the shared button and surface roles for repeated patterns. Document any tool-specific visual needs alongside the affected surface.
