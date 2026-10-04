// The receipt a person just opened from Chat, handed to the room it landed in (native
// ShellCoordinator.receiptStrip). Plan and Shopping show it as a ReceiptStrip, the first row of
// their list, with Undo while the run can be reversed. It lasts until it is dismissed, undone,
// replaced by a newer receipt, or its room is left, and it belongs to the Chat scope it was opened
// in (status.ts): a sign-out, another person or a household switch drops it. Loads with Chat, Plan
// or Shopping, never up front.
import { useEffect, useState, useSyncExternalStore } from "react"
import { useRunner } from "@/actions"
import { captureChatScope, followChatScope } from "./status"

export type ReceiptRoom = "plan" | "shopping"

export interface OpenedReceipt {
	/** The run id, or the change id when the change has no run (native ReceiptStripModel.id). */
	id: string
	/** One line: "Fri dinner · Lentil curry", "Added Lemon" (receipts.ts chipSummary). */
	summary: string
	/** Empty when the change can't be undone. */
	runId: string
	room: ReceiptRoom
}

let opened: OpenedReceipt | null = null
/** Runs undone from a strip, so Chat shows them Undone too (its own Undo state is per page). */
let undoneFromStrip: ReadonlySet<string> = new Set()
const listeners = new Set<() => void>()
const mounted: Record<ReceiptRoom, number> = { plan: 0, shopping: 0 }

/** Set once a receipt has been opened on this page: from then on a change of scope forgets it. */
let following = false

/** Hands a tapped receipt to its room, replacing any earlier one; null clears it. */
export function openReceipt(receipt: OpenedReceipt | null): void {
	if (!following) {
		followChatScope((_next, carried) => {
			if (!carried) forgetReceipts()
		})
		following = true
	}
	opened = receipt
	for (const listener of listeners) listener()
}

/** Drops the open strip and what strips undid (a new world in tests; a different person). */
export function forgetReceipts(): void {
	undoneFromStrip = new Set()
	openReceipt(null)
}

/** Chat reads the runs a strip undid, alongside its own. */
export const readStripUndone = (): ReadonlySet<string> => undoneFromStrip

export function subscribeReceipts(listener: () => void) {
	listeners.add(listener)
	return () => {
		listeners.delete(listener)
	}
}

/** Leaving the room clears its strip. Deferred, so a remount (React's strict mode) keeps it. */
function stayWhileMounted(room: ReceiptRoom) {
	mounted[room] += 1
	return () => {
		mounted[room] -= 1
		queueMicrotask(() => {
			if (mounted[room] === 0 && opened?.room === room) openReceipt(null)
		})
	}
}

export interface ReceiptStripState {
	/** Key the strip on it, so a newer receipt enters again. */
	id: string
	summary: string
	/** Present only when the change can be undone. */
	onUndo?: () => void
	undoing: boolean
	onDismiss(): void
}

/** The strip `room` shows as the first row of its list, or null. */
export function useReceiptStrip(room: ReceiptRoom): ReceiptStripState | null {
	const receipt = useSyncExternalStore(
		subscribeReceipts,
		() => opened,
		() => null,
	)
	const runner = useRunner()
	const [undoing, setUndoing] = useState(false)
	useEffect(() => stayWhileMounted(room), [room])
	if (!receipt || receipt.room !== room) return null
	const dismiss = () => {
		if (opened === receipt) openReceipt(null)
	}
	const undo = async () => {
		setUndoing(true)
		const stillHere = captureChatScope()
		const result = await runner.run("undo_run", { runId: receipt.runId }, { source: "pointer" })
		setUndoing(false)
		// A failure keeps the strip; the acknowledgement says what went wrong.
		if (!result.ok || !stillHere()) return
		undoneFromStrip = new Set([...undoneFromStrip, receipt.runId])
		if (opened === receipt) openReceipt(null)
		else for (const listener of listeners) listener()
	}
	return {
		id: receipt.id,
		summary: receipt.summary,
		undoing,
		onDismiss: dismiss,
		onUndo: receipt.runId ? () => void undo() : undefined,
	}
}
