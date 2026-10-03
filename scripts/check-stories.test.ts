import { expect, test } from "vitest"
import { findMissingStories } from "./check-stories.ts"

test("every shared component needs a sibling story; screens do not", () => {
	const missing = findMissingStories([
		"src/design-system/primitives/button.tsx",
		"src/design-system/primitives/dialog.tsx",
		"src/design-system/primitives/dialog.stories.tsx",
		"src/design-system/components/plate/DishPlate.tsx",
		"src/domains/plan/ui/PlanList.tsx",
	]).map((v) => v.file)
	expect(missing).toEqual([
		"src/design-system/primitives/button.tsx",
		"src/design-system/components/plate/DishPlate.tsx",
	])
})
