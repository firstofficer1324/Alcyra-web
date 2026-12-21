# StratoCrux

A multi-division, static knowledge platform built with HTML, CSS and JavaScript.

## Repository structure

- `index.html` — StratoCrux parent homepage
- `assets/brand/` — parent brand assets
- `aviation/` — StratoCrux Aviation website and explainers
- `data/` — StratoCrux Data website
- `data/sql/` — SQL learning hub and lessons

## Cloudflare Pages projects

Connect all three projects to this Git repository:

| Project | Root directory | Build output directory |
|---|---|---|
| StratoCrux parent | `/` | `.` |
| StratoCrux Aviation | `aviation` | `.` |
| StratoCrux Data | `data` | `.` |

All are plain static sites. Leave the build command blank.

## Brand assets

- Parent: `assets/brand/`
- Aviation: `aviation/assets/brand/`
- Data: `data/assets/brand/`

Each deployment has its own self-contained brand assets because each Cloudflare Pages project publishes only its configured root directory.

## Preview locally

Open the relevant `index.html` file in a browser. For local testing of links between folders, run a simple static file server from the repository root.

## Publishing

Commit changes to the `main` branch. Cloudflare Pages publishes the relevant project based on its configured build watch paths.
