# Maintaining this profile

`README.md` and everything in `assets/` are generated. Change the inputs, then rebuild.

| To change | Edit |
| --- | --- |
| Name, role, tagline, cities, monogram label | `identity` in `profile.config.json` |
| CV, LinkedIn, email, website | `contact` (leave `null` to hide; links must be `https://`, `mailto:` or a path in this repo) |
| Featured projects | `projects` (a `private` project may not link to its repository) |
| Smaller projects | `moreProjects` |
| Toolkit | `toolkit` |
| Interests | `interests` |
| Network window and long-ball rules | `network` |
| Colours and fonts | `src/theme.ts` |
| Monogram geometry | `src/monogram.ts` (drawn by hand for MCL; the label only changes alt text) |

## Commands

Node 24 or newer runs the TypeScript sources directly. There are no runtime dependencies.

```bash
npm run build                               # render README.md and assets/
npm test                                    # checks on data, README and SVGs
npm ci && npm run typecheck                 # type-check (installs TypeScript)
GITHUB_TOKEN=$(gh auth token) npm run fetch # refresh data/contributions.json
```

## What is real and what is decorative

- **Real:** `data/contributions.json` is the public GitHub contribution calendar. In the passing network, node size, node position, day ticks, pass widths, long balls and the statistics are all derived from it in `src/contributions.ts`.
- **Decorative:** the moving ball in the passing network and the entire hero diagram. They encode nothing.

## Automation

`.github/workflows/passing-network.yml` runs daily at 05:23 UTC and from **Actions → Passing network → Run workflow**. It uses the job's own `GITHUB_TOKEN` with `contents: write` only, and commits when the data or output changed. `.github/workflows/check.yml` runs on pushes and pull requests with read-only permissions.

## Motion and accessibility

Each animated SVG has a static twin (`*-static.svg`). The README serves the static file through `<picture>` when the reader asks for reduced motion, and the animated files also stop their motion under `prefers-reduced-motion`. Alt text is generated from the same data as the graphic.
