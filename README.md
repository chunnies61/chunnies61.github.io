# Yichun Liu — Portfolio

A React + Vite rebuild of the Webflow portfolio site (yichun-liu---senior-product-designer.webflow.io), with no Webflow dependency.

## Structure

- `src/pages` — Home, About, and the dynamic CaseStudy page (`/case-studies/:slug`)
- `src/data` — one JSON file per case study, plus `site.json` for shared nav/home/about copy
- `src/components` — Nav, Footer, ContactCta, Tag
- `src/components/falling-tools` — the physics-based falling icon/tag animation in the hero
  (uses `matter-js`; see `falling-tools/tools.js` to add/remove items)
- `public/images` — all image/GIF assets, downloaded from the original site

A case study with `"protected": true` in its JSON renders a passcode page instead of its content
(`src/components/PasswordGate.jsx`). Unlocking is remembered per slug in `localStorage`, so a case study
and its companion pages share one lock. This is a courtesy gate, not security: the passcode and the page's
content both ship in the same JS bundle.

## Commands

```bash
npm install
npm run dev      # start local dev server (http://localhost:5173)
npm run build    # production build to dist/
npm run preview  # preview the production build
```

## Updating the resume

The nav's CV link serves `public/yichun-liu-resume.pdf`. The Figma export prints the case-study
passcode after the site URL, which belongs on the copy Yichun sends out but not on the one the site
serves, so install it through:

```bash
python3 scripts/strip-resume-passcode.py ~/Desktop/"Yichun Liu_Resume for Job seeking.pdf"
```

That cuts the passcode from both layers Figma writes it into (the visible glyph outlines and the
invisible text layer behind selection and search), retitles the PDF, and writes it into `public/`.
It stops rather than guess if a re-export no longer matches what it expects — the simplest fix then
is to delete the passcode in Figma and export again.

## Deploying

`npm run build` produces a static `dist/` folder — deploy it anywhere that serves static files
(Netlify, Vercel, GitHub Pages, Cloudflare Pages, etc.). Since this uses client-side routing
(react-router), configure your host to redirect all paths to `index.html` (a "SPA fallback").
