// Where a limit ran out, as pure functions (no React, no backend): what the Plan page says when a
// person arrives from a blocked message, voice start or import (/settings/plan?limit=). The copy is
// the July-ratified wall copy with December's numbers. Titles name the rhythm ("That's all 10
// messages for December"), never the failure. The options are what this household can actually do
// next: Cloud Plus only for a Free household, and a pack only where a pack holds what ran out.
import {
	type Money,
	PLAN_NAMES,
	PLUS_ALLOWANCE,
	PLUS_GIVES,
	type PlanStatus,
	plusPrice,
	resetsOn,
} from "./plan"

export const LIMITS = ["messages", "voice", "imports"] as const
export type Limit = (typeof LIMITS)[number]

/** One thing to buy, in the parts a person compares: what it is, what else is in it, the price. */
export interface LimitOffer {
	what: string
	/** The rest of what is in it, under the first. */
	detail: string | null
	price: string
	/** Said after the price where it isn't paid once. */
	per: string | null
}

export type LimitOption = ({ kind: "plus" } | { kind: "pack"; pack: "small" | "large" }) &
	LimitOffer

export interface LimitNotice {
	title: string
	/** When it is back, and what still works: beside the options, which say the rest. */
	body: string
	/** The words for a person who isn't shown the options (the money is the owner's). */
	alone: string
	options: LimitOption[]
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

/**
 * Whether the month shows on the cake: on Plus once one of its allowances is used up (a slice is
 * gone), on Free once all of them are (crumbs). Voice on Free was never there to use up.
 */
export function monthEaten(status: PlanStatus): boolean {
	const given = LIMITS.filter((limit) => status.limits[limit] !== 0)
	const gone = given.filter((limit) => capReached(limit, status) !== null)
	return status.plan === "cloud_plus" ? gone.length > 0 : gone.length === given.length
}

function offers(limit: Limit, money: Money) {
	const plus: LimitOption = {
		kind: "plus",
		what: PLAN_NAMES.cloud_plus,
		detail: PLUS_GIVES.map(({ amount, what }) => `${amount} ${what}`).join(", "),
		price: plusPrice(money),
		per: "a month",
	}
	const small: LimitOption = {
		kind: "pack",
		pack: "small",
		what: "40 voice minutes",
		detail: null,
		price: `${money}5`,
		per: null,
	}
	// What ran out leads; the large pack holds both.
	const held = ["100 messages", "90 voice minutes"]
	const [first = "", second = ""] = limit === "voice" ? held.reverse() : held
	const large: LimitOption = {
		kind: "pack",
		pack: "large",
		what: first,
		detail: `and ${second}`,
		price: `${money}10`,
		per: null,
	}
	return { plus, small, large }
}

/** The notice for an allowance that ran out, or null when it hasn't (see `capReached`). */
export function limitNotice(limit: Limit, status: PlanStatus, money: Money): LimitNotice | null {
	const cap = capReached(limit, status)
	if (cap === null) return null
	const month = monthOf(status.period)
	const reset = resetsOn(status.period)
	const free = status.plan === "cloud_free"
	const { plus, small, large } = offers(limit, money)
	const notice = (
		title: string,
		body: string,
		alone: string,
		options: LimitOption[],
	): LimitNotice => ({
		title,
		body,
		alone,
		options,
		footnote: options.some((option) => option.kind === "pack") ? PACK_VALIDITY : null,
	})
	if (limit === "imports") {
		const body = `Imports reset ${reset}. Everything already in your library stays where it is.`
		return free
			? notice(
					`That's all ${cap} imports for ${month}`,
					body,
					`Imports reset ${reset}. Cloud Plus gives you ${PLUS_ALLOWANCE.imports} a month, and everything already in your library stays where it is.`,
					[plus],
				)
			: notice(`You've used ${month}'s ${cap} imports`, body, body, [])
	}
	if (limit === "messages")
		return free
			? notice(
					`That's all ${cap} messages for ${month}`,
					`They reset ${reset}.`,
					`They reset ${reset}. Cloud Plus gives you ${PLUS_ALLOWANCE.messages} messages a month and voice.`,
					[plus, large],
				)
			: notice(
					`You've used ${month}'s ${cap} messages`,
					`Messages reset ${reset}.`,
					`Messages reset ${reset}. A pack adds more now.`,
					[large],
				)
	if (!free) {
		const body = `Minutes reset ${reset}, and text chat still works in the meantime.`
		return notice(
			`You've used ${month}'s ${cap} voice minutes`,
			body,
			`${body} A pack adds more now.`,
			[small, large],
		)
	}
	// Free has no voice of its own: minutes used this month came from a pack.
	if (status.used.voice > 0) {
		const body = "That pack is used up. Cloud Plus refills voice every month, or grab another pack."
		return notice("You're out of voice minutes", body, body, [plus, small])
	}
	return notice(
		`Voice comes with ${PLAN_NAMES.cloud_plus}`,
		"Or try it with a one-time pack.",
		`Cloud Plus includes ${PLUS_ALLOWANCE.voice} voice minutes a month. Or try it with a one-time pack.`,
		[plus, small],
	)
}
