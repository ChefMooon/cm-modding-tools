# Design Guide

CM Modding Tools provides compact browser tools for Minecraft Java Edition modders working in the middle of a task. This guide captures the current interface foundation and shared requirements. The visual direction is provisional and can be refined in a future design pass.

## Visual foundation

- Use the existing light, dark, and system theme options. Shared color roles, surfaces, and typography are defined in [src/index.css](../src/index.css); the current typeface is Inter.
- Favor subtle emphasis, restrained decoration, and the app's existing backgrounds, borders, and accent colors.
- Reuse the shared primitives in [src/components/ui](../src/components/ui) and follow nearby patterns when adding controls.

## Layout and interaction

- Keep panels compact and spacing consistent while allowing enough room for touch and focus targets. Layouts and long labels should reflow, wrap, or truncate gracefully on narrower screens.
- Keep controls stable in size when their values change to avoid layout shifts.
- Make hover, focus, selected, disabled, and inactive states clear and legible.
- Dropdowns and pickers should be anchored to their triggers, indicate the selected option, support pointer and keyboard use, provide arrow-key navigation, and restore focus to the trigger when closed. Follow existing controls for their compact layout and styling.

## Accessibility

- Give interactive controls clear labels and appropriate semantics, with visible keyboard focus.
- Make options and states understandable to screen readers, and do not rely on color alone to communicate state.
- These are design requirements; they do not imply that the current interface has received a complete accessibility audit.
