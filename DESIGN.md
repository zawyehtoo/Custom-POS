---
name: RetailPOS
description: Point of sale and back office for retail shops
colors:
  ink: "oklch(0.205 0 0)"
  ink-foreground: "oklch(0.985 0 0)"
  text: "oklch(0.145 0 0)"
  text-muted: "oklch(0.556 0 0)"
  paper: "oklch(1 0 0)"
  canvas: "oklch(0.97 0 0)"
  border: "oklch(0.922 0 0)"
  ring: "oklch(0.708 0 0)"
  destructive: "oklch(0.577 0.245 27.325)"
  positive: "oklch(52.7% 0.154 150.069)"
  positive-soft: "oklch(98.2% 0.018 155.826)"
  positive-dot: "oklch(62.7% 0.194 149.214)"
  positive-border: "oklch(87.1% 0.15 154.449)"
  caution: "oklch(55.5% 0.163 48.998)"
  caution-soft: "oklch(98.7% 0.022 95.277)"
typography:
  display:
    fontFamily: "Noto Sans, Noto Sans Myanmar, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 700
    lineHeight: 1.1
    fontFeature: "tnum"
  headline:
    fontFamily: "Noto Sans, Noto Sans Myanmar, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.333
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Noto Sans, Noto Sans Myanmar, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1
  body:
    fontFamily: "Noto Sans, Noto Sans Myanmar, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.43
  label:
    fontFamily: "Noto Sans, Noto Sans Myanmar, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.33
  code:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, Liberation Mono, monospace"
    fontSize: "0.75rem"
    fontWeight: 400
rounded:
  sm: "6px"
  md: "8px"
  lg: "10px"
  xl: "14px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.ink-foreground}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "36px"
  button-outline:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.text}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "36px"
  button-ghost:
    textColor: "{colors.text}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "36px"
  button-destructive:
    backgroundColor: "{colors.destructive}"
    textColor: "{colors.paper}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "36px"
  button-pos-pay:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.ink-foreground}"
    rounded: "{rounded.md}"
    height: "56px"
  input:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.text}"
    rounded: "{rounded.md}"
    padding: "4px 12px"
    height: "36px"
  input-pos-search:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.xl}"
    height: "48px"
  card:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.text}"
    rounded: "{rounded.xl}"
    padding: "24px"
  badge:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.ink-foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "2px 8px"
  badge-positive:
    textColor: "{colors.positive}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "2px 8px"
  nav-item-active:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.text}"
    rounded: "{rounded.md}"
    padding: "8px"
---

# Design System: RetailPOS

## Overview

RetailPOS is a working tool, so it looks like one. The palette is near-black ink on white paper over a light grey canvas, with no brand hue. Colour appears only when it means something: green for money in or a good state, amber for a warning, red for loss or danger. The components are stock shadcn/ui "new-york" with a neutral base, gently rounded and familiar, so a new cashier recognises every control at once.

The look is the same in two places at different densities. The admin area is a calm back office: a 240px sidebar, white cards and tables on a grey canvas, and 14px body text. The POS counter screen keeps the same parts but scales them up for touch and speed: 48px search, 56px Pay button, product tiles that lift when touched, and money figures set large in bold tabular numerals.

No visual anti-reference has been confirmed. The system is light-only in practice. Dark tokens exist in `globals.css`, but nothing switches the app into dark mode.

**Key Characteristics:**
- Neutral ink, paper and grey canvas. No brand colour.
- Colour only carries meaning: positive, caution, destructive.
- Stock shadcn/ui shapes and states, gently rounded (8px controls, 14px cards).
- Flat surfaces with a faint shadow; only touchable POS tiles lift on hover.
- Every money and quantity figure uses tabular numerals.
- Noto Sans with Noto Sans Myanmar, so Burmese names render in the same line as Latin text.

## Colors

A grey-scale system with three meaning colours and nothing decorative.

### Primary
- **Counter Ink** (`ink`): primary buttons, the POS Pay button, default badges, dashboard chart bars and the text-selection highlight. It is the only "accent", and it is black.

### Neutral
- **Receipt Paper** (`paper`): cards, tables, dialogs, the sidebar, the header, the POS cart panel, POS product tiles and inputs.
- **Shop Floor Grey** (`canvas`): the page background behind cards, the active nav item and hover fills. White surfaces sit on it to make layers without shadows.
- **Ledger Black** (`text`): body text and headings.
- **Pencil Grey** (`text-muted`): descriptions, hints, secondary table cells, empty states and placeholders.
- **Hairline** (`border`): card, table, input and divider borders.
- **Focus Grey** (`ring`): the 3px focus ring at 50% opacity on buttons and inputs.

