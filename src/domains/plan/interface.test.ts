// The plan interface's promise to other packages: Cook's Done (S7) and onboarding (S2) run
// set_slot_status and save_cook_feedback by name, so both are always available.
import { expect, test } from "vitest"
import { createScreenContext } from "@/context"
import { planActions } from "./index"

test("deciding a meal and saving feedback are available to run", () => {
	const screen = createScreenContext()
	const names = planActions.map((def) => def.name)
	expect(names).toContain("set_slot_status")
	expect(names).toContain("save_cook_feedback")
	for (const def of planActions) expect(def.available?.({ screen }) ?? true).toBe(true)
})
