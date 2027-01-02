// What somebody can't eat: the six foods most often off the table, and anything else in their own
// words. Going on without pressing Add never loses one: what is typed counts once its field is left.
// Used where Buna asks (FoodStep) and on a person's sheet.
import type { ReactNode } from "react"
import { Chip } from "@/design-system/components/Chip"
import { foodsOnView, toggled, typedFoods } from "../rules"
import { SomethingElse } from "./SomethingElse"

/** What is known in somebody's own words: a tap takes it off, another one brings it back. */
export const RuleChips = ({
	rules,
	gone,
	onTap,
}: {
	rules: readonly string[]
	gone: readonly string[]
	onTap: (rule: string) => void
}) =>
	rules.map((rule) => (
		<Chip
			key={rule}
			size="lg"
			selected={!gone.includes(rule)}
			onClick={() => onTap(rule)}
			className="max-w-full whitespace-normal py-sm text-left"
		>
			{rule}
		</Chip>
	))

export function FoodChips({
	foods,
	onFoods,
	onTyped,
	label,
	children,
}: {
	/** Without the ones still being typed. */
	foods: readonly string[]
	onFoods: (foods: string[]) => void
	/** The foods standing in the field; none once they are added. */
	onTyped?: (foods: string[]) => void
	/** Whose foods they are, for a screen reader. */
	label: string
	/** More that is known, after the foods. */
	children?: ReactNode
}) {
	return (
		// biome-ignore lint/a11y/useSemanticElements: a fieldset brings its own box
		<div role="group" aria-label={label} className="flex flex-wrap gap-sm">
			{foodsOnView(foods).map((food) => (
				<Chip
					key={food}
					size="lg"
					selected={foods.includes(food)}
					onClick={() => onFoods(toggled(foods, food))}
				>
					{food}
				</Chip>
			))}
			{children}
			<SomethingElse
				placeholder="Coriander"
				onAdd={(text) => {
					onFoods([...new Set([...foods, ...typedFoods(text)])])
					return undefined
				}}
				onTyped={(text) => onTyped?.(typedFoods(text))}
			/>
		</div>
	)
}
