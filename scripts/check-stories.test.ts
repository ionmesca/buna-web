import { expect, test } from "vitest"
import { findStoryViolations } from "./check-stories.ts"

const story = 'const meta = { title: "X" }\nexport default meta\nexport const Default = {}\n'
const rules = (files: Array<[string, string?]>) =>
	findStoryViolations(files.map(([path, text = "export {}"]) => ({ path, text }))).map(
		(v) => `${v.rule} ${v.file}`,
	)

test("every shared component in the design system needs a sibling story; screens do not", () => {
	expect(
		rules([
			["src/design-system/primitives/button.tsx"],
			["src/design-system/primitives/dialog.tsx"],
			["src/design-system/primitives/dialog.stories.tsx", story],
			["src/design-system/components/plate/DishPlate.tsx"],
			["src/design-system/icons/Icon.tsx"],
			["src/design-system/doodles/Doodle.tsx"],
			["src/design-system/doodles/Doodle.stories.ts", story],
			["src/design-system/tokens/Swatches.tsx"],
			["src/domains/plan/ui/PlanList.tsx"],
		]),
	).toEqual([
		"story-missing src/design-system/primitives/button.tsx",
		"story-missing src/design-system/components/plate/DishPlate.tsx",
		"story-missing src/design-system/icons/Icon.tsx",
	])
})

test("a story file must hold at least one story Storybook can index, in either CSF form", () => {
	expect(
		rules([
			["src/design-system/icons/Icon.tsx"],
			["src/design-system/icons/Icon.stories.tsx", ""],
			["src/design-system/doodles/Doodle.tsx"],
			["src/design-system/doodles/Doodle.stories.tsx", "export default {}\n"],
			["src/design-system/primitives/tabs.tsx"],
			[
				"src/design-system/primitives/tabs.stories.tsx",
				"const m = {}\nconst A = {}\nexport { m as default, A }\n",
			],
			["src/design-system/primitives/badge.tsx"],
			[
				"src/design-system/primitives/badge.stories.tsx",
				'import preview from "../../../.storybook/preview"\nconst meta = preview.meta({})\nexport const Plain = meta.story({})\n',
			],
		]),
	).toEqual([
		"story-not-runnable src/design-system/icons/Icon.stories.tsx",
		"story-not-runnable src/design-system/doodles/Doodle.stories.tsx",
	])
})

test("a shell or domain story file must be runnable, though their parts need none", () => {
	expect(
		rules([
			["src/shell/Sidebar.tsx"],
			["src/shell/shell.stories.tsx", story],
			["src/domains/plan/ui/plan.stories.tsx", "export default {}\n"],
		]),
	).toEqual(["story-not-runnable src/domains/plan/ui/plan.stories.tsx"])
})
