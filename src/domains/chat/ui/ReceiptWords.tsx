// What a receipt's card says and how it ended: the words and the mark. Both fade over when the run is undone.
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

/** What became of the change. */
export function StatusMark({ receipt }: { receipt: Receipt }) {
	const mark = MARK[receipt.status]
	return (
		<Swap
			state={receipt.status}
			className={cn("grid size-7 shrink-0 place-items-center", mark.tint)}
		>
			<Icon
				name={mark.icon}
				active={mark.active}
				label={receipt.statusLabel}
				size={mark.active ? "chrome" : "lg"}
			/>
		</Swap>
	)
}

/** One line each, so cards of a kind keep one height. */
export function Words({ receipt }: { receipt: Receipt }) {
	return (
		<Swap state={receipt.status} className="flex min-w-0 flex-1 flex-col text-left">
			<span className="truncate text-label-primary text-row-title">{receipt.title}</span>
			{receipt.subtitle ? (
				<span className="truncate text-label-secondary text-subtitle">{receipt.subtitle}</span>
			) : null}
		</Swap>
	)
}
