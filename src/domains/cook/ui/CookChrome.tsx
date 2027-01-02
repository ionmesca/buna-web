// The top of Cook: the way to put it down for a moment, the part of the recipe that is on ("Filling"), how
// far into it the cook is, which opens all steps and ingredients, and a progress bar with a piece per step.
// A dinner of several dishes adds its dots and, under the progress, the dish waiting behind this one
// (native EveningDots, CookQueueChip). On a phone it floats over the steps.
import type { Ref } from "react"
import type { CookRecipe } from "@/backend/schemas/cook"
import { cn } from "@/design-system/cn"
import { IconButton } from "@/design-system/components/IconButton"
import { Thumb } from "@/design-system/components/Thumb"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { formatDuration } from "@/lib/duration"
import { placeOf, stepRuns } from "../parts"
import type { MealQueue, QueueDish } from "../rules"

export interface ChromeProps {
	title: string
	step: number
	steps: CookRecipe["steps"]
	queue: MealQueue | undefined
	onPutDown: () => void
	/** Every step and every ingredient. */
	onMenu: () => void
}

/** The one way out of Cook: it waits, with its timers, in the pill. */
export const PutDown = ({ onPress }: { onPress: () => void }) => (
	<IconButton
		icon="chevronDown"
		aria-label="Put it down for a moment"
		shortcut="Escape"
		size="adaptive"
		register="chrome"
		onClick={onPress}
	/>
)

export function EveningDots({ queue }: { queue: MealQueue }) {
	const place = `Dish ${queue.current + 1} of ${queue.evening.length}`
	const done = queue.evening.filter((d) => d.cooked).length
	return (
		<span
			role="img"
			aria-label={done ? `${place}, ${done} done` : place}
			className="inline-flex h-[18px] items-center gap-1.5"
		>
			{queue.evening.map((dish, i) => (
				<i
					key={dish.dishId}
					className={cn(
						"size-[7px] rounded-full transition-[background-color] duration-(--dur-cross-off) ease-out",
						i === queue.current
							? "bg-selection-solid"
							: dish.cooked
								? "bg-status-success/45"
								: "bg-muted",
					)}
				/>
			))}
		</span>
	)
}

const SEGMENT =
	"h-[5px] flex-1 rounded-full transition-[background-color] duration-(--dur-spring-progress) ease-out motion-reduce:duration-0"

/** One piece per step, the parts a little apart: done, the one on the stove, and what is to come. */
export function Progress({ step, steps, className }: ProgressProps) {
	if (steps.length > 30)
		return (
			<div aria-hidden className={cn("h-[5px] overflow-hidden rounded-full bg-muted", className)}>
				<i
					className="block h-full w-full origin-left rounded-[inherit] bg-status-success transition-transform duration-(--dur-spring-progress) ease-progress motion-reduce:duration-0"
					style={{ transform: `scaleX(${(step + 1) / steps.length})` }}
				/>
			</div>
		)
	return (
		<div aria-hidden className={cn("flex gap-2.5", className)}>
			{stepRuns(steps).map(({ first, count }) => (
				<div key={first} className="flex gap-[3px]" style={{ flex: `${count} 1 0%` }}>
					{Array.from({ length: count }, (_, n) => (
						<i
							// biome-ignore lint/suspicious/noArrayIndexKey: one piece per step position
							key={n}
							className={cn(
								SEGMENT,
								first + n < step
									? "bg-status-success"
									: first + n === step
										? "bg-label-primary"
										: "bg-muted",
							)}
						/>
					))}
				</div>
			))}
		</div>
	)
}

interface ProgressProps {
	step: number
	steps: CookRecipe["steps"]
	className?: string
}

/**
 * The dish waiting behind this one (native CookQueueChip): the rest of the dinner stays in sight, and
 * finishing this dish is plainly not the end. Not a button: going there now would leave the pan.
 */
function NextDish({ dish }: { dish: QueueDish }) {
	return (
		<div className="mx-auto flex w-full max-w-[640px] items-center gap-sm rounded-row bg-surface px-md py-sm text-subtitle text-label-primary">
			<Thumb src={dish.imageUrl} alt="" size={30} radius="chip" />
			<span className="truncate">{dish.title}</span>{" "}
			<span className="-ml-xs shrink-0">
				next
				{dish.minutes ? (
					<span className="tabular text-label-secondary"> · {formatDuration(dish.minutes)}</span>
				) : null}
			</span>
		</div>
	)
}

/**
 * Where the cook is. A recipe in parts says the part and counts within it ("Filling, 3 of 6"); otherwise,
 * and in a dinner of several dishes, where the dish matters more, it is the recipe and all its steps.
 */
function whereIs({ title, step, steps, queue }: ChromeProps) {
	const place = placeOf(steps, step)
	if (!place.part || (queue && queue.evening.length > 1))
		return { name: title, n: step + 1, of: steps.length }
	return { name: place.part, recipe: title, n: place.n, of: place.of }
}

export function CookTop(props: ChromeProps & { chromeRef?: Ref<HTMLDivElement> }) {
	const { step, steps, queue, onPutDown, onMenu, chromeRef } = props
	const { name, recipe, n, of } = whereIs(props)
	return (
		<div
			ref={chromeRef}
			className="absolute inset-x-0 top-0 z-10 pt-[max(var(--spacing-xs),env(safe-area-inset-top))] desktop:static desktop:shrink-0 desktop:pt-0"
		>
			<div className="grid h-15 grid-cols-[1fr_minmax(0,auto)_1fr] items-center gap-sm px-sm desktop:h-(--header-height) desktop:px-md">
				<div className="flex items-center gap-sm">
					<PutDown onPress={onPutDown} />
					{queue && queue.evening.length > 1 ? <EveningDots queue={queue} /> : null}
				</div>
				<h1 className="truncate text-row-title text-label-primary">
					{recipe ? <span className="sr-only">{recipe}, </span> : null}
					{name}
				</h1>
				<p aria-live="polite" className="sr-only">
					{recipe ? `${name}, step` : "Step"} {n} of {of}
				</p>
				<Button
					variant="quiet"
					className="tabular gap-sm justify-self-end px-sm font-normal desktop:min-h-8 desktop:text-subtitle"
					aria-haspopup="dialog"
					aria-label={`Step ${n} of ${of}, steps and ingredients`}
					onClick={onMenu}
				>
					{n} of {of}
					<Icon name="list" size="md" />
				</Button>
			</div>
			<div className="flex flex-col gap-md px-lg pb-xs">
				<Progress step={step} steps={steps} />
				{queue?.next ? (
					// A phone on its side has no room for it.
					<div className="[@media(height<26rem)]:hidden">
						<NextDish dish={queue.next} />
					</div>
				) : null}
			</div>
		</div>
	)
}
