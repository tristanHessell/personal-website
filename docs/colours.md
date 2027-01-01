# Colours

This site and the [resume](https://tristanhessell.github.io/resume/) use the same two themes: light is blue on blue-tinted white, and dark is gold on navy.

![Every colour in both themes, with examples of text, links, buttons, a field and a panel](colours.svg)

The colours are CSS variables at the top of [`src/index.css`](../src/index.css). They were copied from `src/styles.css` in the [resume repo](https://github.com/tristanHessell/resume). Nothing keeps the two in step, so a change to one needs making in the other by hand.

## The colours

| Variable | Light | Dark | Use it for | Don't use it for |
|---|---|---|---|---|
| `--bg` | `#f6f8fc` | `#0e1526` | The page background | |
| `--text` | `#141b2b` | `#e8ecf5` | Headings and body text | |
| `--muted` | `#4a5469` | `#aab4ca` | Supporting text: intros, captions, the footer, unavailable buttons | The main content, or making text look faint |
| `--accent` | `#1f47b8` | `#f2c14e` | Links, main buttons, focus outlines, highlights | Large areas, or plain text that looks like a link but isn't one |
| `--on-accent` | `#ffffff` | `#0e1526` | Text and icons on `--accent` or `--accent-hover` | Anything on `--bg` or `--surface`, where it can't be seen |
| `--control` | `#6c7890` | `#7f8cab` | The edges of things people use: fields, toggles, the puzzle board | Text: its contrast is too low |
| `--rule` | `#c6cedf` | `#2e3a55` | Decoration: dividers and picture frames | The edge of a control: it's too faint |
| `--surface` | `#ffffff` | `#18223a` | Panels, fields and toggles that sit on `--bg` | The whole page |
| `--accent-hover` | `#16348a` | `#f8d988` | `--accent` links and buttons under the pointer | Anything that isn't being hovered |

`--surface` and `--accent-hover` are only on this site. The resume doesn't have them.

## Contrast

Text needs at least 7:1 (WCAG 2.2 AAA). The edges of controls and focus outlines need at least 3:1. These pairs are safe to use:

| Colour | On | Light | Dark |
|---|---|---|---|
| `--text` | `--bg` | 16.1:1 | 15.3:1 |
| `--text` | `--surface` | 17.1:1 | 13.3:1 |
| `--muted` | `--bg` | 7.1:1 | 8.7:1 |
| `--muted` | `--surface` | 7.6:1 | 7.5:1 |
| `--accent` | `--bg` | 7.4:1 | 10.8:1 |
| `--accent` | `--surface` | 7.9:1 | 9.4:1 |
| `--accent-hover` | `--bg` | 10.4:1 | 13.2:1 |
| `--accent-hover` | `--surface` | 11.1:1 | 11.4:1 |
| `--on-accent` | `--accent` | 7.9:1 | 10.8:1 |
| `--on-accent` | `--accent-hover` | 11.1:1 | 13.2:1 |
| `--control` (edges only) | `--bg` | 4.1:1 | 5.4:1 |
| `--control` (edges only) | `--surface` | 4.4:1 | 4.7:1 |

`--rule` is left out because it's too faint to carry meaning (1.4:1 light, 1.6:1 dark, on `--bg`).

Don't rely on colour alone. Links in text are underlined, the current page is bold in the menu, and each puzzle tile has its own shape.

## Examples

Use the variables, never the hex values, and both themes are handled.

```css
/* Link */
a { color: var(--accent); }
a:hover { color: var(--accent-hover); }

/* Main button */
.button { color: var(--on-accent); background: var(--accent); }
.button:hover { background: var(--accent-hover); }

/* Secondary button */
.button-secondary { color: var(--accent); background: transparent; border: 2px solid var(--accent); }

/* Field */
input { color: var(--text); background: var(--surface); border: 2px solid var(--control); }

/* Divider */
.site-footer { border-top: 1px solid var(--rule); }

/* Keyboard focus. The gap keeps it visible around --accent buttons. */
:focus-visible { outline: 3px solid var(--accent); outline-offset: 3px; }
```

## How a theme is chosen

Each variable holds both values, as `light-dark(light, dark)`. The browser picks one from `color-scheme`, which follows the visitor's system until they use the theme switch. That sets `data-theme` on `<html>` and saves the choice as `theme` in `localStorage`. Both sites have the same address, so a choice saved on one applies to the other.

Changing theme fades the page from one to the other after a slight delay, unless the visitor prefers reduced motion.

## Colours outside the themes

These stay the same in both themes, or have their own rules:

- **Browser tab icon and link preview image:** always the dark theme's gold and navy. They are written into `public/favicon.svg` and `public/preview.png`. The same face on the pages (`.face` in `src/index.css`) uses `--accent` and `--on-accent` instead, so it's blue and white in the light theme.
- **Puzzle tiles:** four fixed colours, each at least 3:1 against `--surface`.
- **Daily art:** generated each day, with a light or dark background to suit the theme.
- **Resume:** belts, company logos and the light side of the business card use their real colours.

## Changing or adding a colour

1. Edit the variable in `src/index.css`, giving both a light and a dark value. A new one also needs an `@property` rule and a place in the `transition-property` list there, so it fades with the rest.
2. Check it against the contrast limits above. `npm test` checks the text on every page in both themes, but not edges or focus outlines.
3. Update the tables here, and the values at the top of `colours.svg`.
4. For a colour the resume also uses, make the same change there.
