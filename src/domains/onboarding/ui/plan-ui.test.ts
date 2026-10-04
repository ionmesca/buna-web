import { expect, test } from "vitest"
import { cardStatus, dayLabel, toPlan } from "./plan-ui"

test("today is Tonight, other days are their weekday, and a missing date says nothing", () => {
	expect(dayLabel("2026-10-04", "2026-10-04")).toBe("Tonight")
	expect(dayLabel("2026-10-05", "2026-10-04")).toBe("Monday")
	expect(dayLabel("2026-10-08", "2026-10-04")).toBe("Thursday")
	expect(dayLabel(undefined, "2026-10-04")).toBeNull()
})

test("a planned card stays planned; failures and left-out cards are told apart", () => {
	const cards = [
		{ id: "a", state: "accepted" },
		{ id: "b", state: "recommended" },
		{ id: "c", state: "recommended" },
		{ id: "d", state: "recommended" },
	]
	expect(cards.map((card) => cardStatus(card, ["c"], ["d"]))).toEqual([
		"planned",
		"kept",
		"left_out",
		"failed",
	])
	expect(toPlan(cards, ["c"])).toEqual(["b", "d"])
})
