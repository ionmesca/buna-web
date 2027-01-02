// One agent's tool call as a Convex query or mutation. The tools that look through Buna's own recipes
// run in custom/bunaTools.ts, which alone loads them; the rest in agents.ts. Both run this.
import { type Infer, v } from "convex/values"
import type { MutationCtx, QueryCtx } from "../_generated/server"
import { noteUse } from "./agentKeys"
import { runTool, toolNamed, worldOfKey } from "./agentTools"
import type { BunaRecipe } from "./bunaRecipes"
import { retrying, saveWorld } from "./world"

/** `args` as JSON text: an agent may send field names Convex doesn't take. */
export const call = { hash: v.string(), tool: v.string(), args: v.string() }
const answered = v.object({ text: v.string(), isError: v.boolean(), stale: v.boolean() })
type Answered = Infer<typeof answered>
interface Call {
	hash: string
	tool: string
	args: string
}

export const readCall = (
	ctx: QueryCtx,
	{ hash, tool, args }: Call,
	shelf?: BunaRecipe[],
): Promise<Answered | undefined> =>
	retrying(ctx, async () => {
		const found = await worldOfKey(ctx, hash)
		const known = toolNamed(tool)
		if (!found || !known) return undefined
		const { answer } = runTool(found.world, found.key, known, JSON.parse(args), shelf)
		return { ...answer, stale: found.key.stale }
	})

export const writeCall = (
	ctx: MutationCtx,
	{ hash, tool, args }: Call,
	shelf?: BunaRecipe[],
): Promise<Answered | undefined> =>
	retrying(ctx, async () => {
		const found = await worldOfKey(ctx, hash)
		const known = toolNamed(tool)
		if (!found || !known) return undefined
		const { world, key } = found
		const { answer, save } = runTool(world, key, known, JSON.parse(args), shelf)
		if (save) {
			if (key.stale) noteUse(world.db, key, Date.now())
			await saveWorld(ctx, world)
		}
		return { ...answer, stale: key.stale && !save }
	})
