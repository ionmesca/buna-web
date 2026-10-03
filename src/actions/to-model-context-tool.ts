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

const clip = (text: string, max: number) =>
	text.length <= max ? text : `${text.slice(0, max - 1)}…`

/**
 * Keeps a result within the tool output guidance: drop `data` first (the summary stays), then clip
 * the summary or message. Codes, outcomes and the operation id always survive.
 */
function capped(result: ActionResult): ToolResult {
	const fits = (value: unknown) => JSON.stringify(value).length <= TOOL_RESULT_LIMIT
	if (fits(result)) return result
	if (!result.ok) return { ...result, message: clip(result.message, 1000) }
	const { data: _data, ...rest } = result
	const lean = { ...rest, truncated: true as const }
	return fits(lean) ? lean : { ...lean, summary: clip(lean.summary, 1000) }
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
