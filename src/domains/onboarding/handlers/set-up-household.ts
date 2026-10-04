// set_up_household: the headcount becomes the household's default servings, each person gets a
// section in the people notes, and each Keep off pick becomes a safety line (plan 1.7a). Safety goes
// before any suggestion, so the first plan's cards are offered against a document that already
// carries these rules (an accept re-checks the version the card was offered under).
import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api } from "@/backend"
import type { setUpHouseholdInput } from "../actions/inputs"
import { safetyLinesFor } from "../allergens"
import { peopleDocAppend } from "../rules"
import { appendToDoc } from "./context-docs"

type Input = z.output<typeof setUpHouseholdInput>

/** The safety lines the document does not hold yet, one per line. */
const missingSafety = (lines: string[]) => (content: string) => {
	const present = new Set(content.split("\n").map((line) => line.trim().toLowerCase()))
	const missing = lines.filter((line) => !present.has(line.toLowerCase()))
	return missing.length > 0 ? missing.join("\n") : null
}

const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const servings = await ctx.backend.mutation(api.households.upsertHousehold, {
			defaultServings: input.people.length,
			requestId: ctx.operationId,
		})
		const saved = fromWrite(servings, "Saved")
		if (!saved.ok) return saved
		const people = await appendToDoc(ctx, "people", (content) =>
			peopleDocAppend(content, input.people),
		)
		if (people && !people.ok) return people
		const lines = safetyLinesFor(input.keepOff ?? [])
		if (lines.length > 0) {
			const safety = await appendToDoc(ctx, "safety", missingSafety(lines))
			if (safety && !safety.ok) return safety
		}
		return { ok: true, summary: "Saved", data: { headcount: input.people.length } }
	},
}

export default handler
