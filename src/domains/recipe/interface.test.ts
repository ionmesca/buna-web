// The recipe menu's expected behaviour (P0.3 stub; S6 drops .fails as it implements).
import { expect, test } from "vitest"
import { recipeMenuItems } from "./index"

test.fails("a planned dish's menu can mark it cooked, and every entry names an action", () => {
	const items = recipeMenuItems({ recipeId: "r1", from: "plan", slotId: "s1", dishId: "d1" })
	expect(items).toContainEqual(
		expect.objectContaining({
			action: "set_slot_status",
			input: { slotIds: ["s1"], action: "cook", dishId: "d1" },
		}),
	)
	for (const item of items) expect(item.action).toMatch(/^[a-z][a-z0-9_]{0,29}$/)
})
