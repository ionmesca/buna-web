// The later WebMCP bridge's mapping, pure (plan 1.8; scout/webmcp.md): an action becomes a
// `document.modelContext` tool. Nothing here touches `document`; a later bridge registers these per
// mounted route with an AbortSignal. Risk maps to annotations (read → readOnlyHint; consequential
// and destructive → consequentialHint), `untrusted` to untrustedContentHint, and `agent: false`
// actions are never offered. `execute` goes through the same runner as a click, as source "webmcp",
// so the confirm dialog still gates it, and it always resolves to plain JSON within 1,500 chars.
import { type ActionDef, type ActionResult, inputSchemaOf } from "./define"
import type { Registry } from "./registry"
import type { Runner } from "./runner"

export const TOOL_RESULT_LIMIT = 1500

export interface ModelContextToolAnnotations {
	readOnlyHint: boolean
	consequentialHint: boolean
	untrustedContentHint: boolean
}

export type ToolResult =
	| ActionResult
	| (Omit<ActionResult & { ok: true }, "data"> & { truncated: true })

export interface ModelContextTool {
	name: string
	title: string
	description: string
	inputSchema: Record<string, unknown>
	annotations: ModelContextToolAnnotations
	execute(input: unknown, options?: { signal?: AbortSignal }): Promise<ToolResult>
}

/** Keeps a result within the tool output guidance by dropping `data` (the summary stays). */
function capped(result: ActionResult): ToolResult {
	if (JSON.stringify(result).length <= TOOL_RESULT_LIMIT || !result.ok) return result
	const { data: _data, ...rest } = result
	return { ...rest, truncated: true }
}

export function toModelContextTool(
	def: ActionDef,
	runner: Pick<Runner, "run">,
): ModelContextTool | null {
	if (def.agent === false) return null
	return {
		name: def.name,
		title: def.title,
		description: def.description,
		inputSchema: inputSchemaOf(def),
		annotations: {
			readOnlyHint: def.risk === "read",
			consequentialHint: def.risk === "consequential-write" || def.risk === "destructive-write",
			untrustedContentHint: def.untrusted === true,
		},
		execute: async (input, options) =>
			capped(await runner.run(def.name, input, { source: "webmcp", signal: options?.signal })),
	}
}

export function toModelContextTools(
	registry: Registry,
	runner: Pick<Runner, "run">,
): ModelContextTool[] {
	return registry
		.list()
		.map((def) => toModelContextTool(def, runner))
		.filter((tool): tool is ModelContextTool => tool !== null)
}
