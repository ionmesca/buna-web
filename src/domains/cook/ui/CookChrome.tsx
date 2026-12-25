// Cook's chrome: on a phone, ✕, the dish and "Step 2 of 5", and ☰ over a segmented progress bar; on
// desktop a top row with Close (Esc), the same words and, without the rail, Ingredients (I). A
// dinner of several dishes adds its dots before the dish and, under the progress, the dish waiting
// behind this one (native EveningDots, CookQueueChip). The progress fills from the leading edge on
// the progress spring (none with reduced motion).
import type { Ref } from "react"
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
	onClose: () => void
}

const Counter = ({ step, count }: { step: number; count: number }) => (
	<span aria-live="polite" className="tabular">
		Step {step + 1} of {count}
	</span>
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
		<div aria-hidden className={cn("flex h-1 gap-1", className)}>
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
function NextDish({ dish, className }: { dish: QueueDish; className?: string }) {
	return (
		<div
			className={cn(
				"flex w-full items-center gap-sm rounded-row bg-surface px-md py-sm text-subtitle text-label-primary",
				className,
			)}
		>
			<Thumb src={dish.imageUrl} dish={dish.title} alt="" size={30} radius="chip" />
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

/** The dish on screen, after the dinner's dots when there are several. */
function DishTitle({ title, queue }: Pick<ChromeProps, "title" | "queue">) {
	return (
		<span className="flex min-w-0 max-w-full items-center gap-sm text-label-secondary">
			{queue && queue.evening.length > 1 ? <EveningDots queue={queue} /> : null}
			<span className="truncate">{title}</span>
		</span>
	)
}

export function PhoneTop(
	props: ChromeProps & { onMenu: () => void; chromeRef: Ref<HTMLDivElement> },
) {
	const { title, step, count, queue, onClose, onMenu, chromeRef } = props
	return (
		<div
			ref={chromeRef}
			className="absolute inset-x-0 top-0 z-10 px-md pt-[max(var(--spacing-sm),env(safe-area-inset-top))]"
		>
			<div className="flex h-11 items-center">
				<IconButton icon="close" aria-label="Close cooking" onClick={onClose} />
				<div className="flex min-w-0 flex-1 flex-col items-center text-footnote">
					<DishTitle title={title} queue={queue} />
					<span className="text-subtitle-strong text-label-primary">
						<Counter step={step} count={count} />
					</span>
				</div>
				<IconButton
					icon="list"
					aria-label="Steps and ingredients"
					aria-haspopup="dialog"
					onClick={onMenu}
				/>
			</div>
			<div className="mx-sm mt-sm flex flex-col gap-md">
				<Progress step={step} count={count} />
				{queue?.next ? <NextDish dish={queue.next} /> : null}
			</div>
		</div>
	)
}

export function DesktopTop(
	props: ChromeProps & { rail: boolean; railOpen: boolean; onIngredients: () => void },
) {
	const { title, step, count, queue, onClose, rail, railOpen, onIngredients } = props
	return (
		<>
			{/* With the rail, the row stops where the rail begins, so the title sits over the steps. */}
			<div
				className={cn(
					"col-span-full flex h-14 items-center gap-md px-lg",
					rail && "pr-[calc(340px+var(--spacing-lg))]",
				)}
			>
				<Button
					variant="quiet"
					size="sm"
					onClick={onClose}
					aria-label="Close cooking"
					className="gap-sm"
				>
					<Icon name="close" size="sm" />
					Close
					<Kbd>Esc</Kbd>
				</Button>
				<p className="flex min-w-0 flex-1 items-center justify-center gap-1.5 text-subtitle-strong">
					<span className="min-w-0 font-medium">
						<DishTitle title={title} queue={queue} />
					</span>
					<span aria-hidden>·</span>
					<span className="shrink-0">
						<Counter step={step} count={count} />
					</span>
				</p>
				{rail ? (
					<span className="w-[104px]" />
				) : (
					<Button
						variant="quiet"
						size="sm"
						onClick={onIngredients}
						aria-expanded={railOpen}
						className="gap-sm"
					>
						<Icon name="listNumbers" size="sm" />
						Ingredients
						<Kbd>I</Kbd>
					</Button>
				)}
			</div>
			<Progress step={step} count={count} className="col-span-full px-xl pb-1.5" />
			{/* As wide as the steps under it. */}
			<div className="col-start-1 px-xxl">
				{queue?.next ? (
					<NextDish dish={queue.next} className="mx-auto mt-sm max-w-[720px]" />
				) : null}
			</div>
		</>
	)
}
