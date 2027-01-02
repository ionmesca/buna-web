// What this household likes, doesn't like, or was only guessed to, as chips to put right. One that is dropped
// stays, crossed out, until the page is left: one more tap brings it back.
import { useState } from "react"
import { cn } from "@/design-system/cn"
import { type Pictured, usePicture } from "@/design-system/components/use-picture"
import { Icon } from "@/design-system/icons/Icon"
import { type SaveTyped, SomethingElse } from "./SomethingElse"

export interface Habit extends Pictured {
	key: string
	label: string
}

function Picture({ habit }: { habit: Habit }) {
	const picture = usePicture(habit)
	return picture ? (
		<img
			src={picture.src}
			alt=""
			onError={picture.onError}
			className={cn(
				"-ml-sm size-9",
				picture.isCutout ? "object-contain" : "rounded-full object-cover",
			)}
		/>
	) : null
}

/** The live chips, with the ones dropped on this visit still in their places. */
function useHabits(live: readonly Habit[]) {
	const [gone, setGone] = useState<ReadonlyArray<Habit & { at: number }>>([])
	const away = gone.filter((habit) => !live.some((each) => each.key === habit.key))
	const all = [...live]
	for (const habit of [...away].sort((a, b) => a.at - b.at)) all.splice(habit.at, 0, habit)
	return {
		all,
		dropped: (key: string) => away.some((habit) => habit.key === key),
		drop: (habit: Habit) =>
			setGone([
				...gone.filter((each) => each.key !== habit.key),
				{ ...habit, at: all.findIndex((each) => each.key === habit.key) },
			]),
	}
}

export function Habits({
	title,
	bare,
	habits,
	onKeep,
	onAdd,
	placeholder = "",
}: {
	title: string
	/** Under what they belong to already: the title is only heard. */
	bare?: boolean
	habits: readonly Habit[]
	onKeep: (key: string, keep: boolean) => void
	/** Something else, in their own words. */
	onAdd?: SaveTyped
	placeholder?: string
}) {
	const { all, dropped, drop } = useHabits(habits)
	if (all.length === 0 && !onAdd) return null
	return (
		<section aria-label={title} className="flex flex-col gap-md pt-xxl desktop:items-center">
			{bare ? null : <h2 className="text-row-title text-label-secondary">{title}</h2>}
			<ul className="flex flex-wrap gap-sm desktop:justify-center">
				{all.map((habit) => {
					const off = dropped(habit.key)
					return (
						<li key={habit.key}>
							<button
								type="button"
								aria-pressed={!off}
								onClick={() => {
									if (!off) drop(habit)
									onKeep(habit.key, off)
								}}
								className={cn(
									"press-scale inline-flex min-h-12 items-center gap-sm rounded-capsule bg-card px-lg text-left text-row-title text-label-primary shadow-hairline outline-offset-2 transition-colors duration-(--dur-color)",
									off && "text-label-secondary line-through",
								)}
							>
								<Picture habit={habit} />
								{habit.label}
								<Icon name={off ? "undo" : "close"} size="xs" className="text-label-secondary" />
							</button>
						</li>
					)
				})}
				{onAdd ? (
					<li className="has-[form]:w-full has-[form]:max-w-[26rem]">
						<SomethingElse placeholder={placeholder} onAdd={onAdd} className="min-h-12">
							{bare ? undefined : (
								<>
									<Icon name="add" size="xs" />
									Add
								</>
							)}
						</SomethingElse>
					</li>
				) : null}
			</ul>
		</section>
	)
}
