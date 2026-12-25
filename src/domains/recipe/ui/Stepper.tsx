// The serves stepper (native servesStepper): minus and plus round the count in one muted capsule.
// The Read page shows the count, the editor lets you type it.
import type { ReactNode } from "react"
import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"

const STEP =
	"press-scale hover-wash grid size-(--touch-target) place-items-center rounded-full text-label-primary disabled:opacity-40 desktop:size-8"

export function ServingsStepper(props: {
	/** Whether there is a smaller, or a larger, count to go to. */
	fewer: boolean
	more: boolean
	onStep(delta: 1 | -1): void
	className?: string
	children: ReactNode
}) {
	return (
		<fieldset
			aria-label="Servings"
			className={cn(
				"m-0 flex shrink-0 items-center rounded-capsule border-0 bg-muted p-0",
				props.className,
			)}
		>
			<button
				type="button"
				className={STEP}
				aria-label="Fewer servings"
				data-tip=""
				disabled={!props.fewer}
				onClick={() => props.onStep(-1)}
			>
				<Icon name="minus" />
			</button>
			{props.children}
			<button
				type="button"
				className={STEP}
				aria-label="More servings"
				data-tip=""
				disabled={!props.more}
				onClick={() => props.onStep(1)}
			>
				<Icon name="add" />
			</button>
		</fieldset>
	)
}
