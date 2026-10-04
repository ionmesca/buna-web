// accept_invite: a signed-in person joins the household of the invite link they opened
// (`householdInvites:acceptInvite`; already a member answers the same). Refusals are thrown domain
// errors; the ones a person can meet get invite copy, everything else keeps the runner's mapping.
import type { z } from "zod"
import type { ActionHandler } from "@/actions"
import { api, toUserFacingError } from "@/backend"
import type { acceptInviteInput } from "../inputs"

type Input = z.output<typeof acceptInviteInput>

const COPY: Record<string, string> = {
	not_found: "This invite link doesn't work. Ask for a new one.",
	gone: "This invite can't be used anymore. Ask for a new one.",
	forbidden: "This invite was sent to a different email address.",
}

const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		let raw: unknown
		try {
			raw = await ctx.backend.mutation(api.householdInvites.acceptInvite, {
				token: input.token.trim(),
			})
		} catch (error) {
			const mapped = toUserFacingError(error)
			const message = COPY[mapped.code]
			if (mapped.outcome === "unknown" || !message) throw error
			return { ok: false, code: mapped.code, message }
		}
		const householdId = (raw as { householdId?: unknown } | null)?.householdId
		return {
			ok: true,
			summary: "You joined the household",
			data: { householdId: typeof householdId === "string" ? householdId : null },
		}
	},
}

export default handler
