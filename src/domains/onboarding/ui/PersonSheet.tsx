// One person: the name, what they can't eat, the picture they go by. Nothing is saved while it is open;
// leaving it, whichever way, saves what was changed here in one go, and only that: an agent may be
// adding to the same person meanwhile.
import { useEffect, useRef, useState } from "react"
import { ANIMALS, FACES } from "@/design-system/art/people"
import { cn } from "@/design-system/cn"
import { Avatar } from "@/design-system/components/Avatar"
import { Chip } from "@/design-system/components/Chip"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/design-system/primitives/drawer"
import { Input } from "@/design-system/primitives/input"
import type { KitchenPerson } from "../data"
import { foodsNow, type Said, saying, toggled } from "../rules"
import { FoodChips } from "./FoodChips"

export interface PersonChange {
	name?: string
	picture?: string
	addFoods?: string[]
	removeFoods?: string[]
	/** Rules in somebody's own words that no longer hold. */
	removeRules?: string[]
}

const PICTURES: readonly string[] = [...ANIMALS, ...FACES]

const pictureName = (picture: string) =>
	picture.startsWith("face-")
		? `Face ${picture.slice(5)}`
		: picture.charAt(0).toUpperCase() + picture.slice(1)

/** What is different from `person`, or null. An emptied name keeps the old one. */
export function changeOf(
	person: Pick<KitchenPerson, "name" | "picture" | "cantEat" | "rules">,
	now: { name: string; picture: string; cantEat: readonly string[]; rules: readonly string[] },
): PersonChange | null {
	const name = now.name.trim()
	const without = (texts: readonly string[], those: readonly string[]) =>
		texts.filter((text) => !those.includes(text))
	const addFoods = without(now.cantEat, person.cantEat)
	const removeFoods = without(person.cantEat, now.cantEat)
	const removeRules = without(person.rules, now.rules)
	const change: PersonChange = {
		...(name && name !== person.name ? { name } : {}),
		...(now.picture !== person.picture ? { picture: now.picture } : {}),
		...(addFoods.length > 0 ? { addFoods } : {}),
		...(removeFoods.length > 0 ? { removeFoods } : {}),
		...(removeRules.length > 0 ? { removeRules } : {}),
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

/** Calls `save` with the last change once the sheet is gone, also when the page under it went first. */
function useSaveOnLeaving(change: PersonChange | null, save: (change: PersonChange) => void) {
	const latest = useRef({ change, save })
	useEffect(() => {
		latest.current = { change, save }
	})
	useEffect(
		() => () => {
			const { change: last, save: saveLast } = latest.current
			if (last) saveLast(last)
		},
		[],
	)
}

export function PersonSheet({
	person,
	others,
	onSave,
	onClose,
}: {
	/** As the kitchen knows them now. */
	person: KitchenPerson
	others: readonly KitchenPerson[]
	/** What was changed here. */
	onSave: (change: PersonChange) => void
	/** The sheet is closed. */
	onClose: () => void
}) {
	/** Null until it is touched. */
	const [typedName, setName] = useState<string | null>(null)
	const [picked, setPicture] = useState<string | null>(null)
	const [said, setSaid] = useState<Said>({})
	const [typed, setTyped] = useState<readonly string[]>([])
	const [gone, setGone] = useState<readonly string[]>([])
	const [open, setOpen] = useState(true)
	const name = typedName ?? person.name
	const picture = picked ?? person.picture
	const foods = foodsNow(person.cantEat, said)
	const cantEat = [...new Set([...foods, ...typed])]
	const rules = person.rules.filter((rule) => !gone.includes(rule))
	useSaveOnLeaving(changeOf(person, { name, picture, cantEat, rules }), onSave)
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
					<Avatar name={person.name} picture={picture} size={76} />
					<Input
						aria-label="Name"
						value={name}
						maxLength={30}
						autoComplete="off"
						enterKeyHint="done"
						onChange={(event) => setName(event.target.value)}
						onKeyDown={(event) => {
							if (event.key !== "Enter" || event.nativeEvent.isComposing) return
							// Closed, the person who was tapped has the focus: this Enter is not for them.
							event.preventDefault()
							setOpen(false)
						}}
					/>
				</div>
				<h3 className={heading}>Can't eat</h3>
				<FoodChips
					label="Can't eat"
					foods={foods}
					onFoods={(after) => setSaid(saying(said, person.cantEat, foods, after))}
					onTyped={setTyped}
				>
					<RuleChips
						rules={person.rules}
						gone={gone}
						onTap={(rule) => setGone(toggled(gone, rule))}
					/>
				</FoodChips>
				<h3 className={heading}>Picture</h3>
				<Pictures value={picture} others={others} onChange={setPicture} />
			</DrawerContent>
		</Drawer>
	)
}
