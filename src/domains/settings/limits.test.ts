import { describe, expect, test } from "vitest"
import { planStatusSchema } from "@/backend/schemas/billing"
import { billingStatusFor } from "../../../fixtures/household/billing"
import { capReached, type Limit, limitNotice, monthEaten, PACK_VALIDITY } from "./limits"
import type { Money, PlanStatus } from "./plan"

const NOW = Date.UTC(2026, 11, 25, 12)
type Raw = ReturnType<typeof billingStatusFor>

const parsed = (plan: "free" | "plus", patch: (raw: Raw) => void = () => {}) => {
	const raw = billingStatusFor(plan, { now: NOW, householdId: "h1", ownerUserId: "u_ana" })
	patch(raw)
	const value = planStatusSchema.parse(raw)
	if (!value) throw new Error("expected a plan")
	return value
}
/** Free with this month's messages used up too (the fixture stops at 8 of 10). */
const free = () =>
	parsed("free", (raw) => {
		raw.usage.agentCalls = 10
	})
/** Plus with every allowance used up and no pack left. */
const plus = () =>
	parsed("plus", (raw) => {
		raw.usage = { ...raw.usage, agentCalls: 200, imports: 100 }
		raw.credits.packBalances.agentMessages = 0
	})
const noticeFor = (limit: Limit, status: PlanStatus, money: Money) => {
	const notice = limitNotice(limit, status, money)
	if (!notice) throw new Error(`expected ${limit} to be used up`)
	return notice
}
const kinds = (notice: ReturnType<typeof noticeFor>) => notice.options.map((option) => option.kind)

describe("a limit on Free", () => {
	test("imports: the month's number, when they come back, and Cloud Plus", () => {
		const notice = noticeFor("imports", free(), "€")
		expect(notice.title).toBe("That's all 10 imports for December")
		expect(notice.body).toContain("Imports reset January 1")
		expect(kinds(notice)).toEqual(["plus"])
		expect(notice.footnote).toBeNull()
	})
	test("messages: Cloud Plus, or the pack", () => {
		const notice = noticeFor("messages", free(), "€")
		expect(notice.title).toBe("That's all 10 messages for December")
		expect(kinds(notice)).toEqual(["plus", "pack"])
		expect(notice.options[0]).toMatchObject({
			detail: "200 messages, 100 imports, 2,000 recipes",
			price: "€8",
			per: "a month",
		})
		expect(notice.options[1]).toMatchObject({
			what: "200 messages",
			detail: null,
			price: "€5",
			per: "once",
		})
		expect(notice.alone).toContain("Cloud Plus gives you 200 messages a month")
		expect(notice.footnote).toBe(PACK_VALIDITY)
	})
})

describe("a full library", () => {
	const holding = (plan: "free" | "plus", recipes: number) =>
		parsed(plan, (raw) => {
			raw.usage.activeRecipes = recipes
		})
	test("Free: how to make room, and Cloud Plus", () => {
		const notice = noticeFor("recipes", holding("free", 100), "€")
		expect(notice.title).toBe("You've saved 100 of 100 recipes")
		expect(notice.body).toContain("Archive a few to make room.")
		expect(notice.alone).toContain("Cloud Plus holds 2,000.")
		expect(kinds(notice)).toEqual(["plus"])
	})
	test("back from Cloud Plus: the number it really has, and that it keeps them", () => {
		const notice = noticeFor("recipes", holding("free", 340), "€")
		expect(notice.title).toBe("You've saved 340 recipes")
		expect(notice.body).toBe(
			"Cloud Free holds 100. You keep them all, and archiving some makes room for new ones.",
		)
	})
	test("Plus: nothing to buy", () => {
		const notice = noticeFor("recipes", holding("plus", 2000), "€")
		expect(notice.title).toBe("You've saved 2,000 of 2,000 recipes")
		expect(notice.options).toEqual([])
	})
	test("room left: no notice", () => {
		expect(limitNotice("recipes", parsed("free"), "€")).toBeNull()
	})
	test("it isn't the month, so the cake stays", () => {
		expect(monthEaten(holding("plus", 2000))).toBe(false)
	})
})

describe("a limit on Plus", () => {
	test("imports: the pack holds none, so nothing to buy", () => {
		const notice = noticeFor("imports", plus(), "€")
		expect(notice.title).toBe("You've used December's 100 imports")
		expect(notice.options).toEqual([])
		expect(notice.footnote).toBeNull()
	})
	test("messages: the pack only, never Cloud Plus again", () => {
		expect(kinds(noticeFor("messages", plus(), "€"))).toEqual(["pack"])
	})
})

describe("no notice when nothing ran out", () => {
	test("an allowance not used up yet (an old link, a new month)", () => {
		expect(capReached("messages", parsed("free"))).toBeNull()
		expect(limitNotice("imports", parsed("plus"), "€")).toBeNull()
	})
	test("a pack still covers it", () => {
		const status = parsed("plus", (raw) => {
			raw.usage.agentCalls = 200
		})
		expect(capReached("messages", status)).toBeNull()
	})
	test("an unlimited allowance", () => {
		const status = parsed("plus", (raw) => {
			;(raw.limits as { importsPerPeriod: number | null }).importsPerPeriod = null
		})
		expect(capReached("imports", status)).toBeNull()
	})
})

describe("whether the month shows on the cake", () => {
	const spent = (usage: Partial<Raw["usage"]>, packs = 0) =>
		parsed("plus", (raw) => {
			raw.usage = { ...raw.usage, ...usage }
			raw.credits.packBalances.agentMessages = packs
		})
	test("Plus: a slice goes with the first allowance used up", () => {
		expect(monthEaten(parsed("plus"))).toBe(false)
		expect(monthEaten(spent({ agentCalls: 200 }))).toBe(true)
	})
	test("a pack that covers it keeps the cake whole", () => {
		expect(monthEaten(spent({ agentCalls: 200 }, 40))).toBe(false)
	})
	test("Free: crumbs only when messages and imports are both gone", () => {
		expect(monthEaten(parsed("free"))).toBe(false)
		expect(monthEaten(free())).toBe(true)
	})
})
