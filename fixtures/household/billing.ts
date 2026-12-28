// The household on Buna's hosted plans, for tests, stories and the demo (`?demo=free`, `?demo=plus`):
// what `billing:getStatus` answers on Cloud Free close to its limits, and on Cloud Plus partway
// through a month with pack messages left. Numbers follow the hosted plans (Free: 10 messages and
// 10 imports a month, 100 recipes; Plus: 200, 100 and 2,000, and voice minutes the web doesn't show).
import type { FakeDb } from "../../src/backend/fake"
import type { SeededHousehold } from "./index"

export type HostedPlan = "free" | "plus"

const DAY = 24 * 3_600_000

/** One purchase the viewer may still withdraw from, as getStatus lists it. */
const bought = (kind: "plus" | "pack", at: number) => ({
	kind,
	id: `${kind === "plus" ? "sub" : "order"}_${at}`,
	purchasedAt: at,
	until: at + 18 * DAY,
})

const period = (now: number) => new Date(now).toISOString().slice(0, 7)

export function billingStatusFor(
	plan: HostedPlan,
	options: { now: number; householdId: string; ownerUserId: string },
) {
	const free = plan === "free"
	const usage = free
		? { agentCalls: 8, voiceMinutes: 0, imports: 10 }
		: { agentCalls: 142, voiceMinutes: 24, imports: 31 }
	const limits = free
		? { agentCallsPerPeriod: 10, voiceMinutesPerPeriod: 0, importsPerPeriod: 10 }
		: { agentCallsPerPeriod: 200, voiceMinutesPerPeriod: 30, importsPerPeriod: 100 }
	return {
		householdId: options.householdId,
		plan: free ? "cloud_free" : "cloud_plus",
		provider: free ? null : "polar",
		billingEnabled: true,
		billingConfigured: true,
		agentAccess: true,
		usage: { activeRecipes: 64, ...usage, agentCallPeriod: period(options.now) },
		limits: { activeRecipes: free ? 100 : 2000, ...limits, proactivePlanning: !free },
		credits: {
			monthlyAllowanceRemaining: {
				agentMessages: limits.agentCallsPerPeriod - usage.agentCalls,
				voiceMinutes: limits.voiceMinutesPerPeriod - usage.voiceMinutes,
			},
			packBalances: { agentMessages: free ? 0 : 120, voiceMinutes: 0 },
			nearestPackExpiryDate: free
				? null
				: new Date(options.now + 330 * DAY).toISOString().slice(0, 10),
		},
		billing: {
			status: free ? null : "active",
			currentPeriodEnd: free ? null : options.now + 18 * DAY,
			cancelAtPeriodEnd: false,
			billingOwnerUserId: free ? null : options.ownerUserId,
			withdrawable: free ? [] : [bought("plus", options.now - 13 * DAY)],
		},
		actions: {
			// The owner may start a checkout on either plan: Plus on Free, a pack on both.
			checkoutAvailable: true,
			canBuyPacks: true,
			portalAvailable: !free,
			manageUrlAvailable: !free,
		},
	}
}

/** The household on a hosted plan, Ana its owner (the fake getStatus reads this row). */
export function seedBillingStatus(
	db: FakeDb,
	seeded: SeededHousehold,
	plan: HostedPlan,
	now: number,
): void {
	db.insert(
		"billingStatus",
		billingStatusFor(plan, {
			now,
			householdId: seeded.householdId,
			ownerUserId: seeded.userIds.ana,
		}),
	)
}

type BillingRow = ReturnType<typeof billingStatusFor> & { _id: string }

/** The provider told the backend: the household is on Cloud Plus from now, this month's use kept.
 *  Live queries hear of it on `fake.refresh()`, as they would from the server. */
export function landPlus(db: FakeDb, now = Date.now()): void {
	const row = db.all("billingStatus")[0] as BillingRow | undefined
	if (!row) return
	const plus = billingStatusFor("plus", {
		now,
		householdId: row.householdId,
		ownerUserId: String(db.all("users")[0]?._id ?? ""),
	})
	db.patch(row._id as never, {
		...plus,
		usage: row.usage,
		credits: {
			...row.credits,
			monthlyAllowanceRemaining: {
				agentMessages: Math.max(0, plus.limits.agentCallsPerPeriod - row.usage.agentCalls),
				voiceMinutes: Math.max(0, plus.limits.voiceMinutesPerPeriod - row.usage.voiceMinutes),
			},
		},
		billing: {
			...plus.billing,
			currentPeriodEnd: now + 31 * DAY,
			withdrawable: [bought("plus", now), ...row.billing.withdrawable],
		},
	})
}

/** The provider told the backend: the pack is on the household's balance. */
export function landPack(db: FakeDb, now = Date.now()): void {
	const row = db.all("billingStatus")[0] as BillingRow | undefined
	if (!row) return
	const { agentMessages, voiceMinutes } = row.credits.packBalances
	db.patch(row._id as never, {
		credits: {
			...row.credits,
			packBalances: { agentMessages: agentMessages + 200, voiceMinutes },
			nearestPackExpiryDate:
				row.credits.nearestPackExpiryDate ?? new Date(now + 365 * DAY).toISOString().slice(0, 10),
		},
		billing: {
			...row.billing,
			withdrawable: [bought("pack", now), ...row.billing.withdrawable],
		},
	})
}

export type Allowance = "messages" | "imports" | "recipes"

const USAGE_KEY = {
	messages: "agentCalls",
	imports: "imports",
	recipes: "activeRecipes",
} as const
const LIMIT_KEY = {
	messages: "agentCallsPerPeriod",
	imports: "importsPerPeriod",
	recipes: "activeRecipes",
} as const

/** One allowance used up (or the library full), and no pack covering it: how a person arrives from a
 *  limit (`/settings/plan?limit=`, the demo's `?demo=plus&limit=messages`). */
export function spendAllowance(db: FakeDb, allowance: Allowance): void {
	const row = db.all("billingStatus")[0] as BillingRow | undefined
	if (!row) return
	const cap = row.limits[LIMIT_KEY[allowance]]
	const { packBalances, monthlyAllowanceRemaining } = row.credits
	const none = allowance === "messages" ? { agentMessages: 0 } : {}
	db.patch(row._id as never, {
		usage: { ...row.usage, [USAGE_KEY[allowance]]: cap },
		credits: {
			...row.credits,
			packBalances: { ...packBalances, ...none },
			monthlyAllowanceRemaining: { ...monthlyAllowanceRemaining, ...none },
		},
	})
}
