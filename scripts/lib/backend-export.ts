#!/usr/bin/env bun
// Runs INSIDE the backend checkout (cwd = BACKEND_DIR), started by scripts/inputs-refresh.ts.
// Imports the backend's own MCP registry, tool catalogue and golden chat-stream fixtures, and
// prints them as one JSON document on stdout. Reads source files only: no deployment, no network.
const dir = process.cwd()

await import(`${dir}/convex/mcp/tools/index.ts`) // registers every tool with the registry
const registry = await import(`${dir}/convex/mcp/toolRegistry.ts`)
const catalog = await import(`${dir}/packages/buna-core/src/tool-catalog.mjs`)
const fixtures = await import(`${dir}/convex/agent/contract/fixtures.ts`)

interface RegisteredTool {
	name: string
	description: string
	inputSchema: unknown
	annotations?: { idempotentHint?: boolean }
	capability: {
		riskTier: string
		idempotency: string
		concurrency: string
		recovery: { class: string }
		errors: string[]
	}
}

const toolCatalog = catalog.TOOL_CATALOG as Record<string, { phase?: string }>
const tools = (registry.listTools() as RegisteredTool[]).map((tool) => ({
	name: tool.name,
	phase: toolCatalog[tool.name]?.phase ?? null,
	risk: tool.capability.riskTier,
	idempotentHint: tool.annotations?.idempotentHint === true,
	concurrency: tool.capability.concurrency,
	recovery: tool.capability.recovery.class,
	errors: tool.capability.errors,
	description: tool.description,
	inputSchema: tool.inputSchema,
}))

const sse = Object.fromEntries(
	Object.entries(fixtures.AGENT_GOLDEN_FIXTURES as Record<string, unknown[]>).map(
		([name, parts]) => [name, fixtures.encodeAgentSSE(parts) as string],
	),
)

process.stdout.write(
	JSON.stringify({ tools, retired: Object.keys(registry.RETIRED_TOOLS).sort(), sse }),
)
