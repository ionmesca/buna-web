// One person: the name, what they can't eat, the picture they go by. A food or a picture is saved with the
// tap. The name, and the rules in their own words that were taken off, are saved once the sheet is left,
// whichever way.
import { useEffect, useRef, useState } from "react"
import { ANIMALS, FACES } from "@/design-system/art/people"
import { cn } from "@/design-system/cn"
import { Avatar } from "@/design-system/components/Avatar"
import { Chip } from "@/design-system/components/Chip"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/design-system/primitives/drawer"
import { Input } from "@/design-system/primitives/input"
import type { KitchenPerson } from "../data"
import type { PersonChange } from "../people-changes"
import { toggled } from "../rules"
import { foodChange } from "../table"
import { FoodChips } from "./FoodChips"
import { Failure } from "./Frame"

const PICTURES: readonly string[] = [...ANIMALS, ...FACES]

const pictureName = (picture: string) =>
	picture.startsWith("face-")
		? `Face ${picture.slice(5)}`
		: picture.charAt(0).toUpperCase() + picture.slice(1)

function Pictures({
	value,
	others,
	onChange,
}: {
	value: string
	others: readonly KitchenPerson[]
	onChange: (picture: string) => void
}) {
	return (
		// biome-ignore lint/a11y/useSemanticElements: a fieldset brings its own box
		<div
			role="group"
			aria-label="Picture"
			className="grid grid-cols-4 gap-md p-1 desktop:grid-cols-5"
		>
			{PICTURES.map((picture) => {
				const taken = others.find((other) => other.picture === picture)
				return (
					<button
						key={picture}
						type="button"
						aria-label={taken ? `${pictureName(picture)}, ${taken.name}` : pictureName(picture)}
						aria-pressed={picture === value}
						disabled={Boolean(taken)}
						onClick={() => onChange(picture)}
						className={cn(
							"press-scale relative aspect-square rounded-full outline-offset-4 disabled:opacity-30",
							picture === value &&
								"ring-3 ring-action-affirmative ring-offset-3 ring-offset-background",
						)}
					>
						<Avatar name="" picture={picture} size="100%" />
					</button>
				)
			})}
		</div>
	)
}

/** What is known in somebody's own words: a tap takes it off, another one brings it back. */
const RuleChips = ({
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

function NameField({
	value,
	onChange,
	onDone,
}: {
	value: string
	onChange: (name: string) => void
	onDone: () => void
}) {
	return (
		<Input
			aria-label="Name"
			value={value}
			maxLength={30}
			autoComplete="off"
			enterKeyHint="done"
			onChange={(event) => onChange(event.target.value)}
			onKeyDown={(event) => {
				if (event.key !== "Enter" || event.nativeEvent.isComposing) return
				// Closed, the person who was tapped has the focus: this Enter is not for them.
				event.preventDefault()
				onDone()
			}}
		/>
	)
}

/** Runs the last `save` once the sheet is gone, also when the page under it went first. */
function useOnLeaving(save: () => void) {
	const latest = useRef(save)
	useEffect(() => {
		latest.current = save
	})
	useEffect(() => () => latest.current(), [])
}

export function PersonSheet({
	person,
	others,
	unsaved,
	onSave,
	onClose,
}: {
	/** As the kitchen knows them now. */
	person: KitchenPerson
	others: readonly KitchenPerson[]
	/** Foods the kitchen couldn't take, and why. */
	unsaved: string | null
	/** One thing that was changed here. */
	onSave: (change: PersonChange) => void
	/** The sheet is closed. */
	onClose: () => void
}) {
	/** Null until it is touched. */
	const [typedName, setName] = useState<string | null>(null)
	const [gone, setGone] = useState<readonly string[]>([])
	const [open, setOpen] = useState(true)
	const name = typedName ?? person.name
	useOnLeaving(() => {
		// An emptied name keeps the old one.
		if (name.trim() && name.trim() !== person.name) onSave({ name: name.trim() })
		const removeRules = person.rules.filter((rule) => gone.includes(rule))
		if (removeRules.length > 0) onSave({ removeRules })
	})
	const heading = "text-row-title text-label-secondary"
	return (
		<Drawer
			open={open}
			onOpenChange={setOpen}
			onOpenChangeComplete={(nowOpen) => {
				if (!nowOpen) onClose()
			}}
		>
			<DrawerContent size="narrow" data-density="comfortable">
				<DrawerHeader>
					<DrawerTitle>{name.trim() || person.name}</DrawerTitle>
				</DrawerHeader>
				<div className="flex items-center gap-lg">
					<Avatar name={person.name} picture={person.picture} size={76} />
					<NameField value={name} onChange={setName} onDone={() => setOpen(false)} />
				</div>
				<h3 className={heading}>Can't eat</h3>
				<FoodChips
					label="Can't eat"
					foods={person.cantEat}
					onFoods={(after) => {
						const change = foodChange(person.cantEat, after)
						if (change) onSave(change)
					}}
				>
					<RuleChips
						rules={person.rules}
						gone={gone}
						onTap={(rule) => setGone(toggled(gone, rule))}
					/>
				</FoodChips>
				<Failure>{unsaved}</Failure>
				<h3 className={heading}>Picture</h3>
				<Pictures
					value={person.picture}
					others={others}
					onChange={(picture) => onSave({ picture })}
				/>
			</DrawerContent>
		</Drawer>
	)
}
