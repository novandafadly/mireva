---
name: Mireva
description: Aplikasi persiapan pernikahan yang bekerja seperti pasar bunga pagi hari: cangkang hijau daun, satu mawar celosia, delapan ember warna untuk kategori anggaran.
colors:
  leaf-shell: "oklch(0.3 0.07 160)"
  leaf-shell-hover: "oklch(0.38 0.07 160)"
  leaf-shell-line: "oklch(0.4 0.07 160)"
  leaf-shell-ink: "oklch(0.97 0.02 145)"
  leaf-primary: "oklch(0.4 0.09 160)"
  leaf-primary-ink: "oklch(0.985 0.01 145)"
  leaf-focus: "oklch(0.55 0.14 160)"
  celosia-bloom: "oklch(0.52 0.21 350)"
  celosia-bloom-ink: "oklch(0.985 0.01 350)"
  celosia-selection: "oklch(0.88 0.1 350)"
  market-ground: "oklch(0.972 0.014 145)"
  market-ink: "oklch(0.24 0.035 160)"
  stall-white: "oklch(0.996 0.005 145)"
  mist-green: "oklch(0.93 0.035 145)"
  mist-green-ink: "oklch(0.32 0.07 160)"
  quiet-green: "oklch(0.945 0.02 145)"
  quiet-ink: "oklch(0.46 0.035 155)"
  hairline: "oklch(0.89 0.025 148)"
  field-edge: "oklch(0.8 0.035 150)"
  over-budget-red: "oklch(0.5 0.2 25)"
  caution-amber: "oklch(0.5 0.12 65)"
  bucket-1-marigold: "oklch(0.76 0.15 75)"
  bucket-2-coral: "oklch(0.72 0.16 40)"
  bucket-3-celosia: "oklch(0.62 0.21 350)"
  bucket-4-orchid: "oklch(0.62 0.18 310)"
  bucket-5-delphinium: "oklch(0.6 0.16 265)"
  bucket-6-eucalyptus: "oklch(0.68 0.12 215)"
  bucket-7-fern: "oklch(0.66 0.15 165)"
  bucket-8-lime: "oklch(0.74 0.16 120)"
typography:
  display:
    fontFamily: "Bricolage Grotesque, Figtree, system-ui, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 700
    lineHeight: 1.11
    letterSpacing: "-0.025em"
    fontFeature: "tnum"
  headline:
    fontFamily: "Bricolage Grotesque, Figtree, system-ui, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Bricolage Grotesque, Figtree, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.56
  body:
    fontFamily: "Figtree, system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.43
  label:
    fontFamily: "Figtree, system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.43
rounded:
  sm: "7.2px"
  md: "9.6px"
  lg: "12px"
  xl: "16.8px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.leaf-primary}"
    textColor: "{colors.leaf-primary-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.lg}"
    height: "40px"
    padding: "0 16px"
  button-secondary:
    backgroundColor: "{colors.mist-green}"
    textColor: "{colors.mist-green-ink}"
    rounded: "{rounded.lg}"
    height: "40px"
    padding: "0 16px"
  button-outline:
    backgroundColor: "{colors.stall-white}"
    textColor: "{colors.market-ink}"
    rounded: "{rounded.lg}"
    height: "40px"
    padding: "0 16px"
  button-destructive:
    backgroundColor: "{colors.over-budget-red}"
    textColor: "{colors.over-budget-red}"
    rounded: "{rounded.lg}"
    height: "40px"
    padding: "0 16px"
  card:
    backgroundColor: "{colors.stall-white}"
    textColor: "{colors.market-ink}"
    rounded: "{rounded.xl}"
    padding: "20px"
  input:
    backgroundColor: "{colors.stall-white}"
    textColor: "{colors.market-ink}"
    rounded: "{rounded.lg}"
    height: "40px"
    padding: "4px 12px"
  nav-tab:
    textColor: "{colors.quiet-ink}"
    rounded: "{rounded.lg}"
    height: "44px"
    padding: "0 16px"
  nav-tab-active:
    backgroundColor: "{colors.leaf-primary}"
    textColor: "{colors.leaf-primary-ink}"
  app-header:
    backgroundColor: "{colors.leaf-shell}"
    textColor: "{colors.leaf-shell-ink}"
    height: "56px"
  countdown-panel:
    backgroundColor: "{colors.celosia-bloom}"
    textColor: "{colors.celosia-bloom-ink}"
    typography: "{typography.display}"
    rounded: "{rounded.xl}"
    padding: "20px"
  alert-destructive:
    textColor: "{colors.over-budget-red}"
    rounded: "{rounded.lg}"
    padding: "10px 12px"
