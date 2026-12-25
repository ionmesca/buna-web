// What a receipt says and how it ended: the words and the mark, loud on a card and quiet on a
// consequence's row. Both fade over when the run is undone.
import { cn } from "@/design-system/cn"
import { Icon, type IconName } from "@/design-system/icons/Icon"
import type { Receipt } from "../receipts"
import { Swap } from "./motion"

const MARK: Record<Receipt["status"], { icon: IconName; tint: string; active?: true }> = {
	applied: { icon: "done", tint: "text-status-success", active: true },
	attention: { icon: "warning", tint: "text-warning-ink" },
	undone: { icon: "undo", tint: "text-label-secondary" },
	reversed: { icon: "undo", tint: "text-label-secondary" },
	restored: { icon: "undo", tint: "text-label-secondary" },
}

/** What became of the change. `quiet`: a consequence, whose mark is as small as its words. */
export function StatusMark({ receipt, quiet = false }: { receipt: Receipt; quiet?: boolean }) {
	const mark = MARK[receipt.status]
	return (
		<Swap
			state={receipt.status}
			className={cn("grid shrink-0 place-items-center", quiet ? "h-[1lh]" : "size-7", mark.tint)}
		>
			<Icon
				name={mark.icon}
				active={mark.active}
				label={receipt.statusLabel}
				size={quiet ? "sm" : mark.active ? "chrome" : "lg"}
			/>
		</Swap>
	)
}

/** One line each, so cards of a kind keep one height; a consequence says all of what went wrong. */
export function Words({ receipt, quiet = false }: { receipt: Receipt; quiet?: boolean }) {
	return (
		<Swap state={receipt.status} className="flex min-w-0 flex-1 flex-col text-left">
			<span
				className={cn(
					"text-label-primary",
					quiet ? "text-pretty text-subtitle-strong" : "truncate text-row-title",
				)}
			>
				{receipt.title}
			</span>
			{receipt.subtitle ? (
				<span
					className={cn("text-subtitle text-label-secondary", quiet ? "text-pretty" : "truncate")}
				>
					{receipt.subtitle}
				</span>
			) : null}
		</Swap>
	)
}
