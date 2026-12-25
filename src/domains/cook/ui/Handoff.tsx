// Between the dishes of one dinner (native CookHandoffView): "Rice, done", what is next and how long
// it takes, Start (the next dish, by name), Not yet (Done for the dish just finished, native
// onStop). ✕ and the dinner's dots stay where Cook has them, and the timers and a live call stay in
// reach at the bottom. No count or feedback here: Done has them. Rises in once, 400 ms snappy; a
// fade with reduced motion.
import type { ReactNode } from "react"
import { cn } from "@/design-system/cn"
import { IconButton } from "@/design-system/components/IconButton"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { type MealQueue, nextDishLine, type QueueDish } from "../rules"
import { EveningDots } from "./CookChrome"
import { STACK_ROWS } from "./CookStack"
import { Kbd } from "./Kbd"

export interface HandoffProps {
	title: string
	next: QueueDish
	queue: MealQueue
	desktop: boolean
	/** The dinner's timer dock, and the call's face. */
	dock: ReactNode
	onClose: () => void
	onStart: () => void
	onNotYet: () => void
}

export function Handoff(props: HandoffProps) {
	const { title, next, queue, desktop, dock, onClose, onStart, onNotYet } = props
	return (
		<section
			aria-label={`${title}, done`}
			className="absolute inset-0 z-20 flex flex-col overflow-y-auto bg-background text-center"
		>
			<div className="grid shrink-0 grid-cols-[1fr_auto_1fr] items-center px-md pt-[max(var(--spacing-sm),env(safe-area-inset-top))] desktop:h-14 desktop:px-lg desktop:pt-0">
				{desktop ? (
					<Button
						variant="quiet"
						size="sm"
						onClick={onClose}
						aria-label="Close cooking"
						className="gap-sm justify-self-start"
					>
						<Icon name="close" size="sm" />
						Close
					</Button>
				) : (
					<IconButton icon="close" aria-label="Close cooking" onClick={onClose} />
				)}
				<EveningDots queue={queue} />
			</div>
			<div
				className={cn(
					"flex flex-1 flex-col items-center px-xl transition-[opacity,translate] duration-(--dur-celebrate) ease-snappy",
					"starting:translate-y-(--rise-lg) starting:opacity-0 motion-reduce:duration-(--dur-press) motion-reduce:starting:translate-y-0",
				)}
			>
				<div className="my-auto flex flex-col items-center py-xxl">
					<Icon name="done" size="hero" className="text-status-success" />
					<h1 className="mt-lg max-w-[440px] text-title text-balance text-label-primary [overflow-wrap:anywhere]">
						{title}, done
					</h1>
					<p className="mt-sm max-w-[440px] text-pretty text-subtitle text-label-secondary">
						{nextDishLine(next)}
					</p>
				</div>
				<div className="flex w-full max-w-[354px] shrink-0 flex-col items-center gap-md pb-xxl desktop:mb-[18vh]">
					<div className={cn(STACK_ROWS, "justify-center [&>*]:pointer-events-auto")}>{dock}</div>
					<Button variant="affirmative" className="h-12 w-full px-xl" onClick={onStart} autoFocus>
						<span className="truncate">Start {next.title}</span>
						<Icon name="chevronRight" size="sm" />
					</Button>
					<Button variant="quiet" onClick={onNotYet} className="gap-sm">
						Not yet
						{desktop ? <Kbd>Esc</Kbd> : null}
					</Button>
				</div>
			</div>
		</section>
	)
}
