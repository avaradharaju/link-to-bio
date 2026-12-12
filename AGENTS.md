# AGENTS.md

A link-in-bio app.

- `web/`: Astro. Bun installs, builds and serves it. No API routes here.
- `api/`: Rust (axum, tokio). All data, auth and business logic.
- `factory/`: the software factory's dashboard, backlog and tests. `/factory` (in `.claude/skills/factory/`) runs a feature through spec, build, review and a risk decision. See `spec/02-factory.md`.

## Commands

Use `bun` and `bunx`, never npm, pnpm or yarn.

`make check` at the root runs these for each folder that exists:

- `web/`: `bunx astro check`, `bun run build`, `bun test`
- `api/`: `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test`
- `factory/`: `bun test`

`make dev` runs both: the page at `http://127.0.0.1:8082/avaradharaju`, the API on 8083.
`API_ADDR` sets where the API listens, and `API_URL` tells `web/` where to find it.
`WEB_PORT` and `API_PORT` move `make dev` off 8082 and 8083, to run a worktree beside `main`.

`make factory` serves the factory dashboard at `http://127.0.0.1:8084/dashboard.html`.

Done means `make check` passes with no warnings and you ran the changed page or route.

## Read before writing

- `coding_standard.md`: any code.
- `design.md`: any UI.