### Meaning colours
- **Loss Red** (`destructive`): destructive buttons, validation errors, the offline indicator, negative stock movements and cash shortages.
- **Till Green** (`positive`): discounts at the POS, positive stock movements, balanced sessions, "available" registers and the change-due and fully-paid panels. `positive-soft` is those panels' background, `positive-dot` the POS online status dot, and `positive-border` the outline of "Balanced" badges.
- **Shelf Amber** (`caution`): low-stock counts on the dashboard and the Zawgyi-input warning. `caution-soft` is its background where a tinted panel is used.

### Named Rules
**The Meaning-Only Colour Rule.** Green, amber and red appear only when they report a state (money in or a good result, a warning, a loss or danger). Never use them, or any other hue, for decoration, section identity or chart variety.

**The Black Accent Rule.** The primary action is ink black, not a brand colour. One primary button per view or dialog.

## Typography

**Body Font:** Noto Sans (variable, bundled from Fontsource), with Noto Sans Myanmar next in the stack for Burmese, then the system sans.
**Mono Font:** the system monospace stack (ui-monospace, SFMono-Regular, Menlo, Consolas, Liberation Mono), for SKUs, barcodes and scanned codes only. Nothing is downloaded.

**Character:** a single humanist sans for everything, chosen because it has a matching Myanmar companion. Hierarchy comes from size and weight, never from a second family.

### Hierarchy
- **Display** (700, 24 to 36px, tabular): money at the POS. The sale total is 24px, and change due is 30 to 36px.
- **Headline** (600, 24px/32px, -0.025em): page titles (`PageHeader`) and the POS full-screen titles. Dashboard figures use the same 24px size, set in tabular numerals.
- **Title** (600, 16px, line-height 1): card titles and dialog titles.
- **Body** (400, 14px/20px): table cells, nav items, buttons, form text on desktop. Inputs are 16px on phones so iOS doesn't zoom.
- **Label** (500, 12px/16px): badges, field labels' hints and errors, table captions, keyboard hints.
- **Code** (400, 12px, monospace): SKUs in the products table, barcode choices on the labels page and the last scanned code.

### Named Rules
**The Tabular Figures Rule.** Every amount, quantity, count and date column uses `tabular-nums` and is right-aligned in tables, so figures line up like a ledger.

**The Same-Line Burmese Rule.** Burmese text must render in the same font stack and size as the Latin text around it. Never add a separate style or size for Myanmar script.

## Layout

The admin area is a two-column grid at `md` (768px) and up: a 240px sidebar and fluid content. Below `md`, the sidebar becomes an off-canvas drawer opened from a menu button in the 56px header. Content pages use a `PageHeader` (title, optional description, actions on the right, 24px bottom margin), then filters, then a card or table. Wide pages cap at `max-w-5xl`, and forms at `max-w-xl` to `max-w-3xl`.

The POS screen is a two-pane grid from `lg` (1024px): the product catalogue on the left and a 24 to 27rem cart panel on the right. Below `lg`, the cart drops beneath the catalogue with a soft upward shadow. Product tiles fill an auto-fill grid with a 9.5rem minimum.

Spacing follows Tailwind's 4px step. 4px and 6px separate a label from its field, 12px separates controls in a row, 16px pads the header and cards' inner groups, and 24px pads cards and separates page sections. Tables hide less important columns at `md`, `lg` and `xl`, so a 768px tablet never scrolls sideways.

## Elevation & Depth

The system is flat with a faint lift. White paper on the grey canvas, plus 1px hairline borders, does the layering. Shadows stay small and never carry meaning.

### Shadow Vocabulary
- **Resting card** (`box-shadow: 0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)`): admin cards, the POS search field and POS product tiles at rest.
- **Control hairline** (`box-shadow: 0 1px 2px 0 rgb(0 0 0 / 0.05)`): outline buttons and inputs.
- **Touched tile** (`box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)`): a POS product tile on hover, together with an ink border.
- **Stacked cart** (`box-shadow: 0 -4px 12px -8px rgb(0 0 0 / 0.15)`): the POS cart panel when it sits under the catalogue below `lg`.

### Named Rules
**The Lift-Means-Tap Rule.** Only things a cashier taps to add to the sale grow a shadow on hover. Everything else stays at its resting shadow.

## Shapes

