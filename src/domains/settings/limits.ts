// Where a limit ran out, as pure functions (no React, no backend): what the Plan page says when a
// person arrives from a blocked message, voice start or import (/settings/plan?limit=). The copy is
// the July-ratified wall copy with December's numbers. Titles name the rhythm ("That's all 10
// messages for December"), never the failure. The options are what this household can actually do
// next: Cloud Plus only for a Free household, and a pack only where a pack holds what ran out.
import { type Money, PLAN_NAMES, PLUS_ALLOWANCE, type PlanStatus, resetsOn } from "./plan"

export const LIMITS = ["messages", "voice", "imports"] as const
export type Limit = (typeof LIMITS)[number]

export type LimitOption = { kind: "plus" } | { kind: "pack"; pack: "small" | "large" }

export interface LimitNotice {
	title: string
	body: string
	options: Array<LimitOption & { label: string }>
	/** Said under the options whenever a pack is on offer. */
	footnote: string | null
}

export const PACK_VALIDITY = "Pack credits stay valid for about 12 months."

const MONTH = new Intl.DateTimeFormat("en-US", { month: "long", timeZone: "UTC" })

function monthOf(period: string): string {
	const [year = 1970, month = 1] = period.split("-").map(Number)
	return MONTH.format(new Date(Date.UTC(year, month - 1, 1)))
}

/**
 * What this month left of one allowance, when it is really used up: the cap, or null when it is
 * unlimited, not reached yet (an old link, a new month), or a pack still covers it.
 */
export function capReached(limit: Limit, status: PlanStatus): number | null {
	const cap = status.limits[limit]
	if (cap === null || status.used[limit] < cap) return null
	if (limit === "messages" && status.packs.messages > 0) return null
	if (limit === "voice" && status.packs.voice > 0) return null
	return cap
}

/** The notice for an allowance that ran out, or null when it hasn't (see `capReached`). */
export function limitNotice(limit: Limit, status: PlanStatus, money: Money): LimitNotice | null {
	const cap = capReached(limit, status)
	if (cap === null) return null
	const month = monthOf(status.period)
	const reset = resetsOn(status.period)
	const free = status.plan === "cloud_free"
	const plus = { kind: "plus" as const, label: "Get Cloud Plus" }
	const small = {
		kind: "pack" as const,
		pack: "small" as const,
		label: `Get a ${money}5 pack: 40 voice minutes`,
	}
	const large = {
		kind: "pack" as const,
		pack: "large" as const,
		label: `Get a ${money}10 pack: 100 messages and 90 voice minutes`,
	}
	const notice = (title: string, body: string, options: LimitNotice["options"]): LimitNotice => ({
		title,
		body,
		options,
		footnote: options.some((option) => option.kind === "pack") ? PACK_VALIDITY : null,
	})
	if (limit === "imports")
		return free
			? notice(
					`That's all ${cap} imports for ${month}`,
					`Imports reset ${reset}. Cloud Plus gives you ${PLUS_ALLOWANCE.imports} a month, and everything already in your library stays where it is.`,
					[plus],
				)
			: notice(
					`You've used ${month}'s ${cap} imports`,
					`Imports reset ${reset}. Everything already in your library stays where it is.`,
					[],
				)
	if (limit === "messages")
		return free
			? notice(
					`That's all ${cap} messages for ${month}`,
					`They reset ${reset}. Cloud Plus gives you ${PLUS_ALLOWANCE.messages} messages a month and voice.`,
					[plus, large],
				)
			: notice(
					`You've used ${month}'s ${cap} messages`,
					`Messages reset ${reset}. A pack adds more now.`,
					[large],
				)
	if (!free)
		return notice(
			`You've used ${month}'s ${cap} voice minutes`,
			`Minutes reset ${reset}, and text chat still works in the meantime. A pack adds more now.`,
			[small, large],
		)
	// Free has no voice of its own: minutes used this month came from a pack.
	if (status.used.voice > 0)
		return notice(
			"You're out of voice minutes",
			"That pack is used up. Cloud Plus refills voice every month, or grab another pack.",
			[plus, small],
		)
	return notice(
		`Voice comes with ${PLAN_NAMES.cloud_plus}`,
		`Cloud Plus includes ${PLUS_ALLOWANCE.voice} voice minutes a month. Or try it with a one-time pack.`,
		[plus, small],
	)
}
