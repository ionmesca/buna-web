// The person's own agent, on a Buna without the assistant: whether one has connected with a key, and
// what to ask it to plan the days ahead, in plain words with the household's own numbers. Loaded with
// Plan ahead (src/shell/plan-ahead.ts), not up front.
import type { ActionContext } from "@/actions"
import { api } from "@/backend"
import { householdDocSchema } from "@/backend/schemas/household"
import { connectedTokensSchema } from "@/backend/schemas/settings"
import type { Preferences } from "./data"

export interface OwnAgent {
	/** What the person called it: the key used last. */
	name: string
	/** The words to send it. */
	request: string
}

type Numbers = Pick<Preferences, "servings" | "weeknightMaxMinutes" | "weekendMaxMinutes">

function timeLimits({ weeknightMaxMinutes: weeknight, weekendMaxMinutes: weekend }: Numbers) {
	if (weeknight && weekend)
		return `Take up to ${weeknight} minutes on weeknights and ${weekend} at the weekend.`
	if (weeknight) return `Take up to ${weeknight} minutes on weeknights.`
	return weekend ? `Take up to ${weekend} minutes at the weekend.` : null
}

/** Only what the household chose: a number nobody set isn't mentioned. */
export function planAheadRequest(numbers: Numbers): string {
	return [
		"Plan our dinners for the next five days in Buna.",
		numbers.servings ? `Cook for ${numbers.servings}.` : null,
		timeLimits(numbers),
		"Leave what's planned already, and suggest the meals so we can confirm them.",
	]
		.filter(Boolean)
		.join(" ")
}

/** Null while no agent of theirs has connected yet. A key never used counts as none, and so does one
 *  that only reads: it can't plan. */
export async function readOwnAgent(backend: ActionContext["backend"]): Promise<OwnAgent | null> {
	const [tokens, doc] = await Promise.all([
		backend.query(api.bearerAuth.listMyConnectionTokens, {}),
		backend.query(api.households.getHousehold, {}),
	])
	const [agent] = connectedTokensSchema
		.parse(tokens)
		.filter((token) => token.lastUsedAt !== null && token.access === "full")
		.sort((a, b) => Number(b.lastUsedAt) - Number(a.lastUsedAt))
	if (!agent) return null
	const household = householdDocSchema.parse(doc)
	return {
		name: agent.label,
		request: planAheadRequest({
			servings: household?.defaultServings ?? null,
			weeknightMaxMinutes: household?.schedule?.weeknightMaxMinutes ?? null,
			weekendMaxMinutes: household?.schedule?.weekendMaxMinutes ?? null,
		}),
	}
}
