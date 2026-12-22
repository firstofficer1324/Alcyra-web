# StratoCrux Interactive SQL Lab v1


A browser-based PostgreSQL sandbox for the StratoCrux Data learning track.

## What is included

- SQL editor with syntax highlighting and line numbers.
- PostgreSQL execution using PGlite in a dedicated browser Web Worker.
- Results grid for SELECT queries and status messages for data changes / DDL.
- Database Explorer with 12 tables grouped into three original synthetic data domains.
- Starter queries for Commerce, Media and Marketing.
- Reset button to restore the original datasets.
- Updated SQL hub, Database Fundamentals page, all eight SQL lesson pages and the guided Practice Lab page with links into the editor.

## The three original datasets

All data is fictional and generated specifically for StratoCrux. No third-party or public dataset is used.

- Commerce: customers, categories, products, orders, order_items, payments.
- Media: viewers, titles, watch_history.
- Marketing: campaigns, contacts, campaign_touches.

Together these make 12 tables in one in-browser PostgreSQL database.

## Deployment

Merge the contents of this ZIP into the existing repository. Do not replace the entire `data` folder or `data/sql` folder. Preserve the brand assets and the existing `data/sql/practice-lab/datasets/` directory.

Commit and push to `main`. The existing `stratocrux-data` Cloudflare Pages project should automatically deploy the changes because they are under `data/`.

After deployment, open:

`https://stratocrux-data.pages.dev/sql/sql-lab/`

## Runtime dependencies

- PGlite `0.6.3`, loaded from jsDelivr.
- CodeMirror `5.65.16`, loaded from cdnjs.

The first visit requires internet access to load these browser libraries and the WebAssembly engine. The SQL engine runs in the learner's browser through a Web Worker. Queries are not sent to a StratoCrux application server.

## Sandbox behaviour

- SQL dialect: PostgreSQL.
- The database is temporary and starts in memory. Refreshing the page restores all original datasets.
- The Reset Database button rebuilds the original sample database.
- Statement timeout is set to 8 seconds; result display is capped at the first 100 rows per result set.
- A small set of administrative/file commands is blocked. Normal queries and learning-oriented DDL/DML are supported.
- The first version supports query execution, table browsing, starter queries and reset. Automated answer checking, per-exercise scoring and query history are not included yet; these can be added next.

## Package contents

The ZIP contains only the new SQL Lab folder and the existing SQL pages that need updates. It is designed to be merged into the current `stratocrux-web` repository, not to replace the full repository.
