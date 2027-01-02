// Runs one agent's tool call: who the key belongs to, whether its input fits, then the tool on the
// household as that person sees it. A refusal the agent can act on is an answer; anything else throws.
import { ConvexError } from "convex/values"
import type { QueryCtx } from "../_generated/server"
import { logAgentChange } from "./agentActivity"
import type { AgentHome, AgentTool, ReadTool, WriteTool } from "./agentHome"
import { type AgentKey, findKey } from "./agentKeys"
import { KITCHEN_READS, KITCHEN_WRITES } from "./agentKitchen"
import { READ_TOOLS } from "./agentReads"
import { WRITE_TOOLS } from "./agentWrites"
import type { BunaRecipe } from "./bunaRecipes"
import { inHousehold } from "./home"
import { runRule } from "./host"
import type { ToolAnswer, ToolListing } from "./mcp"
import { OFF_ROWS } from "./policy"
import { checkInput } from "./toolInput"
import { loadWorld, type World } from "./world"

const TOOLS = [...READ_TOOLS, ...KITCHEN_READS, ...KITCHEN_WRITES, ...WRITE_TOOLS] as AgentTool[]
const BY_NAME = new Map(TOOLS.map((tool) => [tool.name, tool]))

export const toolNamed = (name: string): AgentTool | undefined => BY_NAME.get(name)
export const changesThings = (tool: AgentTool): tool is WriteTool => "write" in tool

/** The tools a key may use, as a client lists them: always in this order. */
export const listingFor = (key: AgentKey): ToolListing[] =>
	TOOLS.filter((tool) => key.access === "full" || !changesThings(tool)).map((tool) => ({
		name: tool.name,
		title: tool.title,
		description: tool.description,
		inputSchema: tool.input,
		annotations: changesThings(tool)
			? {
					readOnlyHint: false,
					destructiveHint: tool.destructive === true,
					idempotentHint: tool.idempotent === true,
					openWorldHint: false,
				}
			: { readOnlyHint: true, openWorldHint: false },
	}))

/** The household as the key's person sees it, or undefined when the key opens nothing. */
export async function worldOfKey(
	ctx: QueryCtx,
	hash: string,
): Promise<{ world: World; key: AgentKey } | undefined> {
	const world = await loadWorld(ctx, { ...OFF_ROWS, fakeSession: { userId: "nobody" } })
	const key = findKey(world.db, hash, Date.now())
	if (!key || !world.db.get(key.userId) || !inHousehold(world.db, key.userId)) return undefined
	world.db.patch("fakeSession_virtual", { userId: key.userId })
	return { world, key }
}

const newRunId = () =>
	`agent_${Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("")}`

interface Outcome {
	ok?: boolean
	success?: boolean
	skipped?: unknown
	message?: string
	error?: { code: string; message: string }
}

function homeOf(world: World, key: AgentKey, shelf: BunaRecipe[], runId: string): AgentHome {
	return {
		ctx: { db: world.db, now: Date.now },
		runId,
		label: key.label,
		canChange: key.access === "full",
		shelf,
		rule(name, args) {
			// As it would arrive from the app: a field left out isn't there.
			const sent = JSON.parse(JSON.stringify(args)) as object
			const result = runRule(world, name, sent) as Record<string, unknown> & Outcome
			// A move that left some meals behind says which; its tool decides.
			const refused = result.ok === false || (result.success === false && !result.skipped)
			if (refused)
				throw new ConvexError({
					code: result.error?.code ?? "refused",
					message: result.error?.message ?? result.message ?? "Buna refused that change.",
				})
			return result
		},
	}
}

const answer = (value: unknown): ToolAnswer => ({ text: JSON.stringify(value), isError: false })
const refusal = (text: string): ToolAnswer => ({ text, isError: true })

/** Runs a tool; `shelf` is for one that asks for Buna's recipes. `save` is false when it was refused: whatever it did until then is dropped. */
export function runTool(
	world: World,
	key: AgentKey,
	tool: AgentTool,
	args: unknown,
	shelf: BunaRecipe[] = [],
): { answer: ToolAnswer; save: boolean } {
	const refused = (text: string) => ({ answer: refusal(text), save: false })
	if (changesThings(tool) && key.access !== "full")
		return refused(`The key "${key.label}" can only read. Make one with full access in Buna.`)
	const wrong = checkInput(tool.input, args)
	if (wrong) return refused(wrong)
	const earlier = changesThings(tool)
		? tool.continues?.({ db: world.db, now: Date.now }, key)
		: undefined
	const home = homeOf(world, key, shelf, earlier ?? newRunId())
	try {
		if (!changesThings(tool))
			return { answer: answer((tool as ReadTool).read(home, args as never)), save: false }
		const { answer: said, change } = tool.write(home, args as never)
		// What this call wrote to the change log, without loading the rest of it.
		const rows = [...(world.tables.get("changeRows")?.values() ?? [])].filter(
			(row) => row.runId === home.runId,
		)
		// What was so already leaves no line.
		if (!change || (rows.length === 0 && !change.keeps)) return { answer: answer(said), save: true }
		logAgentChange(home.ctx, key, home.runId, change, rows, earlier !== undefined)
		const undo = change.keeps ? {} : { runId: home.runId }
		return { answer: answer({ ...said, ...undo }), save: true }
	} catch (error) {
		// A rule's own refusal, in its words. Rows still to load, and faults, are not for the agent.
		if (!(error instanceof ConvexError)) throw error
		const { message } = error.data as { message?: string }
		return refused(message ?? "Buna refused that change.")
	}
}
