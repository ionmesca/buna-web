// What somebody can't eat: the six foods most often off the table, and anything else in their own
// words. Typed words count as they are typed (`onTyped`), so going on without pressing Add never loses
// one. Used where Buna asks (FoodStep) and on a person's sheet.
import { useRef, useState } from "react"
import { Chip } from "@/design-system/components/Chip"
import { Button } from "@/design-system/primitives/button"
import { Input } from "@/design-system/primitives/input"
import { foodsOnView, toggled, typedFoods } from "../rules"

export function FoodChips({
	foods,
	onFoods,
	onTyped,
	label,
}: {
	/** Without the ones still being typed. */
	foods: readonly string[]
	onFoods: (foods: string[]) => void
	/** The foods standing in the field; none once they are added. */
	onTyped: (foods: string[]) => void
	/** Whose foods they are, for a screen reader. */
	label: string
}) {
	const [typing, setTyping] = useState(false)
	const [text, setText] = useState("")
	/** Set once a field was closed: the focus goes back to where it came from. */
	const back = useRef(false)
	const add = () => {
		onFoods([...new Set([...foods, ...typedFoods(text)])])
		setText("")
		back.current = true
		setTyping(false)
	}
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
						onChange={(event) => {
							setText(event.target.value)
							onTyped(typedFoods(event.target.value))
						}}
						enterKeyHint="done"
						maxLength={60}
					/>
					<Button type="submit">Add</Button>
				</form>
			) : (
				<Chip
					size="lg"
					ref={(chip) => {
						if (chip && back.current) chip.focus()
						back.current = false
					}}
					onClick={() => setTyping(true)}
				>
					Something else
				</Chip>
			)}
		</div>
	)
}
