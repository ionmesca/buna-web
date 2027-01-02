// Where a receipt leads: the evening on the Plan, or the list, which says there what was just changed.
import type { ReactNode } from "react"
import { cn } from "@/design-system/cn"
import { type OpenedReceipt, openReceipt, type ReceiptRoom } from "../receipt-strip"
import { chipSummary, type Receipt, receiptOf } from "../receipts"
import type { ChatChange } from "../rules"
import { useOpenInApp } from "./ChatLink"

/** Where a receipt opens (backend/links.ts paths), or nothing for memory and undo receipts. */
export function placeOf(change: ChatChange, receipt: Receipt): string | undefined {
	if (change.kind === "undo" || receipt.family === "memory") return undefined
	if (receipt.family === "slot" && change.slotId) {
		const meal = change.dishId ? `${change.slotId}:${change.dishId}` : change.slotId
		return `/plan?meal=${encodeURIComponent(meal)}`
	}
	if (receipt.family === "shopping" || receipt.family === "pantry") return "/shopping"
	if (receipt.family === "slot") return "/plan"
	return undefined
}

const roomOf = (to: string): ReceiptRoom | undefined =>
	to.startsWith("/plan") ? "plan" : to.startsWith("/shopping") ? "shopping" : undefined

/** What the room it opens shows as its strip (native ShellCoordinator.openAgentChange). */
function stripFor(change: ChatChange, runId: string, undone: boolean, to: string) {
	const room = roomOf(to)
	if (!room) return undefined
	const reversible = runId !== "" && !undone
	const strip: OpenedReceipt = {
		id: runId || change.id,
		summary: chipSummary(change, undone),
		runId: reversible ? runId : "",
		room,
	}
	return strip
}

/** A card, a plate or a row that is a button only when it has somewhere to open. */
export function Tappable({
	change,
	runId,
	undone,
	className,
	press,
	children,
}: {
	change: ChatChange
	runId: string
	undone: boolean
	className: string
	/** How it answers a finger when it opens something: a card scales, a row dims. */
	press: string
	children: ReactNode
}) {
	const open = useOpenInApp()
	const to = placeOf(change, receiptOf(change, undone))
	if (!to) return <div className={className}>{children}</div>
	return (
		<button
			type="button"
			onClick={() => {
				const strip = stripFor(change, runId, undone, to)
				if (strip) openReceipt(strip)
				open(to)
			}}
			className={cn(className, press)}
		>
			{children}
		</button>
	)
}
