// The top of Cook: the way to put it down for a moment, the dish, "Step 2 of 5" and a segmented progress
// bar. On a phone "Step 2 of 5" opens the steps and the ingredients; on a desktop without room for the
// ingredients beside the steps there is a button for them (I). A dinner of several dishes adds its dots
// before the dish and, under the progress, the dish waiting behind this one (native EveningDots,
// CookQueueChip). The progress fills from the leading edge on the progress spring (none with reduced
// motion).
import type { ReactNode, Ref } from "react"
import { cn } from "@/design-system/cn"
import { IconButton } from "@/design-system/components/IconButton"
import { Thumb } from "@/design-system/components/Thumb"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { formatDuration } from "@/lib/duration"
import type { MealQueue, QueueDish } from "../rules"
import { Kbd } from "./Kbd"

export interface ChromeProps {
	title: string
	step: number
	count: number
	queue: MealQueue | undefined
	onPutDown: () => void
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

export function Progress({
	step,
	count,
	className,
}: {
	step: number
	count: number
	className?: string
}) {
	const fill =
		"block h-full w-full origin-left rounded-[inherit] bg-status-success transition-transform duration-(--dur-spring-progress) ease-progress motion-reduce:duration-0"
	if (count > 30)
		return (
			<div aria-hidden className={cn("flex h-1", className)}>
				<div className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
					<i className={fill} style={{ transform: `scaleX(${(step + 1) / count})` }} />
				</div>
			</div>
		)
	return (
		<div aria-hidden className={cn("flex h-1 gap-1 desktop:gap-1.5", className)}>
			{Array.from({ length: count }, (_, i) => (
				// biome-ignore lint/suspicious/noArrayIndexKey: one segment per step position
				<div key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
					<i className={fill} style={{ transform: i <= step ? "none" : "scaleX(0)" }} />
				</div>
			))}
		</div>
	)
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

function Top({
	title,
	step,
	count,
	queue,
	onPutDown,
	rail = false,
	children,
}: ChromeProps & { rail?: boolean; children: ReactNode }) {
	return (
		<>
			<div className="flex h-15 items-center gap-sm pr-lg pl-sm desktop:h-(--header-height) desktop:pl-md">
				<PutDown onPress={onPutDown} />
				{queue && queue.evening.length > 1 ? <EveningDots queue={queue} /> : null}
				<h1 className="min-w-0 flex-1 truncate text-row-title text-label-primary">{title}</h1>
				<p aria-live="polite" className="sr-only">
					Step {step + 1} of {count}
				</p>
				{children}
			</div>
			<div className="flex flex-col gap-md px-lg pb-xs">
				<Progress step={step} count={count} />
				{queue?.next ? (
					// Over the steps, which leave the ingredients their column; a phone on its side has no room for it.
					<div className={cn("[@media(height<26rem)]:hidden", rail && "mr-78")}>
						<NextDish dish={queue.next} />
					</div>
				) : null}
			</div>
		</>
	)
}

export function PhoneTop(
	props: ChromeProps & { onMenu: () => void; chromeRef: Ref<HTMLDivElement> },
) {
	const { step, count, onMenu, chromeRef } = props
	return (
		<div
			ref={chromeRef}
			className="absolute inset-x-0 top-0 z-10 pt-[max(var(--spacing-xs),env(safe-area-inset-top))]"
		>
			<Top {...props}>
				<Button
					className="tabular shrink-0 gap-xs px-md"
					aria-haspopup="dialog"
					aria-label={`Step ${step + 1} of ${count}, steps and ingredients`}
					onClick={onMenu}
				>
					Step {step + 1} of {count}
				</Button>
			</Top>
		</div>
	)
}

export function DesktopTop(
	props: ChromeProps & { rail: boolean; sheet: boolean; onIngredients: () => void },
) {
	const { step, count, rail, sheet, onIngredients } = props
	return (
		<div className="shrink-0">
			<Top {...props}>
				<span aria-hidden className="tabular shrink-0 text-subtitle text-label-secondary">
					Step {step + 1} of {count}
				</span>
				{rail ? null : (
					<Button
						variant="quiet"
						size="sm"
						onClick={onIngredients}
						aria-expanded={sheet}
						className="gap-sm"
					>
						<Icon name="listNumbers" size="sm" />
						Ingredients
						<Kbd>I</Kbd>
					</Button>
				)}
			</Top>
		</div>
	)
}
