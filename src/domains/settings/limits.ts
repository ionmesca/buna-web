// Where a limit ran out, as pure functions (no React, no backend): what the Plan page says when a
// person arrives from a blocked message or import (/settings/plan?limit=). The copy is the
// July-ratified wall copy with December's numbers. Titles name the rhythm ("That's all 10
// messages for December"), never the failure. A full library doesn't come back by itself, so it says
// how to make room, in the iPhone app's words. The options are what this household can actually do
// next: Cloud Plus only for a Free household, and the pack only for messages.
import {
	COUNT,
	type Money,
	PLAN_NAMES,
	PLUS_ALLOWANCE,
	PLUS_GIVES,
	PLUS_RECIPES,
	type PlanStatus,
	plusPrice,
	recipesOf,
	resetsOn,
} from "./plan"

/** What a month gives. */
const MONTHLY = ["messages", "imports"] as const
export const LIMITS = [...MONTHLY, "recipes"] as const
export type Limit = (typeof LIMITS)[number]

/** One thing to buy, in the parts a person compares: what it is, what is in it, the price. */
export interface LimitOffer {
	what: string
	detail: string | null
	price: string
	/** Said after the price: how often it is paid. */
	per: string
}

export type LimitOption = { kind: "plus" | "pack" } & LimitOffer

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

/** What the one pack holds (the backend's policy). */
export const PACK_MESSAGES = 200

export const PACK_VALIDITY = "Pack credits stay valid for about 12 months."

const MONTH = new Intl.DateTimeFormat("en-US", { month: "long", timeZone: "UTC" })

function monthOf(period: string): string {
	const [year = 1970, month = 1] = period.split("-").map(Number)
	return MONTH.format(new Date(Date.UTC(year, month - 1, 1)))
}

/**
 * The cap of an allowance that is really used up, or of a full library. Null when it is unlimited,
 * not reached yet (an old link, a new month), or a pack still covers it.
 */
export function capReached(limit: Limit, status: PlanStatus): number | null {
	const cap = status.limits[limit]
	if (cap === null || status.used[limit] < cap) return null
	if (limit === "messages" && status.packs.messages > 0) return null
	return cap
}

/**
 * Whether the month shows on the cake: on Plus once one of its allowances is used up (a slice is
 * gone), on Free once all of them are (crumbs).
 */
export function monthEaten(status: PlanStatus): boolean {
	const gone = MONTHLY.filter((limit) => capReached(limit, status) !== null)
	return status.plan === "cloud_plus" ? gone.length > 0 : gone.length === MONTHLY.length
}

function offers(money: Money) {
	const plus: LimitOption = {
		kind: "plus",
		what: PLAN_NAMES.cloud_plus,
		detail: PLUS_GIVES.map(({ amount, what }) => `${amount} ${what}`).join(", "),
		price: plusPrice(money),
		per: "a month",
	}
	const pack: LimitOption = {
		kind: "pack",
		what: `${PACK_MESSAGES} messages`,
		detail: null,
		price: `${money}5`,
		per: "once",
	}
	return { plus, pack }
}

/** The notice for an allowance that ran out, or null when it hasn't (see `capReached`). */
export function limitNotice(limit: Limit, status: PlanStatus, money: Money): LimitNotice | null {
	const cap = capReached(limit, status)
	if (cap === null) return null
	const month = monthOf(status.period)
	const reset = resetsOn(status.period)
	const free = status.plan === "cloud_free"
	const { plus, pack } = offers(money)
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
	if (limit === "recipes") {
		const over = status.used.recipes > cap
		const title = `You've saved ${over ? COUNT.format(status.used.recipes) : recipesOf(cap, cap)} recipes`
		const body = over
			? `${PLAN_NAMES[status.plan]} holds ${COUNT.format(cap)}. You keep them all, and archiving some makes room for new ones.`
			: "Archive a few to make room. Nothing is deleted, and you can bring a recipe back whenever there's room."
		return free
			? notice(title, body, `${body} Cloud Plus holds ${PLUS_RECIPES}.`, [plus])
			: notice(title, body, body, [])
	}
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
	return free
		? notice(
				`That's all ${cap} messages for ${month}`,
				`They reset ${reset}.`,
				`They reset ${reset}. Cloud Plus gives you ${PLUS_ALLOWANCE.messages} messages a month.`,
				[plus, pack],
			)
		: notice(
				`You've used ${month}'s ${cap} messages`,
				`Messages reset ${reset}.`,
				`Messages reset ${reset}. A pack adds more now.`,
				[pack],
			)
}
