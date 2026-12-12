# Creator Violet Design System

Bright, friendly creator-store look: a saturated violet canvas that fades to white, mint actions and crisp white and navy cards with bold type. Product-agnostic.

- **Contrast over decoration:** separate surfaces with bold color, not subtle shadows or hairline borders.
- **Tactile geometry:** pill-shaped actions, large soft corners on containers.
- **Zero clutter:** build hierarchy from scale, weight and foreground/background contrast.

Each value is defined once below. In code, reference tokens, never raw values.

## Color

```css
:root {
  /* Palette */
  --color-violet: #6355FF;    /* signature canvas */
  --color-mint: #30FFB4;      /* electric mint, actions and highlights */
  --color-navy: #131F60;      /* deep navy, dark surfaces and ink */
  --color-lavender: #F1F0FF;  /* pale violet tint */
  --color-white: #FFFFFF;
  --color-slate: #6B7085;     /* muted neutral */

  /* Surfaces */
  --bg-primary: var(--color-violet);   /* page or section backdrop */
  --bg-primary-end: var(--color-white); /* the backdrop fades from violet to this */
  --bg-secondary: var(--color-lavender); /* alternate sections, hover on white */
  --bg-elevated: var(--color-white);   /* containers */
  --bg-strong: var(--color-navy);      /* dark containers */
  --bg-subtle: rgba(255, 255, 255, 0.16); /* overlay on dark surfaces */

  /* Accents */
  --accent-primary: var(--color-mint);    /* actions, highlights, active states */

  /* Text */
  --text-on-dark: var(--color-white);
  --text-on-light: var(--color-navy);
  --text-on-accent: var(--color-navy);
  --text-muted: var(--color-slate);       /* captions on white */

  /* Borders and focus */
  --border-subtle: rgba(19, 31, 96, 0.08);
  --border-strong: var(--color-navy);
  --focus-ring: var(--color-mint);        /* violet and navy canvases */
  --focus-ring-light: var(--color-navy);  /* white, lavender and the light end of the backdrop */
}
```

Approved text and icon pairings (all meet WCAG AA):

| Surface | Foreground |
| --- | --- |
| violet | white (all text). Mint only for non-text, such as focus rings |
| backdrop fade (violet to white) | no text. Put text on its own surface, such as a navy label or a card |
| navy | white, mint |
| mint | navy |
| white, lavender | navy (primary), slate (secondary) |

## Typography

- `--font-display`: `'Plus Jakarta Sans', system-ui, sans-serif`
- `--font-sans` (body and UI): `'Inter', system-ui, sans-serif`

Sizes are in px; set them in rem (16px = 1rem).

| Token | Desktop | Mobile | Weight | Line height | Letter spacing |
| --- | --- | --- | --- | --- | --- |
| `--text-display-xl` | 56 | 36 | 800 | 1.05 | -0.03em |
| `--text-display-lg` | 32 | 26 | 800 | 1.12 | -0.02em |
| `--text-heading-md` | 20 | 18 | 700 | 1.25 | -0.015em |
| `--text-heading-sm` | 17 | 16 | 700 | 1.3 | -0.01em |
| `--text-body-lg` | 16 | 15 | 500 | 1.5 | 0 |
| `--text-body-sm` | 14 | 14 | 400 | 1.45 | 0 |
| `--text-label` | 12 | 12 | 700 | 1.2 | 0.06em |

## Spacing, shape, depth and motion

Spacing: `--space-N` is N × 4px, for N = 1, 2, 3, 4, 5, 6, 8, 10, 12, 16.

```css
:root {
  --radius-sm: 8px;        /* compact inputs, inner thumbnails */
  --radius-md: 12px;       /* media previews, nested badges */
  --radius-lg: 20px;       /* content containers, grouped blocks */
  --radius-xl: 28px;       /* hero modules, feature panels */
  --radius-pill: 9999px;   /* actions, status tags, floating bars */

  --shadow-flat: none;                             /* default */
  --shadow-crisp: 0 4px 0 var(--color-navy);        /* lift on interactive elements */
  --shadow-soft: 0 10px 25px -5px rgba(0, 0, 0, 0.18); /* floating overlays, elevated surfaces on dark */

  --ease-out-smooth: cubic-bezier(0.25, 1, 0.5, 1);   /* hover, color, expansion */
  --ease-spring: cubic-bezier(0.34, 1.56, 0.64, 1);   /* micro-bounces, scale */

  --duration-fast: 150ms;  /* color, opacity, press */
  --duration-base: 220ms;  /* hover lift, transforms */
  --duration-slow: 320ms;  /* accordions, disclosures */
}
```

## Interaction states

- **Hover:** `translateY(-2px)` or `scale(1.02)`, with an accent color shift.
- **Press:** `scale(0.985)`.
- **Focus visible:** 2px solid outline, 3px offset on dark canvases, in the focus color for that canvas.
