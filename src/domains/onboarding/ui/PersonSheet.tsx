// One person: the name, what they can't eat, the picture they go by. Nothing is saved while it is open;
// closing it, whichever way, saves what changed in one go.
import { useState } from "react"
import { ANIMALS, FACES } from "@/design-system/art/people"
import { cn } from "@/design-system/cn"
import { Avatar } from "@/design-system/components/Avatar"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/design-system/primitives/drawer"
import { Input } from "@/design-system/primitives/input"
import type { KitchenPerson } from "../data"
import { FoodChips } from "./FoodChips"

export interface PersonChange {
	name?: string
	picture?: string
	cantEat?: string[]
}

const PICTURES: readonly string[] = [...ANIMALS, ...FACES]

const pictureName = (picture: string) =>
	picture.startsWith("face-")
		? `Face ${picture.slice(5)}`
		: picture.charAt(0).toUpperCase() + picture.slice(1)

/** What is different from `person`, or null. An emptied name keeps the old one. */
export function changeOf(
	person: Pick<KitchenPerson, "name" | "picture" | "cantEat">,
	now: { name: string; picture: string; cantEat: readonly string[] },
): PersonChange | null {
	const name = now.name.trim()
	const same =
		now.cantEat.length === person.cantEat.length &&
		now.cantEat.every((food) => person.cantEat.includes(food))
	const change: PersonChange = {
		...(name && name !== person.name ? { name } : {}),
		...(now.picture !== person.picture ? { picture: now.picture } : {}),
		...(same ? {} : { cantEat: [...now.cantEat] }),
	}
	return Object.keys(change).length > 0 ? change : null
}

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

export function PersonSheet({
	person,
	others,
	onDone,
}: {
	person: KitchenPerson
	others: readonly KitchenPerson[]
	/** The sheet is closing, with what changed. */
	onDone: (change: PersonChange | null) => void
}) {
	const [name, setName] = useState(person.name)
	const [picture, setPicture] = useState(person.picture)
	const [cantEat, setCantEat] = useState<readonly string[]>(person.cantEat)
	const [open, setOpen] = useState(true)
	const heading = "text-row-title text-label-secondary"
	return (
		<Drawer
			open={open}
			onOpenChange={setOpen}
			onOpenChangeComplete={(nowOpen) => {
				if (!nowOpen) onDone(changeOf(person, { name, picture, cantEat }))
			}}
		>
			<DrawerContent size="narrow" data-density="comfortable">
				<DrawerHeader>
					<DrawerTitle>{name.trim() || person.name}</DrawerTitle>
				</DrawerHeader>
				<div className="flex items-center gap-lg">
					<Avatar name={person.name} picture={picture} size={76} />
					<Input
						aria-label="Name"
						value={name}
						maxLength={40}
						autoComplete="off"
						enterKeyHint="done"
						onChange={(event) => setName(event.target.value)}
						onKeyDown={(event) => {
							if (event.key === "Enter" && !event.nativeEvent.isComposing) setOpen(false)
						}}
					/>
				</div>
				<h3 className={heading}>Can't eat</h3>
				<FoodChips label="Can't eat" foods={cantEat} onFoods={setCantEat} />
				{person.rules.map((rule) => (
					<p key={rule} className="text-body text-warning-ink">
						{rule}
					</p>
				))}
				<h3 className={heading}>Picture</h3>
				<Pictures value={picture} others={others} onChange={setPicture} />
			</DrawerContent>
		</Drawer>
	)
}
