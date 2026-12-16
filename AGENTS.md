# AI coding notes

## Mantine documentation

This web app is pinned to **Mantine 8.3.18** (`@mantine/core`, `@mantine/form`,
`@mantine/hooks`, `@mantine/modals`, `@mantine/notifications`).

Before changing Mantine components, styles, forms, hooks or theming, consult the
version-matched LLM documentation instead of the default latest docs:

- Index: <https://v8.mantine.dev/llms.txt>
- Full documentation: <https://v8.mantine.dev/llms-full.txt>
- Single page: `https://v8.mantine.dev/llms/<page>.md`
  (for example <https://v8.mantine.dev/llms/core-button.md>)

When an AI tool supports `@Docs` or `llms.txt`, attach the index URL and state
that this project uses Mantine v8.3.18.

The defaults on <https://mantine.dev/llms.txt> and `@mantine/mcp-server` index
the current Mantine v9 documentation. They are useful for discovery only and
must not be used as v8 API ground truth. There is no `/mcp` endpoint on
`v8.mantine.dev`, and the official MCP server has no v8 release. Do not enable
the v9 MCP server or the v9-only skills while this project remains on Mantine 8;
verify a Mantine API against the v8 docs or the installed
`node_modules/@mantine/*` package before using it.

## Project conventions

- The route table and sidebar menu come from the single source of truth
  `apps/web/src/routes/config.tsx`.
- Page implementations live under `apps/web/src/pages/<domain>/<page>/index.tsx`.
- Shared UI primitives live in `apps/web/src/components/common/ui.tsx`; the
  desktop app uses a fixed viewport and only data/table regions scroll.
- Web backend code lives under `apps/server`; shared TypeScript packages live
  under `packages`.
- Run `bun run check` after changes that affect TypeScript, lint, tests or build.
