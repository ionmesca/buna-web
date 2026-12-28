// The meal's status mark (native Meal.symbolName and tint): a dashed circle in attention blue
// while the agent's suggestion waits, a plain circle once planned, a filled check in success green
// once cooked, the skip glyph once skipped. Sighted-only: the row speaks the status in words.
// A wide window also has room for the word a suggestion waits on (decision pol-plan-polish, F81).
import { cn } from "@/design-system/cn"
import { Icon, type IconName } from "@/design-system/icons/Icon"
import type { MealStatus } from "../rows"

const MARK: Record<MealStatus, { icon: IconName; tint: string; active?: true }> = {
	suggested: { icon: "circleDashed", tint: "text-status-attention" },
	planned: { icon: "circle", tint: "text-label-secondary" },
	cooked: { icon: "done", tint: "text-status-success", active: true },
	skipped: { icon: "skipped", tint: "text-label-secondary" },
}

export function StatusMark({ status, className }: { status: MealStatus; className?: string }) {
	const mark = MARK[status]
	return (
		<span className={cn("inline-grid text-[calc(24px/1.3)]", mark.tint, className)}>
			<Icon name={mark.icon} active={mark.active} />
		</span>
	)
}

/** How a meal that was cooked before today went down: a thumb once someone said, else its outline. */
export function Verdict({ sentiment }: { sentiment?: "up" | "down" }) {
	return (
		<span
			className={cn(
				"grid size-6 place-items-center text-[calc(20px/1.3)]",
				sentiment === "up"
					? "text-status-success"
					: sentiment === "down"
						? "text-label-primary"
						: "text-label-secondary opacity-70",
			)}
		>
			<Icon
				name={sentiment === "down" ? "thumbsDown" : "thumbsUp"}
				active={sentiment !== undefined}
			/>
		</span>
	)
}

/** What waits on a yes, in the blue of what needs you. */
export function SuggestedTag({ status, className }: { status: MealStatus; className?: string }) {
	if (status !== "suggested") return null
	return (
		<span className={cn("shrink-0 text-subtitle-strong text-attention-ink", className)}>
			Suggested
		</span>
	)
}
