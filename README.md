# tristanhessell.github.io

Personal website

## Development

React + TypeScript, built with Vite. Uses npm.

```bash
npm ci
npm run dev
```

## Thoughts

To publish a thought:

1. Write it in Markdown in `src/thoughts/<slug>.md`. Leave out the title, and use `##` for headings.
2. Add it to `THOUGHTS` in `src/thoughts.ts`, with the same slug:

   ```ts
   {
     slug: 'small-pull-requests',
     title: 'Small pull requests',
     description: 'One sentence for the list, search results and link previews.',
     topic: 'Programming',
     date: '2027-01-31',
   },
   ```

It gets its own page at `/thoughts/<slug>`, and the build fails if the file is missing. New topics go in the `Thought` type in the same file.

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
- `tests/face.spec.ts` checks that the icon's eyes follow the pointer, and stay still when they should.
- `tests/thoughts.spec.ts` checks that the list of thoughts is complete and newest first.
- `tests/seo.spec.ts` checks that every page is served with its own content and metadata without JavaScript, and is in the sitemap. It also covers `robots.txt` and the redirects from the old addresses.

`npm run lint` also applies the `jsx-a11y` rules. None of this replaces trying new features with a keyboard and a screen reader.

`npm run build` outputs to `dist/`, with an HTML file for each page in `src/routes.ts` and a `sitemap.xml`. Anything that depends on the visitor's date or browser goes inside `<BrowserOnly>`, which leaves it out of those files.

The Pages workflow deploys `dist/` to https://tristanhessell.github.io/ on every push to `main`. The site used to be at `/personal-website/`, so the build also writes pages there that redirect to the new addresses.