---

# Design System: Mireva

## Overview

**Creative North Star: "Pasar Bunga"**

Mireva is a daily work tool that looks like a flower market stall at first light rather than a grey SaaS dashboard. A deep leaf-green shell holds the product name, the active module tab and the primary action. Pale green-white ground sits under clean white cards. A single warm voice, the celosia rose, is spent on the wedding countdown and on small moments of emphasis. Everything else that carries colour is a budget category: eight flower buckets give each category its own dot, tinted title bar and usage bar.

The density is that of a standard app: one column up to 48rem, rounded 12px controls, 14px body text, 44px touch targets in navigation. The colour is the personality; the layout stays plain so a parent or committee member can read it. Dark mode is intentionally absent, because people work in daylight on phones and laptops.

Rejected on purpose: the white-and-grey default with one token accent.

**Key Characteristics:**
- Leaf-green shell (header, active tab, primary button) over pale green-white ground.
- One rose accent, reserved for the countdown and selection/caret.
- Eight category buckets, each defined by fill, ink and tint.
- Bricolage Grotesque for headings and big numbers, Figtree for everything read.
- Soft green-tinted shadows, 12px radius, hairline green borders.
- Rupiah figures are tabular and right-aligned by habit.

## Colors

A green-tinted neutral field, one saturated rose, eight bucket hues; all values are OKLCH, defined once in `src/app/globals.css`.

### Primary
- **Leaf Primary** (`leaf-primary`): primary buttons, active module tab, usage and progress bars, links.
- **Leaf Shell** (`leaf-shell`): the app header and the auth header band. Hover and borders inside the shell use `leaf-shell-hover` and `leaf-shell-line`; text on it is `leaf-shell-ink`.
- **Leaf Focus** (`leaf-focus`): focus ring only (2px outline, 2px offset, 3px soft ring on fields).

### Secondary
- **Celosia Bloom** (`celosia-bloom`): the countdown panel fill with `celosia-bloom-ink` text, the input caret, the active sidebar primary. `celosia-selection` is the text-selection tint.

### Tertiary: the eight buckets
Each bucket sets three CSS variables via `data-bucket="1..8"`: `--b` (fill, dots, bars), `--b-ink` (text on tint), `--b-tint` (title-bar ground). Fill tokens are in the frontmatter; ink and tint are in the sidecar. Order: marigold, coral, celosia, orchid, delphinium, eucalyptus, fern, lime.

### Neutral
- **Market Ground** (`market-ground`): page background. **Stall White** (`stall-white`): cards, popovers, input fill. **Market Ink** (`market-ink`): body text, a deep green rather than black.
- **Mist Green** (`mist-green`) with `mist-green-ink`: secondary buttons, default alert. **Quiet Green** (`quiet-green`): muted fills, progress track. **Quiet Ink** (`quiet-ink`): secondary text and inactive tabs.
- **Hairline** (`hairline`): card and divider borders. **Field Edge** (`field-edge`): input borders.
- **Over-Budget Red** (`over-budget-red`) and **Caution Amber** (`caution-amber`): status text, always paired with words, never colour alone.

### Named Rules
**The One Rose Rule.** Celosia Bloom appears once per screen as a filled surface (the countdown), plus caret and selection. It never decorates cards or buttons.

**The Bucket Identity Rule.** A bucket colour marks a budget category and nothing else; it appears as dot, tinted title bar and usage bar together. Text on a bucket uses its `--b-ink`, never the fill.

**The Semantic Names Rule.** Components use semantic tokens (primary, bloom, bucket, shell). Raw colour values live only in `globals.css`.

## Typography

**Display Font:** Bricolage Grotesque (fallback Figtree, system sans), self-hosted variable 200-800.
**Body Font:** Figtree (fallback system-ui stack), self-hosted variable 300-900.

**Character:** Bricolage brings a slightly quirky, warm shape to titles and large numerals; Figtree stays open and plain for reading, including for older users.

### Hierarchy
- **Display** (700, 2.25rem, 1.11, -0.025em, tabular): the countdown days and checklist percentage in dashboard panels.
- **Headline** (700, 1.875rem, tracking -0.025em): page `h1` (wedding name, module title). Auth `h1` is the same family at 1.5rem.
- **Title** (600, 1.125rem): section `h2` and bucket titles (bold). Card titles use 1rem at weight 500.
- **Body** (400, 0.875rem): default text, descriptions in `quiet-ink`.
- **Label** (600, 0.875rem): buttons, tabs, stat labels at 500. Small hints use 0.75rem.

