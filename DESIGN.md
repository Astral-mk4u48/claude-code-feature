# Visual Direction: Drafting Slate

## Overview
Claude Code Feature Enhancer is a developer utility for scoping a missing feature in an open-source repository, analyzing the repository manifest, generating tailored implementation files and unified git diffs, and exporting a ready-to-run Claude Code execution plan. The interface is styled like a precision technical workbench modeled after git diff viewers and drafting sheets.

## Palette (OKLCH with hex equivalents)
All neutral surfaces carry subtle cool-slate chroma (`0.004` to `0.014`) tinted toward hue `248` so grays stay cohesive with the single accent.

- **Page Canvas (`--color-canvas`)**: `oklch(98.2% 0.004 248)` (`#F8F9FA`) - primary background across the workbench.
- **Elevated Surface (`--color-surface`)**: `oklch(100% 0 0)` (`#FFFFFF`) - active editor, code canvas, and modal surfaces.
- **Recessed Well (`--color-well`)**: `oklch(95.6% 0.006 248)` (`#F1F3F6`) - code gutters, inactive tabs, and technical metadata strips.
- **Primary Ink (`--color-ink`)**: `oklch(19.5% 0.015 256)` (`#111827`) - primary labels, headings, and code symbols.
- **Muted Ink (`--color-ink-muted`)**: `oklch(48.5% 0.012 254)` (`#5B6472`) - helper descriptions, secondary tabs, and file line numbers.
- **Hairline Rule (`--color-rule`)**: `oklch(89.5% 0.008 248)` (`#DFE4EA`) - crisp 1px structural dividers and control borders.
- **Primary Accent (`--color-accent`)**: `oklch(41.5% 0.105 248)` (`#0F4C81`) - reserved strictly for primary CTAs (`Add Feature`, `Generate Code`), active tab indicators, and keyboard focus rings.
- **Semantic Status Tokens**: Restrained green (`oklch(43% 0.10 152)`), red (`oklch(48% 0.15 24)`), and amber (`oklch(52% 0.12 72)`) used strictly for unified diff lines (`+`/`-`) and validation diagnostics.

## Typography
- **UI & Headings**: `Plus Jakarta Sans` (400, 500, 600, 700). Hierarchy relies on weight and ink contrast rather than oversized headlines.
- **Code & Technical Metadata**: `JetBrains Mono` (400, 500) strictly for generated source code, unified git patches, file paths, CLI commands, and keyboard shortcut hints.

## Layout Concept
Left-aligned, full-width utilitarian split workbench (`max-w-[1360px]`, `min-h-[100svh]`). A slim 56px top bar anchors navigation, keyboard shortcuts, and `Add Feature`. Below it, the specification composer occupies the left column (42%) and the live code, unified diff, and Claude Code plan workbench commands the right column (58%) immediately above the fold. On viewports down to 390px, columns stack cleanly with zero horizontal overflow.

## Memorable Principle
The live split between the feature specification and the real-time unified git patch plus headless `claude -p` execution script is the single focal point. Everything surrounding the workspace stays quiet, separated by crisp 1px rules and strict 4px/8px spacing rather than nested boxes.

## Guardrails
- Reset default Tailwind color, radius, and shadow namespaces inside `src/styles/theme.css`.
- Spacing snaps to `4, 8, 12, 16, 24, 32px` with concentric nested corner radii (`10px` outer -> `6px` inner).
- Buttons keep `min-h-[40px]` tap targets and `whitespace-nowrap`.
- Icons come strictly from `@tabler/icons-react` at uniform `strokeWidth={1.5}` for functional actions only.
- Transitions run `150ms` to `200ms` with `ease-out`, triggered solely by user action, and disable cleanly under `prefers-reduced-motion`.
