// Cook's chrome (recipe-proto v1): on a phone, ✕, the dish and "Step 2 of 5", and ☰ over a
// segmented progress bar; on desktop a top row with Close (Esc), the same words and, without the
// rail, Ingredients (I). A dinner of several dishes adds its dots and the "Rice · Dish 1 of 2"
// chip. The progress fills from the leading edge on the progress spring (none with reduced motion).
import type { Ref } from "react"
import { cn } from "@/design-system/cn"
import { IconButton } from "@/design-system/components/IconButton"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import type { MealQueue } from "../rules"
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

export function PhoneTop(
	props: ChromeProps & { onMenu: () => void; chromeRef: Ref<HTMLDivElement> },
) {
	const { title, step, count, queue, onClose, onMenu, chromeRef } = props
	const multi = queue && queue.evening.length > 1
	return (
		<div
			ref={chromeRef}
			className="absolute inset-x-0 top-0 z-10 px-md pt-[max(var(--spacing-sm),env(safe-area-inset-top))]"
		>
			<div className="flex h-11 items-center">
				<IconButton icon="close" aria-label="Close cooking" onClick={onClose} />
				<div className="flex min-w-0 flex-1 flex-col items-center text-center">
					{multi ? (
						<EveningDots queue={queue} />
					) : (
						<span className="max-w-full truncate text-footnote text-label-secondary">{title}</span>
					)}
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
			<Progress step={step} count={count} className="mx-sm mt-sm" />
			{multi ? (
				<div
					aria-hidden
					className="mx-auto mt-[10px] flex h-[30px] w-fit max-w-[300px] items-center gap-1.5 rounded-capsule bg-muted px-md text-footnote font-semibold"
				>
					<span className="truncate">{title}</span>
					<span className="shrink-0 font-medium text-label-secondary">
						· Dish {queue.current + 1} of {queue.evening.length}
					</span>
				</div>
			) : null}
		</div>
	)
}

export function DesktopTop(
	props: ChromeProps & { rail: boolean; railOpen: boolean; onIngredients: () => void },
) {
	const { title, step, count, queue, onClose, rail, railOpen, onIngredients } = props
	const multi = queue && queue.evening.length > 1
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
				<p className="flex flex-1 items-center justify-center gap-1.5 text-center text-subtitle-strong">
					{multi ? <EveningDots queue={queue} /> : null}
					<span className="truncate font-medium text-label-secondary">{title}</span>
					<span aria-hidden>·</span>
					<Counter step={step} count={count} />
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
		</>
	)
}
