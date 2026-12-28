// Settings › Plan, as pure functions (no React, no backend): what the plan row, the meters and the
// pack credits say, the step before checkout and the moment after it. The copy is the one
// ratified for the hosted plans in July (native BillingScreen and the July upgrade-surfaces
// decision), with December's numbers. Dates are absolute ("Resets January 1"), meters never go red
// (honey from 80%), and the allowance and the pack credits are never added into one number.
import type { PlanStatus } from "@/backend/schemas/billing"
import { packBalance } from "./pack-balance"

export type { PlanStatus }

export const PLAN_NAMES: Record<PlanStatus["plan"], string> = {
	cloud_free: "Cloud Free",
	cloud_plus: "Cloud Plus",
}

/** What Cloud Plus gives a household each month (the backend's policy, December 2026). */
export const PLUS_ALLOWANCE = { messages: 200, imports: 100 } as const
/** How many recipes Cloud Plus holds: room, not a monthly allowance. */
export const PLUS_RECIPES = "2,000"

/** Prices are set in dollars and euros; the provider charges by the buyer's country. */
export type Money = "$" | "€"

/** Euros for a browser in a European time zone, dollars elsewhere: a guess, the checkout decides. */
export function moneyFor(timeZone: string | undefined): Money {
	return timeZone?.startsWith("Europe/") ? "€" : "$"
}

const MONTH_DAY = new Intl.DateTimeFormat("en-US", {
	month: "long",
	day: "numeric",
	timeZone: "UTC",
})
const MONTH_YEAR = new Intl.DateTimeFormat("en-US", {
	month: "long",
	year: "numeric",
	timeZone: "UTC",
})

/** The 1st of the month after a usage period ("2026-12" → January 1): allowances count by month. */
export function resetsOn(period: string): string {
	const [year = 1970, month = 0] = period.split("-").map(Number)
	return MONTH_DAY.format(new Date(Date.UTC(year, month, 1)))
}

export interface PlanFacts {
	name: string
	/** Its price, then what goes with it, a line each: "Renews January 12" / "Ends January 12" is the
	 *  subscription's own date. */
	lines: string[]
}

export function planFacts(status: PlanStatus, money: Money, now: number): PlanFacts {
	// Only a live Plus subscription renews; a household back on Free keeps the old date on record.
	const renewal =
		status.plan === "cloud_plus" && status.renewsAt !== null && status.renewsAt > now
			? [`${status.ending ? "Ends" : "Renews"} ${MONTH_DAY.format(status.renewsAt)}`]
			: []
	return {
		name: PLAN_NAMES[status.plan],
		lines:
			status.plan === "cloud_plus"
				? [`${plusPrice(money)} a month`, "Tax included", ...renewal]
				: [`${money}0`],
	}
}

export type UsageRow =
	| { kind: "meter"; id: string; label: string; value: string; percent: number; near: boolean }
	| { kind: "fact"; id: string; label: string; value: string }

function meter(id: string, label: string, used: number, cap: number): UsageRow {
	const share = cap <= 0 ? 1 : used / cap
	return {
		kind: "meter",
		id,
		label,
		// Pack credits pay for what goes over, and are counted in their own bucket.
		value: `${Math.min(used, cap)} of ${cap} used`,
		percent: Math.min(100, Math.round(share * 100)),
		near: share >= 0.8,
	}
}

/** "This month", in order: messages, imports. A null limit is stated, never drawn. */
export function usageRows(status: PlanStatus): UsageRow[] {
	const { used, limits } = status
	const rows: UsageRow[] = []
	rows.push(
		limits.messages === null
			? { kind: "fact", id: "messages", label: "Agent messages", value: `${used.messages} used` }
			: meter("messages", "Agent messages", used.messages, limits.messages),
	)
	if (limits.imports !== null) rows.push(meter("imports", "Imports", used.imports, limits.imports))
	return rows
}

export const COUNT = new Intl.NumberFormat("en-US")

/** "64 of 2,000" */
export const recipesOf = (saved: number, cap: number) =>
	`${COUNT.format(saved)} of ${COUNT.format(cap)}`

/** The library against what the plan holds. It never resets, and a household back from Cloud Plus
 *  can be over it, so the real number is said. Null when the plan holds any number. */
