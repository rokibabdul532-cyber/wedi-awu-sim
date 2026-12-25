---
name: "Wedi Awu SIM — Design System"
description: "Clean, high-contrast light-mode design system optimized for outdoor sunlight readability in Pantai Wedi Awu's Beach Tourism Management System."
---

## Overview

**Wedi Awu SIM** (Sistem Informasi Manajemen Pantai Wedi Awu) is an outdoor-first beach tourism operations and rental management system. Designed for beachfront staff, ticket clerks, and tourism managers working under direct tropical sunlight, the interface prioritizes effortless legibility, crisp separation between surfaces, and instant status recognition.

The visual direction is **Clean, Airy & High-Contrast Light Mode**: a cool off-white canvas (`#F8FAFC`) paired with pure white elevated cards (`#FFFFFF`), 1px structural borders (`#E2E8F0`), generous `16px` corner radii, and minimal soft shadows. Deep Ocean Blue (`#0284C7`) anchors primary actions and active navigation states, while Coastal Teal (`#0D9488`) highlights secondary metrics and operational icons. All visible UI copy, labels, buttons, and placeholders are written in **Indonesian**.

## Colors

The palette pairs high-contrast neutral surfaces with Deep Ocean Blue and Coastal Teal brand accents, plus strict semantic status colors for connectivity, payment, rental availability, and financial flow.

- **Primary (`deep-ocean-blue` / `#0284C7`):** Used for primary action buttons, active tabs, and key focus states.
- **Secondary (`coastal-teal` / `#0D9488`):** Used for secondary highlights, category badges, and operational icons.
- **Surfaces & Borders:** Crisp off-white canvas (`#F8FAFC`) with pure white cards (`#FFFFFF`) framed by 1px `#E2E8F0` borders for glare-free separation outdoors.
- **Semantic Status Colors:**
  - **Success (`emerald-green` / `#10B981`):** Online, Lunas (paid), Pemasukan (income), Tersedia (available).
  - **Warning (`warm-amber` / `#F59E0B`):** Sinkronisasi (syncing), Disewa (rented), Menunggu (pending).
  - **Error (`coral-red` / `#EF4444`):** Offline, Terlambat (overdue), Pengeluaran (expense).

```yaml
colors:
  deep-ocean-blue: "#0284C7"
  coastal-teal: "#0D9488"
  emerald-green: "#10B981"
  warm-amber: "#F59E0B"
  coral-red: "#EF4444"
  primary: "#006398"
  on-primary: "#FFFFFF"
  primary-container: "#E7F2FF"
  on-primary-container: "#001D31"
  secondary: "#006A61"
  on-secondary: "#FFFFFF"
  secondary-container: "#B3FFF3"
  on-secondary-container: "#00201D"
  background: "#F8FAFC"
  on-background: "#0F172A"
  surface: "#FFFFFF"
  on-surface: "#0F172A"
  surface-container-low: "#F8FAFC"
  surface-container: "#F1F5F9"
  surface-container-high: "#E2E8F0"
  on-surface-variant: "#475569"
  outline: "#94A3B8"
  outline-variant: "#E2E8F0"
  success: "#006C49"
  on-success: "#FFFFFF"
  success-container: "#BEFFDB"
  on-success-container: "#002113"
  warning: "#855300"
  on-warning: "#FFFFFF"
  warning-container: "#FFEEDE"
  on-warning-container: "#2A1700"
  error: "#B91A24"
  on-error: "#FFFFFF"
  error-container: "#FFEDEB"
  on-error-container: "#410004"
```

Note on contrast: `#0284C7`, `#0D9488`, `#10B981`, `#F59E0B`, and `#EF4444` are preserved verbatim as brand and semantic accent tokens (`deep-ocean-blue`, `coastal-teal`, `emerald-green`, `warm-amber`, `coral-red`) for fills, icons, and indicator dots, while `primary` (`#006398`), `secondary` (`#006A61`), `success` (`#006C49`), `warning` (`#855300`), and `error` (`#B91A24`) provide WCAG AA 4.5:1+ contrast with `#FFFFFF` text on solid buttons and badges.

## Typography

**Plus Jakarta Sans** drives all display, headline, and title levels with crisp geometric clarity, while **Inter** handles body copy, table cells, form inputs, and micro-labels. All monetary amounts (`Rp`), durations, and inventory counters use **bold tabular numerals** (`tabular-nums`) so columns align vertically and scan cleanly in bright daylight.

```yaml
typography:
  display-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 30px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 20px
    fontWeight: 700
    lineHeight: 26px
    letterSpacing: -0.2px
  title-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.3px
```

## Layout & Spacing

The layout uses a **Fluid Grid** on mobile (`390px`) and tablet (`768px–1024px`) field devices, expanding to a **12-column Responsive Grid** on desktop (`1280px+`) with generous `16px–24px` gutters. Touch targets for outdoor field staff are at least `44px` tall. A strict `4px` / `8px` spacing scale maintains visual rhythm across cards, forms, and action bars.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  section: 32px
  page-margin: 16px
```

## Elevation & Depth

Visual hierarchy relies on **crisp 1px `#E2E8F0` borders** and **high-contrast surface separation** (`#FFFFFF` cards over `#F8FAFC` background) rather than heavy drop shadows, which wash out in direct sunlight. Cards use a minimal soft shadow (`0 1px 3px rgba(15, 23, 42, 0.05)`) solely to lift interactive surfaces gently off the canvas.

## Shapes

All primary cards, modals, and containers use a friendly yet structured **`16px` (`rounded-lg`)** border radius. Nested elements step down cleanly: buttons and inputs use `12px` (`rounded-md`), small chips and badges use `9999px` (`rounded-full`) or `8px` (`rounded-DEFAULT`).

```yaml
rounded:
  sm: 6px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  xl: 20px
  full: 9999px
```

## Motion & Micro-interaction

Motion is crisp, tactile, and immediate so field staff never wait on animations between transactions. Button presses and tab switches complete in `120ms`, while drawers and modals decelerate smoothly in `220ms`. Respect `prefers-reduced-motion` and animate only `transform`, `opacity`, and `color`.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Language:** 100% **Indonesian** across all visible labels, navigation items, buttons, badges, statuses, and placeholders.
- **Tone of voice:** Clear, direct, operational, and friendly—built for fast scanning by beach staff (e.g., *"Sewa Baru"*, *"Selesai & Bayar"*, *"Tersinkronisasi"*). Avoid bureaucratic jargon.
- **Capitalisation:** Sentence case for body copy and descriptions; Title Case for navigation labels, card titles, and button actions.
- **Currency & Numbers:** Always format Indonesian Rupiah as `Rp 50.000` (with dot thousand separators, no trailing `,00`) and apply `font-bold tabular-nums` on all prices, timers, and counters.
- **Empty & Error States:** State what happened plainly and offer a single clear next action (e.g., *"Koneksi terputus — transaksi disimpan lokal dan akan disinkronkan otomatis."*).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
