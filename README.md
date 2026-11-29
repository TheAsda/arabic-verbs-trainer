<img src="assets/icon.svg" width="64" height="64" alt="">

# Arabic Verbs Trainer

Тренажёр арабских глаголов — Russian-language SPA for practicing Modern
Standard Arabic verb conjugations (Vite + React + TypeScript, Tailwind CSS v4,
fully static, no backend).

Created in [T3 Code](https://t3.codes).

## Development

```bash
npm install   # install dependencies (self-hosted fonts are bundled by npm)
npm run dev   # start the Vite dev server (prints the local URL)
```

## Production build & preview

```bash
npm run build    # type-free static build into dist/ (esbuild bundles TSX)
npm run preview  # serve the dist/ folder locally to check the build
```

Use `npx tsc --noEmit` for a standalone type check.

## Deploying to GitHub Pages

The build is plain static output (`dist/`) and is subpath-safe:

- **Vite `base: './'`** — every emitted asset URL is relative, so the app
  works at `https://<user>.github.io/<repo>/` without any path configuration.
- **Hash routing** — the app uses `HashRouter` (`#/`, `#/verbs`,
  `#/verbs/:id`), so refreshing or bookmarking deep links never hits the
  server and cannot 404 on GitHub Pages; no rewrite rules are needed.

To publish, commit or upload the contents of `dist/` to the `gh-pages` branch
(or configure Pages to serve the `dist/` folder via GitHub Actions).

## Notes

- All fonts (Inter for the Russian UI, Noto Naskh Arabic for Arabic text) are
  self-hosted via Fontsource — the app makes **zero runtime network
  requests**.
- Static assets live in the repo-root `assets/` folder, which is wired up as
  the Vite `publicDir`; `assets/icon.svg` becomes the favicon.
