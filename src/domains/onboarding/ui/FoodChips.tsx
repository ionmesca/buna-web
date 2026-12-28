// What somebody can't eat: the six foods most often off the table, and anything else in their own
// words. Typed words count as they are typed (`onTyped`), so going on without pressing Add never loses
// one. Used where Buna asks (FoodStep) and on a person's sheet.
import type { ReactNode } from "react"
import { Chip } from "@/design-system/components/Chip"
import { foodsOnView, toggled, typedFoods } from "../rules"
import { SomethingElse } from "./SomethingElse"

export function FoodChips({
	foods,
	onFoods,
	onTyped,
	label,
	children,
}: {
	/** Without the ones still being typed. */
	foods: readonly string[]
	/** A tap on a chip leaves what stands in the field alone. */
	onFoods: (foods: string[]) => void
	/** The foods standing in the field; none once they are added. */
	onTyped: (foods: string[]) => void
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
					onTyped([])
					return undefined
				}}
				onTyped={(text) => onTyped(typedFoods(text))}
			/>
		</div>
	)
}
