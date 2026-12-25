# Accessibility record

Roadmap #34 asks for WCAG 2.2 AA on the core tasks: intake, search, composition and
export. Each task should work without a mouse, stay readable at 200% zoom, announce
changes, and respect reduced motion. This file records what has been checked, how to
repeat each check, and what is still waiting for a person.

Last run: 2026-12-25, production build (`next start`), Chromium, no Supabase credentials.
That configuration matches a public pull request, so `/search` shows its offline state.

## Automated checks

| Check | Command | Result |
| --- | --- | --- |
| axe-core, WCAG 2.0/2.1/2.2 A and AA rules, 15 pages at desktop width plus 5 at 390 px | `npx playwright test a11y` | 20 / 20 runs with no violations |
| Keyboard-only tasks, zoom reflow, reduced motion | `npx playwright test keyboard` | 7 / 7 pass |
| Intake form at 375 px and 1280 px, axe included | `npx playwright test intake` | pass |
| Export controls by keyboard (Build Hub, Template Hub) | `npx playwright test exports` | pass |
| Theme contrast, 30 skins × 6 text pairs | `npm run themes`, `tests/themes.test.mjs` | 16 skins pass; 14 are labelled "low contrast" in every style picker |

Pages under axe (`browser-tests/a11y.spec.ts`): `/`, `/engineering/studio`,
`/engineering/analyzer`, `/engineering/work`, `/knowledge`, `/knowledge/accordion`,
`/search?q=button`, `/build`, `/templates`, `/workspace`, `/dictionary`, `/reference`,
`/reference/themes`, `/library`, `/settings`.

The swatches on `/reference/themes` are excluded from axe. They show the low-contrast
skins on purpose, and the page states each measured ratio beside its swatch.

### Defects found and fixed in this pass

| Rule | Where | Fix |
| --- | --- | --- |
| `label-content-name-mismatch` (2.5.3) | "Search everything" buttons in both shells; project avatar | The visible text is now the accessible name. The ⌘K hint is hidden from assistive technology. The avatar reads "OP, manage projects". |
| `color-contrast` (1.4.3) | Rail footer, tag counts, Workspace labels, Build Hub drop zone, theme "Pass" cells | Raised to at least 4.5:1. The drop zone now uses the active skin's text colour. |
| `link-in-text-block` (1.4.1) | Sign-in links on Settings | Underlined |
| `scrollable-region-focusable` (2.1.1) | Code blocks and tables in component docs, Workspace, Build Hub and workbench output | `tabIndex=0`, so they scroll from the keyboard. Caught on CI, where different fonts made a Workspace code block overflow; the 390 px pass now catches overflow regardless of fonts |
| `label` (1.3.1, 4.1.2) | Task-list checkboxes in component docs | Each is named "Done" or "Not done" |
| Bypass blocks (2.4.1) | Build Hub: the canvas sat behind 100+ tray buttons (over 400 Tab presses) | "Skip to the canvas" link at the top of the tray |
| Dragging movements (2.5.7) | Layered canvas: positions could only be set by dragging | Arrow keys move the selected layer (Shift for larger steps). The control describes this. |
| Status messages (4.1.3) | Build Hub add, move, remove and nudge were silent | A polite live region announces each change, e.g. "Added Badge. 3 on the canvas." |

## Keyboard walkthrough

`browser-tests/keyboard.spec.ts` drives each task with key presses only. It checks
that the focused control has a visible indicator.

- **Intake** (Project Studio preview): Tab to "Your name" and type. Fill email and
  goals. Tick the consent box with Space. Activate "Test form" with Enter. Focus moves
  to the "Preview complete" heading, inside a status region.
- **Search**: Tab to "Search everything" and press Enter. Type a query; the result
  count is announced. Esc closes the palette and returns focus to the button. Ctrl+K
  reopens it. With no results, Tab reaches "Full-text search", and Enter opens `/search`.
- **Composition** (Build Hub): search the tray and add a component with Enter. Move it
  with "Move up" and switch to the layered layout. "Skip to the canvas" jumps past the
  tray. Arrow keys move the layer. "Remove" takes it off. Each step is announced.
- **Export**: choose a target, Tab to "Export ZIP", and press Enter. The download
  starts. A disabled button explains why through `aria-describedby`.

## Zoom and reflow

At 200% zoom, a 1280 px window is a 640 px viewport. WCAG 1.4.10 sets the floor at
320 px. At both widths, Studio, Knowledge Hub, search, Build Hub, Template Hub and the
Dictionary show no sideways scrolling, and body text stays at least 12 px.

## Reduced motion

Motion is opt-in: the tokens, shell, palette, workbench, Workspace and Build Hub
stylesheets animate only under `prefers-reduced-motion: no-preference`, or switch
motion off under `reduce`. The test checks that the palette's opening animation
is off when reduced motion is requested.

## Manual screen-reader pass: not yet run

These need a person with a screen reader. They cannot run in CI or in this container,
so nothing here should be read as having passed. Record each result in this table
with the date, reader and browser.

| Task | NVDA + Firefox (Windows) | VoiceOver + Safari (macOS) | VoiceOver (iOS) |
| --- | --- | --- | --- |
| Intake: labels, hints, error alert, confirmation | not run | not run | not run |
| Search palette: combobox, active option, result count | not run | not run | not run |
| Build Hub: tray, skip link, announcements, arrow-key nudge | not run | not run | not run |
| Export: disabled reason, download | not run | not run | not run |
| Rail and mobile tab bar: current page announced | not run | not run | not run |

Suggested script for each row:

1. Load the page with the reader on and move through it with the reader's own
   navigation, not Tab alone.
2. Complete the task.
3. Note anything read twice, anything missing or vague, and any change that was
   not announced.
