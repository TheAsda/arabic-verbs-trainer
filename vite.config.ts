import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// `base: './'` keeps all emitted asset URLs relative so the static build
// works from any subpath (GitHub Pages project sites, ticket 11 / spec §1).
// `publicDir: 'assets'` serves the repo-root `assets/` folder verbatim;
// `assets/icon.svg` therefore becomes the favicon at `./icon.svg`.
export default defineConfig({
  base: './',
  publicDir: 'assets',
  plugins: [react(), tailwindcss()],
})
