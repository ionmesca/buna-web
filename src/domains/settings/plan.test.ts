import { describe, expect, test } from "vitest"
import { planStatusSchema } from "@/backend/schemas/billing"
import { billingStatusFor } from "../../../fixtures/household/billing"
import {
	boughtOn,
	CHECKOUT_RETURN,
	hasLanded,
	moneyFor,
	monthFootnote,
	packCredits,
	planFacts,
	preCheckout,
	recipesRow,
	resetsOn,
	usageRows,
} from "./plan"

const NOW = Date.UTC(2026, 11, 25, 12)
const status = (plan: "free" | "plus") =>
	billingStatusFor(plan, { now: NOW, householdId: "h1", ownerUserId: "u_ana" })
const parsed = (plan: "free" | "plus") => {
	const value = planStatusSchema.parse(status(plan))
	if (!value) throw new Error("expected a plan")
	return value
}

describe("billing blindness (native D:2026-08-01)", () => {
	test("a hosted plan with billing on shows", () => {
		expect(parsed("plus").plan).toBe("cloud_plus")
	})
	test.each([
		["self-hosted", { ...status("plus"), plan: "self_host" }],
		["billing off", { ...status("plus"), billingEnabled: false }],
		["an unknown plan", { ...status("plus"), plan: "enterprise" }],
		["no usage", { ...status("plus"), usage: undefined }],
		["a missing limit", { ...status("plus"), limits: { agentCallsPerPeriod: 200 } }],
		["nothing", null],
	])("nothing shows for %s", (_, raw) => {
		expect(planStatusSchema.parse(raw)).toBeNull()
	})
})

test("purchases to withdraw from: this server's list, and none when it can't be read", () => {
	expect(parsed("plus").withdrawable).toEqual([
		{ kind: "plus", id: expect.any(String), purchasedAt: NOW - 13 * 86_400_000 },
	])
	const row = status("plus")
	const unknown = { ...row.billing, withdrawable: [{ kind: "year" }, ...row.billing.withdrawable] }
	expect(planStatusSchema.parse({ ...row, billing: unknown })?.withdrawable).toHaveLength(1)
	const billing = { ...row.billing, withdrawable: undefined }
	expect(planStatusSchema.parse({ ...row, billing })?.withdrawable).toEqual([])
	expect(boughtOn(NOW)).toBe("Bought Dec 25")
})

describe("the plan row", () => {
	test("Plus names its price with tax and its renewal date", () => {
		expect(planFacts(parsed("plus"), "€", NOW)).toEqual({
			name: "Cloud Plus",
			lines: ["€8 a month", "Tax included", "Renews January 12"],
		})
	})
	test("a cancelled plan says when it ends", () => {
		const ending = { ...parsed("plus"), ending: true }
		expect(planFacts(ending, "$", NOW).lines).toContain("Ends January 12")
	})
	test("Free costs nothing and renews nothing", () => {
		expect(planFacts(parsed("free"), "$", NOW)).toEqual({
			name: "Cloud Free",
			lines: ["$0"],
		})
	})
	test("back on Free, an old period end on record is not a renewal", () => {
		const downgraded = { ...parsed("free"), renewsAt: NOW + 86_400_000 }
		expect(planFacts(downgraded, "$", NOW).lines).toEqual(["$0"])
		expect(planFacts(parsed("plus"), "$", NOW + 40 * 86_400_000).lines).toEqual([
			"$8 a month",
			"Tax included",
		])
	})
	test("euros only for a European time zone", () => {
		expect(moneyFor("Europe/Berlin")).toBe("€")
		expect(moneyFor("America/New_York")).toBe("$")
		expect(moneyFor(undefined)).toBe("$")
	})
})

describe("this month", () => {
	test("Free: messages near the cap turn honey, imports are full", () => {
		expect(usageRows(parsed("free"))).toEqual([
			{
				kind: "meter",
				id: "messages",
				label: "Agent messages",
				value: "8 of 10 used",
				percent: 80,
				near: true,
			},
			{
				kind: "meter",
				id: "imports",
				label: "Imports",
				value: "10 of 10 used",
				percent: 100,
				near: true,
			},
		])
	})
	test("Plus: under 80% stays quiet", () => {
		const imports = usageRows(parsed("plus")).find((row) => row.id === "imports")
		expect(imports).toMatchObject({ value: "31 of 100 used", near: false })
	})
	test("allowances reset on the 1st of next month, December rolling the year", () => {
		expect(resetsOn("2026-12")).toBe("January 1")
		expect(resetsOn("2027-03")).toBe("April 1")
	})
})

describe("the library", () => {
	const holding = (plan: "free" | "plus", recipes: number) => {
		const status = parsed(plan)
		return { ...status, used: { ...status.used, recipes } }
	}
	test("against what the plan holds, apart from the month", () => {
		expect(recipesRow(parsed("free"))).toMatchObject({ value: "64 of 100 saved", near: false })
		expect(recipesRow(parsed("plus"))).toMatchObject({ value: "64 of 2,000 saved", near: false })
		expect(usageRows(parsed("free")).map((row) => row.id)).toEqual(["messages", "imports"])
	})
	test("back from Cloud Plus: the real number, on a full bar", () => {
		expect(recipesRow(holding("free", 340))).toMatchObject({
			value: "340 of 100 saved",
			percent: 100,
			near: true,
		})
	})
})

describe("pack credits", () => {
	test("stand apart from the month's meters, with how long they last", () => {
		expect(packCredits(parsed("plus"))).toEqual({
			label: "Pack credits",
			note: "Valid through November 2027",
			amount: "120 messages",
		})
		expect(packCredits(parsed("free"))).toBeNull()
	})
	test("which is used first is said only to a household that has some", () => {
		expect(monthFootnote(parsed("free"))).toBe("Resets January 1.")
		expect(monthFootnote(parsed("plus"))).toBe(
			"Resets January 1. Monthly allowance is used first, then pack credits.",
		)
	})
})

describe("back from buying a pack", () => {
	test("credits left from an earlier pack are not the new one", () => {
		const before = parsed("plus")
		expect(hasLanded("pack_success", before, 120)).toBe(false)
		const after = { ...before, packs: { ...before.packs, messages: 320 } }
		expect(hasLanded("pack_success", after, 120)).toBe(true)
		expect(hasLanded("pack_success", before)).toBe(true)
	})
})

describe("checkout copy", () => {
	test("the price before checkout is the final one, with the renewal date", () => {
		const copy = preCheckout("$", NOW)
		expect(`${copy.price} ${copy.per}`).toBe("$8 a month, tax included")
		expect(copy.covers).toBe("One plan covers everyone in your household.")
		expect(copy.terms).toEqual(["Renews January 25. Cancel anytime.", "Payments handled by Polar."])
	})
	test("the last day of a month renews on the last day of the next", () => {
		expect(preCheckout("$", new Date(2027, 0, 31, 12).getTime()).terms[0]).toBe(
			"Renews February 28. Cancel anytime.",
		)
	})
	test("no em dashes in any of it", () => {
		const words = JSON.stringify([CHECKOUT_RETURN, preCheckout("€", NOW)])
		expect(words).not.toContain("—")
	})
})
