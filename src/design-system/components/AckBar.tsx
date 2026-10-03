// The acknowledgement bar: one line saying a change just happened, plus one trailing accessory
// (native AcknowledgementBar.swift). Two placements, one grammar. Floating (toast, agent undo
// bar) is a glass capsule over the page; anchored (ReceiptStrip) is a flat card row in content.
// Presentation only: timers, queues and undo calls live with whoever owns the change.
import { clsx } from "cn/lite"
import { motion } from "motion/react"
import type { ComponentProps } from "react"
import { Icon } from "../icons/Icon"
import { useReducedMotion } from "../motion"

export type AckPlacement = "floating" | "anchored"

export interface AckAction {
	/** The everyday verb ("Undo", "Retry"). Ordinary ink, never green. */
	label: string
	onAction: () => void
	/** The action is running: a quiet spinner takes its slot. */
	working?: boolean
}

export interface AckBarProps extends Omit<ComponentProps<"div">, "children" | "role"> {
	message: string
	action?: AckAction
	/** The explicit ✕, for a bar that persists (anchored, the agent undo bar). */
	onDismiss?: () => void
	placement?: AckPlacement
}

const FACE: Record<AckPlacement, string> = {
	floating: clsx(
		"material-chrome inline-flex min-h-12 max-w-full items-center gap-xs rounded-capsule pl-lg",
		"[box-shadow:var(--shadow-bar),var(--shadow-hairline),var(--shadow-top-light)]",
		// Enter: rise and fade on the snappy spring. Exit (data-ending-style on the bar or its
		// Base UI host): a softer fade down. Both are transitions, so a newer toast retargets.
		"transition-[opacity,translate] duration-(--dur-snappy-morph) ease-snappy",
		"starting:translate-y-(--rise-md) starting:opacity-0",
		"data-ending-style:translate-y-(--rise-sm) data-ending-style:opacity-0 data-ending-style:duration-(--dur-toast-exit) data-ending-style:ease-out",
		"in-data-ending-style:translate-y-(--rise-sm) in-data-ending-style:opacity-0 in-data-ending-style:duration-(--dur-toast-exit) in-data-ending-style:ease-out",
	),
	anchored: clsx(
		"flex h-10 w-full items-center gap-sm rounded-row bg-card pr-xs pl-md",
		"[box-shadow:var(--shadow-hairline),var(--shadow-top-light)]",
	),
}

// Every verb keeps a 44 px target; the floating capsule is 48 px tall around it.
const TARGET = "inline-grid min-h-(--touch-target) shrink-0 place-items-center"
const PRESS =
	"cursor-pointer transition-[scale,opacity] duration-(--dur-press) ease-out active:scale-(--press-scale) active:opacity-(--press-opacity)"

/** A quiet spinner in the verb's slot. A loop, so it stops under reduced motion (a still arc). */
function Spinner() {
	const still = useReducedMotion()
	return (
		<span className={clsx(TARGET, "min-w-(--touch-target)")} aria-hidden="true">
			<motion.span
				className="block size-4 rounded-full border-2 border-label-secondary/25 border-t-label-secondary"
				animate={still ? undefined : { rotate: 360 }}
				transition={{ repeat: Number.POSITIVE_INFINITY, ease: "linear", duration: 0.9 }}
			/>
		</span>
	)
}

function Accessory({ action }: { action: AckAction | undefined }) {
	if (!action) return null
	if (action.working) return <Spinner />
	return (
		<button
			type="button"
			onClick={action.onAction}
			className={clsx(TARGET, PRESS, "px-sm text-subtitle-strong text-action-ordinary")}
		>
			{action.label}
		</button>
	)
}

export function AckBar({
	message,
	action,
	onDismiss,
	placement = "floating",
	className,
	...rest
}: AckBarProps) {
	return (
		<div
			role={placement === "floating" ? "status" : "group"}
			data-placement={placement}
			className={clsx(
				FACE[placement],
				// A trailing verb or ✕ brings its own target padding; a bare message stays symmetric.
				placement === "floating" && (action || onDismiss ? "pr-xs" : "pr-lg"),
				className,
			)}
			{...rest}
		>
			<span className="min-w-0 flex-1 truncate py-sm text-subtitle text-label-primary">
				{message}
			</span>
			<Accessory action={action} />
			{onDismiss ? (
				<button
					type="button"
					onClick={onDismiss}
					aria-label="Dismiss"
					className={clsx(TARGET, PRESS, "size-(--touch-target) text-label-secondary")}
				>
					<Icon name="close" size="xs" />
				</button>
			) : null}
		</div>
	)
}