### Named Rules
**The Tabular Money Rule.** Every Rupiah amount, count and percentage uses tabular numerals (`.tabular` or `data-slot="amount"`).

**The Two Voices Rule.** `h1` to `h3` take Bricolage automatically; everything else takes Figtree. Do not introduce a third family.

## Layout

Single centred column, `max-w-3xl` (48rem) on app pages and `max-w-sm` on auth, with 16px side gutters and 32px vertical gaps between page sections. Inside sections the rhythm is 8, 12, 16 and 20px. Dashboard panels sit in a two-column grid from the `sm` breakpoint and stack on phones; stat groups wrap with a `basis-36` flex pattern. Module tabs scroll horizontally on narrow screens inside a bleed container. Auth stacks a green band over a form card pulled up by 32px.

## Elevation & Depth

Hybrid and quiet: depth comes from tone (white card on tinted ground, 1px green ring or border) plus one soft green-tinted shadow. State changes use colour, not lift; pressed buttons shift 1px down.

### Shadow Vocabulary
- **Card rest** (`box-shadow: 0 1px 2px oklch(0.3 0.05 160 / 0.06), 0 4px 14px -6px oklch(0.3 0.05 160 / 0.12)`): every Card.
- **Auth lift** (`box-shadow: 0 8px 24px -12px oklch(0.3 0.05 160 / 0.25)`): the auth form card overlapping the shell band.
- **Button rest** (`shadow-sm`): primary button only.

### Named Rules
**The Green Shadow Rule.** Shadows are tinted with the shell hue, never neutral black.

## Shapes

Soft but not pill: base radius 0.75rem (12px) for buttons, inputs, tabs and alerts; 16.8px (`rounded-xl`) for cards, panels and the tab container; small buttons step down to 10 to 12px. Dots and progress bars are fully round. Bucket title bars use the 12px radius.

## Components

### Buttons
- **Shape:** 12px radius, 40px high default (28px sm, 44px lg), weight 600, 14px.
- **Primary:** `leaf-primary` fill, light ink, soft shadow; hover dims to 90%.
- **Secondary / Outline / Ghost:** mist-green fill; white fill with `field-edge` border; transparent with muted hover. Destructive is a 10% red tint with red text, not a solid red.
- **Focus:** border to `leaf-focus` plus a 3px ring at 50% opacity. Disabled is 50% opacity. Pressed translates 1px down.

### Cards / Containers
- **Corner Style:** 16.8px.
- **Background:** Stall White with a 1px `hairline` ring and Card rest shadow.
- **Internal Padding:** 20px (12px in the small size); footer on muted 50% with a top border.

### Inputs / Fields
- **Style:** 40px, 12px radius, `field-edge` border, white fill, 16px text on phones and 14px from `md`.
- **Focus:** border to `leaf-focus` plus 3px ring. **Error:** red border and 20% red ring.

### Navigation
- **App header:** 56px `leaf-shell` bar, product name in Bricolage bold 20px, actions in 14px medium with `leaf-shell-hover` on hover.
- **Module tabs:** a white, hairline-bordered pill container with 12px radius holding 44px tabs; the active tab fills `leaf-primary` and carries `aria-current="page"`; inactive tabs are `quiet-ink` with muted hover.

### Countdown Panel (signature)
Full `celosia-bloom` fill, 16.8px radius, 20px padding, small 600 title and a Display numeral for days remaining. It is the only filled rose surface.

### Budget Bucket (signature)
A white card with `data-bucket`: a tinted title bar (12px radius, bold 18px, `--b-ink` text) opens with a 12px `--b` dot; usage is an 8px round bar filled with `--b` on `quiet-green`; items list below with hairline dividers; over-budget shows a red 14px medium message.

### Alerts
12px radius, mist-green default; destructive uses a 30% red border, 5% red fill and red text.

## Do's and Don'ts

### Do:
- **Do** colour budget categories with the bucket trio (dot, tint title bar, usage bar) via `data-bucket`.
- **Do** keep the celosia rose to one filled surface per screen.
- **Do** use tabular numerals and Rupiah formatting for every amount.
- **Do** keep touch targets at 44px for navigation and 40px for form controls.
- **Do** pair status colour with a text message.

### Don't:
- **Don't** fall back to white-and-grey with a single accent; the shell green and buckets are the identity.
- **Don't** use bucket fills as text colour; use `--b-ink`.
- **Don't** add dark mode or neutral black shadows.
- **Don't** use raw oklch values in components; use semantic tokens.
