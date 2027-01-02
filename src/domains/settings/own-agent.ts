// The person's own agent: whether one has connected, and what to ask it to plan the days ahead, in plain
// words with the household's own numbers and the dinners it loved. Loaded with
// Plan ahead (src/shell/plan-ahead.ts), not up front.
import type { ActionContext } from "@/actions"
import { api } from "@/backend"
import { householdDocSchema } from "@/backend/schemas/household"
import { agentOf, connectedTokensSchema, planningAgent } from "@/backend/schemas/settings"
import type { Preferences } from "./data"

export interface OwnAgent {
	/** Whose it is where the backend proved its site, else what the person called it. */
	name: string
	/** Where a new chat with it starts. */
	opens?: string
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

const inWords = (names: readonly string[]) =>
	names.length < 2 ? names.join() : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`

/** Only what the household chose and said: a number nobody set isn't mentioned. */
export function planAheadRequest(numbers: Numbers, loved: readonly string[] = []): string {
	return [
		"Plan our dinners for the next five days in Buna.",
		numbers.servings ? `Cook for ${numbers.servings}.` : null,
		timeLimits(numbers),
		loved.length ? `We loved ${inWords(loved)}, so more like that.` : null,
		"Leave what's planned already, and suggest the meals so we can confirm them.",
	]
		.filter(Boolean)
		.join(" ")
}

/** Null while no agent of theirs has connected yet. A key never used counts as none, and so does one
 *  that only reads: it can't plan. */
export async function readOwnAgent(
	backend: ActionContext["backend"],
	loved?: readonly string[],
): Promise<OwnAgent | null> {
	const [tokens, doc] = await Promise.all([
		backend.query(api.bearerAuth.listMyConnectionTokens, {}),
		backend.query(api.households.getHousehold, {}),
	])
	const agent = planningAgent(connectedTokensSchema.parse(tokens))
	if (!agent) return null
	const household = householdDocSchema.parse(doc)
	const known = agentOf(agent)
	const numbers = {
		servings: household?.defaultServings ?? null,
		weeknightMaxMinutes: household?.schedule?.weeknightMaxMinutes ?? null,
		weekendMaxMinutes: household?.schedule?.weekendMaxMinutes ?? null,
	}
	return {
		name: known?.name ?? agent.label,
		...(known?.opens ? { opens: known.opens } : {}),
		request: planAheadRequest(numbers, loved),
	}
}
