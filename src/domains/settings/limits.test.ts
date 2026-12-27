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
		raw.usage = { ...raw.usage, agentCalls: 200, voiceMinutes: 30, imports: 100 }
		raw.credits.packBalances = { agentMessages: 0, voiceMinutes: 0 }
	})
const noticeFor = (limit: Limit, status: PlanStatus, money: Money) => {
	const notice = limitNotice(limit, status, money)
	if (!notice) throw new Error(`expected ${limit} to be used up`)
	return notice
}
const kinds = (notice: ReturnType<typeof noticeFor>) =>
	notice.options.map((option) => (option.kind === "pack" ? option.pack : option.kind))

describe("a limit on Free", () => {
	test("imports: the month's number, when they come back, and Cloud Plus", () => {
		const notice = noticeFor("imports", free(), "€")
		expect(notice.title).toBe("That's all 10 imports for December")
		expect(notice.body).toContain("Imports reset January 1")
		expect(kinds(notice)).toEqual(["plus"])
		expect(notice.footnote).toBeNull()
	})
	test("messages: Cloud Plus, or the pack that holds messages", () => {
		const notice = noticeFor("messages", free(), "€")
		expect(notice.title).toBe("That's all 10 messages for December")
		expect(kinds(notice)).toEqual(["plus", "large"])
		expect(notice.options[0]).toMatchObject({
			detail: "200 messages, 30 voice minutes, 100 imports",
			price: "€8",
			per: "a month",
		})
		expect(notice.options[1]).toMatchObject({
			what: "100 messages",
			detail: "and 90 voice minutes",
			price: "€10",
			per: null,
		})
		expect(notice.alone).toContain("Cloud Plus gives you 200 messages a month")
		expect(notice.footnote).toBe(PACK_VALIDITY)
	})
	test("voice never bought: voice comes with Cloud Plus, or a small pack to try it", () => {
		const notice = noticeFor("voice", free(), "$")
		expect(notice.title).toBe("Voice comes with Cloud Plus")
		expect(kinds(notice)).toEqual(["plus", "small"])
		expect(notice.options[1]).toMatchObject({ what: "40 voice minutes", price: "$5" })
	})
	test("voice after a pack ran out: out of minutes", () => {
		const status = parsed("free", (raw) => {
			raw.usage.voiceMinutes = 40
		})
		expect(noticeFor("voice", status, "$").title).toBe("You're out of voice minutes")
	})
})

describe("a limit on Plus", () => {
	test("imports: no pack holds imports, so nothing to buy", () => {
		const notice = noticeFor("imports", plus(), "€")
		expect(notice.title).toBe("You've used December's 100 imports")
		expect(notice.options).toEqual([])
		expect(notice.footnote).toBeNull()
	})
	test("messages: the large pack only, never Cloud Plus again", () => {
		expect(kinds(noticeFor("messages", plus(), "€"))).toEqual(["large"])
	})
	test("voice: either pack, and text chat still works", () => {
		const notice = noticeFor("voice", plus(), "€")
		expect(notice.title).toBe("You've used December's 30 voice minutes")
		expect(notice.body).toContain("text chat still works")
		expect(kinds(notice)).toEqual(["small", "large"])
		// What ran out leads, though the pack holds both.
		expect(notice.options[1]).toMatchObject({
			what: "90 voice minutes",
			detail: "and 100 messages",
		})
	})
})

describe("no notice when nothing ran out", () => {
	test("an allowance not used up yet (an old link, a new month)", () => {
		expect(capReached("messages", parsed("free"))).toBeNull()
		expect(limitNotice("imports", parsed("plus"), "€")).toBeNull()
	})
	test("a pack still covers it", () => {
		const status = parsed("plus", (raw) => {
			raw.usage.voiceMinutes = 30
		})
		expect(capReached("voice", status)).toBeNull()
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
			raw.credits.packBalances = { agentMessages: packs, voiceMinutes: packs }
		})
	test("Plus: a slice goes with the first allowance used up", () => {
		expect(monthEaten(parsed("plus"))).toBe(false)
		expect(monthEaten(spent({ voiceMinutes: 30 }))).toBe(true)
	})
	test("a pack that covers it keeps the cake whole", () => {
		expect(monthEaten(spent({ voiceMinutes: 30 }, 40))).toBe(false)
	})
	test("Free: crumbs only when messages and imports are both gone", () => {
		expect(monthEaten(parsed("free"))).toBe(false)
		expect(monthEaten(free())).toBe(true)
	})
})
