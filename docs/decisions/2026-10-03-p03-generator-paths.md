# Generators live under scripts/generators

- Date: 2026-10-04 (P0.3)
- Context: The plan names `scripts/api-gen.ts` and `scripts/mcp-gen.ts` and `bun run api:gen` /
  `mcp:gen`. P0.1 then made every generated file a `scripts/**/*.generator.ts` run by
  `check-generated` and regenerated with `bun run gen` (AGENTS.md).
- Decision: `scripts/generators/api.generator.ts` writes `src/backend/api.gen.ts` and
  `scripts/generators/mcp-vocabulary.generator.ts` writes `src/actions/mcp-vocabulary.gen.ts`, both
  from committed inputs only. No separate `api:gen` / `mcp:gen` scripts; `bun run gen` covers them.
- Consequence: A clean clone with no backend checkout passes `check-generated` (verified). The typed
  `api` omits the MCP bridge arguments (`requesterUserId`, `authProof`, `callerKind`, …) and types
  `v.any()` returns as `unknown`, so every such read needs an edge parse.
