// How many things are waiting for you (native NotificationBadge.swift): attention blue, never red,
// because a count is something to look at and not a failure. Nothing at zero.
import { cn } from "../cn"

export interface CountBadgeProps {
	count: number | undefined
	className?: string
}

export function CountBadge({ count, className }: CountBadgeProps) {
	if (!count) return null
	return (
		<span
			className={cn(
				"tabular inline-grid h-4.5 min-w-4.5 place-items-center rounded-capsule bg-attention-solid px-1.25 text-micro text-ink-on-solid",
				className,
			)}
		>
			<span className="sr-only">, </span>
			{count}
		</span>
	)
}
