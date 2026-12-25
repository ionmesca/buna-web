import { describe, expect, test } from "vitest"
import { planStatusSchema } from "@/backend/schemas/billing"
import { billingStatusFor } from "../../../fixtures/household/billing"
import {
	balanceBuckets,
	CHECKOUT_RETURN,
	moneyFor,
	planFacts,
	preCheckout,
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

describe("the plan row", () => {
	test("Plus names its price with tax and its renewal date", () => {
		expect(planFacts(parsed("plus"), "€")).toEqual({
			name: "Cloud Plus",
			price: "€8 a month · tax included",
			renewal: "Renews January 12",
		})
	})
	test("a cancelled plan says when it ends", () => {
		const ending = { ...parsed("plus"), ending: true }
		expect(planFacts(ending, "$").renewal).toBe("Ends January 12")
	})
	test("Free costs nothing and renews nothing", () => {
		expect(planFacts(parsed("free"), "$")).toEqual({
			name: "Cloud Free",
			price: "$0",
			renewal: null,
		})
	})
	test("euros only for a European time zone", () => {
		expect(moneyFor("Europe/Berlin")).toBe("€")
		expect(moneyFor("America/New_York")).toBe("$")
		expect(moneyFor(undefined)).toBe("$")
	})
})

describe("this month", () => {
	test("Free: messages near the cap turn honey, voice is stated, imports are full", () => {
		expect(usageRows(parsed("free"))).toEqual([
			{
				kind: "meter",
				id: "messages",
				label: "Agent messages",
				value: "8 of 10 used",
				percent: 80,
				near: true,
			},
			{ kind: "fact", id: "voice", label: "Voice", value: "Not on Cloud Free" },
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

describe("what's left", () => {
	test("allowance and pack credits stay two buckets", () => {
		expect(balanceBuckets(parsed("plus"))).toEqual([
			{
				id: "allowance",
				label: "Cloud Plus allowance",
				note: "Resets January 1",
				amounts: ["58 messages", "6 minutes"],
			},
			{
				id: "pack",
				label: "Pack credits",
				note: "Valid through November 2027",
				amounts: ["40 minutes"],
			},
		])
	})
})

describe("checkout copy", () => {
	test("the price before checkout is the final one, with the renewal date", () => {
		const copy = preCheckout("$", NOW)
		expect(copy.lines).toEqual([
			"Tax included: $8 is the final number you pay.",
			"One plan covers everyone in your household.",
			"Renews monthly, on January 25. Cancel anytime.",
		])
	})
	test("no em dashes in any of it", () => {
		const words = JSON.stringify([CHECKOUT_RETURN, preCheckout("€", NOW)])
		expect(words).not.toContain("—")
	})
})
