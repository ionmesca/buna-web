import { describe, expect, test } from "vitest"
import { planStatusSchema } from "@/backend/schemas/billing"
import { billingStatusFor } from "../../../fixtures/household/billing"
import { limitNotice, PACK_VALIDITY } from "./limits"

const NOW = Date.UTC(2026, 11, 25, 12)
const parsed = (
	plan: "free" | "plus",
	patch: (raw: ReturnType<typeof billingStatusFor>) => void = () => {},
) => {
	const raw = billingStatusFor(plan, { now: NOW, householdId: "h1", ownerUserId: "u_ana" })
	patch(raw)
	const value = planStatusSchema.parse(raw)
	if (!value) throw new Error("expected a plan")
	return value
}
const kinds = (notice: ReturnType<typeof limitNotice>) =>
	notice.options.map((option) => (option.kind === "pack" ? option.pack : option.kind))

describe("a limit on Free", () => {
	test("imports: the month's number, when they come back, and Cloud Plus", () => {
		const notice = limitNotice("imports", parsed("free"), "€")
		expect(notice.title).toBe("That's all 10 imports for December")
		expect(notice.body).toContain("Imports reset January 1")
		expect(kinds(notice)).toEqual(["plus"])
		expect(notice.footnote).toBeNull()
	})
	test("messages: Cloud Plus, or the pack that holds messages", () => {
		const notice = limitNotice("messages", parsed("free"), "€")
		expect(notice.title).toBe("That's all 10 messages for December")
		expect(kinds(notice)).toEqual(["plus", "large"])
		expect(notice.options[1]?.label).toBe("Get a €10 pack: 100 messages and 90 voice minutes")
		expect(notice.footnote).toBe(PACK_VALIDITY)
	})
	test("voice never bought: voice comes with Cloud Plus, or a small pack to try it", () => {
		const notice = limitNotice("voice", parsed("free"), "$")
		expect(notice.title).toBe("Voice comes with Cloud Plus")
		expect(kinds(notice)).toEqual(["plus", "small"])
		expect(notice.options[1]?.label).toBe("Get a $5 pack: 40 voice minutes")
	})
	test("voice after a pack ran out: out of minutes", () => {
		const status = parsed("free", (raw) => {
			raw.credits.nearestPackExpiryDate = "2027-11-20"
		})
		expect(limitNotice("voice", status, "$").title).toBe("You're out of voice minutes")
	})
})

describe("a limit on Plus", () => {
	test("imports: no pack holds imports, so nothing to buy", () => {
		const notice = limitNotice("imports", parsed("plus"), "€")
		expect(notice.title).toBe("You've used December's 100 imports")
		expect(notice.options).toEqual([])
		expect(notice.footnote).toBeNull()
	})
	test("messages: the large pack only, never Cloud Plus again", () => {
		expect(kinds(limitNotice("messages", parsed("plus"), "€"))).toEqual(["large"])
	})
	test("voice: either pack, and text chat still works", () => {
		const notice = limitNotice("voice", parsed("plus"), "€")
		expect(notice.title).toBe("You've used December's 30 voice minutes")
		expect(notice.body).toContain("text chat still works")
		expect(kinds(notice)).toEqual(["small", "large"])
	})
})