The base radius is 10px (`--radius: 0.625rem`), and the scale derives from it. Buttons, inputs, selects and nav items use 8px. Cards, the POS search field and POS product tiles use 14px. Badges and status pills are fully round. Dashboard chart bars round only their top corners (6px). Borders are always 1px hairlines; there are no thick rules, outlines or decorative strokes.

## Components

### Buttons
Plain and dependable: stock shadcn variants, 36px high by default.
- **Shape:** gently rounded (8px).
- **Primary:** ink background, near-white text, 14px medium text, 8px by 16px padding. Hover drops the ink to 90% opacity.
- **Hover / Focus:** a 3px focus ring in Focus Grey at 50% opacity. Disabled buttons fade to 50% opacity and ignore the pointer.
- **Outline:** white with a hairline border and control hairline shadow; hover fills with Shop Floor Grey.
- **Ghost:** no fill until hover. Used for the menu, the user menu and row actions.
- **Destructive:** Loss Red with white text. Always behind a confirmation dialog (`ConfirmButton`).
- **POS sizes:** counter actions are 48px (`h-12`), and the Pay button is 56px with 18px semibold text and an `F9` key hint.

### Chips
- **Style:** badges are pill-shaped, 12px medium text, 2px by 8px padding. Default is ink; outline is a hairline border on white.
- **State:** status badges use the outline style tinted with a meaning colour, such as "Balanced" in Till Green with a green border.

### Cards / Containers
- **Corner Style:** 14px.
- **Background:** Receipt Paper on the Shop Floor Grey canvas.
- **Shadow Strategy:** resting card shadow (see Elevation & Depth).
- **Border:** 1px hairline.
- **Internal Padding:** 24px, with 24px between header and content.

### Inputs / Fields
- **Style:** 36px high, hairline border, transparent fill on white, 8px radius, 12px side padding. 16px text on phones, 14px from `md`.
- **Focus:** the border turns Focus Grey with the 3px ring at 50% opacity.
- **Error / Disabled:** errors give a red border and ring, with a 12px red message under the field (`role="alert"`). Disabled fields fade to 50%.
- **Fields:** the `Field` wrapper stacks label, control and hint or error with 6px gaps.

### Navigation
- **Style:** a white 240px sidebar with the product name (18px semibold), the business name in Pencil Grey, then a list of 14px links, each with a 16px Lucide icon.
- **States:** hover fills Shop Floor Grey. The active item keeps that fill, goes medium weight, and carries `aria-current="page"`. The longest matching path wins, so nested routes highlight only themselves.
- **Mobile:** below 768px the sidebar slides in over a 30% black scrim.

### POS product tile
The one signature component. A white, 14px-rounded tile in the catalogue grid with a resting shadow. It shows the product photo when there is one; otherwise it is text only: the name on up to two lines (always two lines tall, so prices line up across a row), then the price in 16px semibold and the stock in 12px Pencil Grey. Products in the cart get an ink border with a soft ring and an ink count pill in the price row. On hover the border turns ink and the shadow grows. On press it shrinks to 98%. Unavailable products fade to 50% and keep their resting shadow.

**The No Placeholder Art Rule.** A product without a photo gets no coloured block, initials or icon in its place. The name is the identifier.

### Money figure
Totals, change due and dashboard figures are set bold or semibold in tabular numerals, followed by "Ks" in a smaller weight. Change due is the largest type in the product (36px), because the cashier reads it aloud.

## Do's and Don'ts

### Do:
- **Do** use the shadcn/ui components in `src/components/ui` and the shared `Field`, `PageHeader`, `ConfirmButton` and `SubmitButton` before writing new markup.
- **Do** keep every new screen in ink, paper and grey, and add a meaning colour only for a state.
- **Do** set amounts, quantities and counts in `tabular-nums`, right-aligned in tables, with "Ks" after the number.
- **Do** make counter controls at least 48px high on the POS screen.
- **Do** check new tables at 768px wide; hide columns at a breakpoint before allowing sideways scroll.
- **Do** put destructive actions behind a confirmation dialog.

### Don't:
- **Don't** add a brand hue, gradient or decorative colour; the system has none.
- **Don't** use green, amber or red for anything that isn't a state.
- **Don't** add shadows that grow on hover to anything a cashier doesn't tap to add to a sale.
- **Don't** introduce a second typeface or give Burmese text its own size or style.
- **Don't** use `font-mono` for anything but codes (SKUs, barcodes, references); it isn't a style for "technical" text.
