// What somebody can't eat: the six foods most often off the table, and anything else in their own
// words. Typed words count as they are typed, so going on without pressing Add never loses one. Used
// where Buna asks (FoodStep) and on a person's sheet.
import { useState } from "react"
import { Chip } from "@/design-system/components/Chip"
import { Button } from "@/design-system/primitives/button"
import { Input } from "@/design-system/primitives/input"
import { foodsOnView, toggled, typedFoods } from "../rules"

export function FoodChips({
	foods,
	onFoods,
	label,
}: {
	foods: readonly string[]
	onFoods: (foods: string[]) => void
	/** Whose foods they are, for a screen reader. */
	label: string
}) {
	const [typing, setTyping] = useState(false)
	const [text, setText] = useState("")
	/** The foods that are there only because of what stands in the field. */
	const [typed, setTyped] = useState<readonly string[]>([])
	const kept = foods.filter((food) => !typed.includes(food))
	const type = (now: string) => {
		const more = typedFoods(now).filter((food) => !kept.includes(food))
		setText(now)
		setTyped(more)
		onFoods([...kept, ...more])
	}
	const add = () => {
		setText("")
		setTyped([])
		setTyping(false)
	}
	return (
		// biome-ignore lint/a11y/useSemanticElements: a fieldset brings its own box
		<div role="group" aria-label={label} className="flex flex-wrap gap-sm">
			{foodsOnView(kept).map((food) => (
				<Chip
					key={food}
					size="lg"
					selected={foods.includes(food)}
					onClick={() => onFoods(toggled(foods, food))}
				>
					{food}
				</Chip>
			))}
			{typing ? (
				<form
					className="flex w-full gap-sm"
					onSubmit={(event) => {
						event.preventDefault()
						add()
					}}
				>
					<Input
						autoFocus
						aria-label="Something else"
						placeholder="Coriander"
						value={text}
						onChange={(event) => type(event.target.value)}
						enterKeyHint="done"
						maxLength={60}
					/>
					<Button type="submit">Add</Button>
				</form>
			) : (
				<Chip size="lg" onClick={() => setTyping(true)}>
					Something else
				</Chip>
			)}
		</div>
	)
}
