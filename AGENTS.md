# AI coding notes

## Mantine documentation

The web app uses **Mantine 9.9.1** (`@mantine/core`, `@mantine/form`,
`@mantine/hooks`, `@mantine/modals`, `@mantine/notifications`). Keep these five
packages on the same version.

- Documentation index: <https://mantine.dev/llms.txt>
- Full documentation: <https://mantine.dev/llms-full.txt>
- Single page Markdown: `https://mantine.dev/llms/<page>.md`
  (for example <https://mantine.dev/llms/core-button.md>)
- 8.x → 9.x migration guide: <https://mantine.dev/llms/guides-8x-to-9x.md>

The Mantine MCP server is configured for common clients:

- Claude Code and other clients reading `.mcp.json`
- Cursor: `.cursor/mcp.json`
- GitHub Copilot in VS Code: `.vscode/mcp.json`
- Codex CLI: run `codex mcp add mantine -- npx -y @mantine/mcp-server`

Use official Mantine skills installed under `.agents/skills/` (pinned in
`skills-lock.json`). Load `mantine-ui` for all web UI work and pair it with
`mantine-form`, `mantine-combobox`, `mantine-custom-components`,
`mantine-theming` or `mantine-testing` when relevant. These skills track the
latest Mantine guidance; if they conflict with the installed v9.9.1, trust the
current v9 documentation and package types.

Before handing back a UI change, run the Mantine UI checker and address
applicable findings:

```bash
node .agents/skills/mantine-ui/scripts/check.mjs apps/web/src
```

The `oxc-parser` dev dependency is installed for this checker.

## Visual consistency

Preserve the existing visual style when sharing components or consolidating CSS.
Keep the current colors, light and subtle variants, typography, spacing, and
navigation states. Use the existing pages as the visual baseline in both color
schemes. Review style-only checker findings against that baseline. Limit layout
changes to the breakpoints affected by clipping or overflow.

## Project conventions

- The route table and sidebar menu come from the single source of truth
  `apps/web/src/routes/config.tsx`.
- Page implementations live under `apps/web/src/pages/<domain>/<page>/index.tsx`.
- Shared UI primitives live in `apps/web/src/components/common/ui.tsx`; the
  desktop app uses a fixed viewport and only data/table regions scroll.
- Web backend code lives under `apps/server`; shared TypeScript packages live
  under `packages`.
- Run `bun run check` after changes that affect TypeScript, lint, tests or build.
