// The WebMCP bridge's mapping, pure (plan 1.8; scout/webmcp.md): an action becomes a
// `document.modelContext` tool. Nothing here touches `document`; src/app/webmcp.ts registers these
// while someone is signed in. Risk maps to annotations (read → readOnlyHint; consequential
// and destructive → consequentialHint), `untrusted` to untrustedContentHint, and `agent: false`
// actions are never offered. `execute` goes through the same runner as a click, as source "webmcp",
// so the confirm dialog still gates it, and it always resolves to plain JSON within 1,500 chars.
import type { ActionDef, ActionResult } from "./define"
import { inputSchemaOf } from "./input-schema"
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

const TEXT_LIMIT = 1000
const size = (value: unknown) => JSON.stringify(value).length

/**
 * Clips `text` to at most 1,000 characters and to `budget` characters once serialized (a quote or a
 * control character grows when escaped), ending in "…" when anything was cut.
 */
function clip(text: string, budget: number): string {
	if (text.length <= TEXT_LIMIT && size(text) <= budget) return text
	let out = ""
	let used = size("…")
	for (const char of text) {
		const cost = size(char) - 2
		if (out.length + char.length >= TEXT_LIMIT || used + cost > budget) break
		out += char
		used += cost
	}
	return `${out}…`
}

/**
 * Keeps a result within the tool output guidance: drop `data` first (the summary stays), then clip
 * the summary or message to what the rest leaves room for. Codes, outcomes and the operation id
 * always survive.
 */
function capped(result: ActionResult): ToolResult {
	if (size(result) <= TOOL_RESULT_LIMIT) return result
	if (!result.ok) {
		const room = TOOL_RESULT_LIMIT - size({ ...result, message: "" }) + 2
		return { ...result, message: clip(result.message, room) }
	}
	const { data: _data, ...rest } = result
	const lean = { ...rest, truncated: true as const }
	if (size(lean) <= TOOL_RESULT_LIMIT) return lean
	const room = TOOL_RESULT_LIMIT - size({ ...lean, summary: "" }) + 2
	return { ...lean, summary: clip(lean.summary, room) }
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
