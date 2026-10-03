# The MCP vocabulary is read by tests and the future bridge, not the app

- Date: 2026-10-04 (P0.3)
- Context: Actions reuse the backend MCP tool names (ADR 0005). The MCP descriptions run past 500
  characters, some contain em dashes, and the full catalogue is 63 KB.
- Decision: Every action writes its own title and "Use when …" description. `mcp-vocabulary.gen.ts`
  is imported only by `src/app/catalog.test.ts` (and later the WebMCP bridge), which holds an
  MCP-named action to the tool's phase, risk, idempotency hint and input shape: web properties are a
  subset of the MCP properties with the same JSON types, web-required fields are MCP-required, and
  `natural`/`key` idempotency needs the tool's `idempotentHint`. `replayKey` stays MCP-only.
- Consequence: The first chunk never carries the catalogue. AGENTS.md's "names a Convex function"
  is read as "through the typed `api` from `@/backend`": domain handlers write
  `api.shoppingItems.toggleItem`, never a string name. Suggested wording for the Lead: "imports
  convex/*, … or calls a Convex function except through `@/backend`'s typed `api`".
