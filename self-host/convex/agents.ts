// Where a person's own agent connects: `<this Buna>/mcp`, with a key from Settings. The protocol is in
// lib/mcp.ts and the tools in lib/agentTools.ts; here a call becomes one Convex query, or one mutation
// when the tool changes something, so it happens whole or not at all.
import { v } from "convex/values"
import { internal } from "./_generated/api"
import { httpAction, internalMutation, internalQuery } from "./_generated/server"
import { call, readCall, writeCall } from "./lib/agentCalls"
import { noteUse } from "./lib/agentKeys"
import { changesThings, listingFor, toolNamed, worldOfKey } from "./lib/agentTools"
import { sha256 } from "./lib/hash"
import { answerMcp, keyOf, type ToolListing } from "./lib/mcp"
import { retrying, saveWorld } from "./lib/world"

export const listTools = internalQuery({
	args: { hash: v.string() },
	handler: async (ctx, { hash }) =>
		retrying(ctx, async () => {
			const found = await worldOfKey(ctx, hash)
			// As text for the same reason.
			return found && { tools: JSON.stringify(listingFor(found.key)), stale: found.key.stale }
		}),
})

export const readTool = internalQuery({ args: call, handler: (ctx, sent) => readCall(ctx, sent) })
export const writeTool = internalMutation({
	args: call,
	handler: (ctx, sent) => writeCall(ctx, sent),
})

export const noteKeyUse = internalMutation({
	args: { hash: v.string() },
	handler: async (ctx, { hash }) =>
		retrying(ctx, async () => {
			const found = await worldOfKey(ctx, hash)
			if (!found?.key.stale) return
			noteUse(found.world.db, found.key, Date.now())
			await saveWorld(ctx, found.world)
		}),
})

export const agentAddress = httpAction(async (ctx, request) => {
	const own = [new URL(request.url).origin, process.env.CONVEX_SITE_URL, process.env.SITE_URL]
	const hash = await sha256(keyOf(request) ?? "")
	const used = async <Found extends { stale: boolean }>(found: Found | undefined | null) => {
		if (found?.stale) await ctx.runMutation(internal.agents.noteKeyUse, { hash })
		return found ?? null
	}
	return answerMcp(
		request,
		own.filter((origin) => origin !== undefined),
		{
			async tools() {
				const found = await used(await ctx.runQuery(internal.agents.listTools, { hash }))
				return found && (JSON.parse(found.tools) as ToolListing[])
			},
			async call(name, args) {
				const tool = toolNamed(name)
				// Only a real key learns which tools there are.
				if (!tool)
					return (await ctx.runQuery(internal.agents.listTools, { hash })) ? undefined : null
				const sent = { hash, tool: name, args: JSON.stringify(args) }
				const { readTool, writeTool } = internal.agents
				const { read, write } = internal.custom.bunaTools
				const found = await used(
					changesThings(tool)
						? await ctx.runMutation(tool.shelf ? write : writeTool, sent)
						: await ctx.runQuery(tool.shelf ? read : readTool, sent),
				)
				return found && { text: found.text, isError: found.isError }
			},
		},
	)
})