export function recipesRow({ used, limits }: PlanStatus): UsageRow | null {
	if (limits.recipes === null) return null
	return {
		...meter("recipes", "Recipes", used.recipes, limits.recipes),
		value: `${recipesOf(used.recipes, limits.recipes)} saved`,
	}
}

export interface PackCredits {
	label: string
	note: string | null
	amount: string
}

/** Bought credits still on the balance, apart from the month's meters: they do not reset. */
export function packCredits({ packs }: PlanStatus): PackCredits | null {
	if (packs.messages <= 0) return null
	const expires = packs.expires ? Date.parse(`${packs.expires}T00:00:00Z`) : NaN
	return {
		label: "Pack credits",
		note: Number.isFinite(expires) ? `Valid through ${MONTH_YEAR.format(expires)}` : null,
		amount: `${packs.messages} message${packs.messages === 1 ? "" : "s"}`,
	}
}

/** Under the meters: when they start again, and with a pack, which is used first. */
export function monthFootnote(status: PlanStatus): string {
	const resets = `Resets ${resetsOn(status.period)}.`
	return packCredits(status)
		? `${resets} Monthly allowance is used first, then pack credits.`
		: resets
}

const SHORT_DAY = new Intl.DateTimeFormat("en-US", {
	month: "short",
	day: "numeric",
	timeZone: "UTC",
})
/** Short, so it stays on one line beside its button on a phone. */
export const boughtOn = (at: number) => `Bought ${SHORT_DAY.format(at)}`

/** What Cloud Plus gives, one figure at a time: how much, of what. */
export const PLUS_GIVES = [
	{ amount: `${PLUS_ALLOWANCE.messages}`, what: "messages" },
	{ amount: `${PLUS_ALLOWANCE.imports}`, what: "imports" },
	{ amount: PLUS_RECIPES, what: "recipes" },
] as const

export const plusPrice = (money: Money) => `${money}8`

/** The step before the provider's checkout: the final, tax-inclusive price, said before the card. */
export function preCheckout(money: Money, now: number) {
	// The same day next month in the buyer's own calendar; January 31 renews on February 28.
	const date = new Date(now)
	const lastDay = new Date(Date.UTC(date.getFullYear(), date.getMonth() + 2, 0)).getUTCDate()
	const next = Date.UTC(date.getFullYear(), date.getMonth() + 1, Math.min(date.getDate(), lastDay))
	return {
		title: PLAN_NAMES.cloud_plus,
		covers: "One plan covers everyone in your household.",
		price: plusPrice(money),
		/** Under the price: it is the final number. */
		per: "a month, tax included",
		confirm: "Continue to checkout",
		terms: [`Renews ${MONTH_DAY.format(next)}. Cancel anytime.`, "Payments handled by Polar."],
	}
}

export type CheckoutOutcome = "success" | "pack_success"

/**
 * Whether what was just bought is on the household yet. The page's address only says checkout sent
 * the person back; the provider tells the backend a moment later, and only then is it true.
 */
export function hasLanded(
	outcome: CheckoutOutcome,
	status: PlanStatus,
	/** Pack credits the household had before it left for checkout. */
	packBalanceBefore = 0,
): boolean {
	return outcome === "success"
		? status.plan === "cloud_plus"
		: packBalance(status) > packBalanceBefore
}

const LANDING_BODY = "This page updates by itself. You can keep using Buna meanwhile."
/** Back from checkout, until it lands (usually a few seconds). */
export const CHECKOUT_LANDING: typeof CHECKOUT_RETURN = {
	success: { title: "Setting up Cloud Plus", body: LANDING_BODY },
	pack_success: { title: "Adding your pack", body: LANDING_BODY },
}

/** The moment it has landed: it reassures, it does not sell. */
export const CHECKOUT_RETURN: Record<CheckoutOutcome, { title: string; body: string }> = {
	success: {
		title: "You're on Cloud Plus",
		body: `Everyone in your household now has ${PLUS_ALLOWANCE.messages} messages and ${PLUS_ALLOWANCE.imports} imports a month, and room for ${PLUS_RECIPES} recipes.`,
	},
	pack_success: {
		title: "Your pack is ready",
		body: "The credits are on your household balance. They are used after your monthly allowance, and they stay valid for about 12 months.",
	},
}
