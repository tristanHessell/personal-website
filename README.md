# tristanhessell.github.io

Personal website

## Development

React + TypeScript, built with Vite. Uses npm.

```bash
npm ci
npm run dev
```

## Thoughts

Each area, such as team management, is a page with one file: `src/thoughts/<slug>.md`. To add a thought, put it at the top of the file, with the date, a one-line summary as the title, and a description that visitors can expand:

```md
## 2027-01-31: The thought in one line

Why I think it, in Markdown. Use ### for any headings.
```

When you change your mind, keep the old thought. Strike it through, say why in its description, and add the new one above it:

```md
## ~~2027-01-31: The thought in one line~~

What I thought, and why I changed my mind.
```

Thoughts appear in the order they are in the file. The build fails if one has no date or description.

To add an area, add it to `AREAS` in `src/thoughts.ts` and create its file, which can be empty.

## Colours

The light and dark themes are described in [`docs/colours.md`](docs/colours.md): each colour, when to use it, and examples.

## Portrait

The Home and About pages show `src/assets/portrait.jpg` (`.jpeg`, `.png` and `.webp` also work), cropped to a circle around its centre. Use a square photo of about 800px, with location metadata removed. Without one, the pages show the site's icon.

## Icon

The icon is drawn in two places, which should match: `public/favicon.svg`, and `src/components/Face.tsx` for the version whose eyes follow the pointer and blink. It is also in the link preview image, `public/preview.png`.

## Tests

```bash
npx playwright install chromium # once
npm test
```

These run in CI on every pull request, against the production build:

- `tests/a11y.spec.ts` checks every page in `src/routes.ts` with [axe](https://github.com/dequelabs/axe-core) (WCAG 2.2 A to AAA) in both themes, and at 320px wide.
- `tests/keyboard.spec.ts` checks what axe can't: keyboard focus, announcements and ways to operate the controls.
- `tests/menu.spec.ts` checks the menu that replaces the main links on phones.
- `tests/face.spec.ts` checks that the icon's eyes follow the pointer, and stay still when they should.
- `tests/thoughts.spec.ts` checks that every area is listed, and how the files of thoughts are read.
- `tests/seo.spec.ts` checks that every page is served with its own content and metadata without JavaScript, and is in the sitemap. It also covers `robots.txt` and the redirects from the old addresses.

`npm run lint` also applies the `jsx-a11y` rules. None of this replaces trying new features with a keyboard and a screen reader.

`npm run build` outputs to `dist/`, with an HTML file for each page in `src/routes.ts` and a `sitemap.xml`. Anything that depends on the visitor's date or browser goes inside `<BrowserOnly>`, which leaves it out of those files.

The Pages workflow deploys `dist/` to https://tristanhessell.github.io/ on every push to `main`. The site used to be at `/personal-website/`, so the build also writes pages there that redirect to the new addresses.
