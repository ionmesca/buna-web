// undo_run: reverses every edit recorded under one run id (the backend's change log). The Undo in
// an acknowledgement runs it; so can the palette, voice or a browser agent, given a run id. Its own
// answer names an inverse run, so an undo can itself be undone.
import { z } from "zod/mini"
import { api } from "@/backend"
import { type ActionHandler, defineAction, fromWrite } from "./define"

export const undoRunInput = z.strictObject({
	runId: z
		.string()
		.check(z.minLength(1), z.describe("The run id a change returned (its receipt's undo handle).")),
	reason: z
		.optional(z.string().check(z.maxLength(200)))
		.check(z.describe("Why, in a few words. Required when an agent undoes.")),
})

const NOTHING_LEFT = "That was already undone, or there is nothing left to undo."
const CHANGED_SINCE = "Something was changed after that, so it can't be undone."
const REASON_REQUIRED = "Say why in a few words (reason)."

// Small and always needed, so it ships with the core instead of loading on first use.
const handler: ActionHandler<z.output<typeof undoRunInput>> = {
	async run(ctx, input) {
		// The MCP tool requires a reason from agents; a browser agent is held to the same rule even
		// though the backend sees the signed-in person.
		if (ctx.source === "webmcp" && !input.reason?.trim())
			return { ok: false, code: "reason_required", message: REASON_REQUIRED }
		const raw = await ctx.backend.mutation(api.changeLog.undoRunPublic, {
			runId: input.runId,
			reason: input.reason,
		})
		const done = fromWrite(raw, "Undone")
		if (!done.ok && done.code === "nothing_to_undo") return { ...done, message: NOTHING_LEFT }
		if (!done.ok && done.code === "undo_conflict") return { ...done, message: CHANGED_SINCE }
		return done
	},
}

export const undoRun = defineAction({
	name: "undo_run",
	title: "Undo a change",
	description:
		"Use when the person wants to reverse a change they or the agent just made, named by its run id. Puts back every edit recorded under that run that later changes have not overwritten.",
	phase: "review",
	input: undoRunInput,
	effect: "write",
	risk: "destructive-write",
	confirm: "undo",
	idempotent: "none",
	load: async () => ({ default: handler }),
})
