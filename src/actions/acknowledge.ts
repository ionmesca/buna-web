// What the person is told after an action, as data for the shell's AckHost (a UI SDK toast, one at
// a time, replaced by operation id). Rules (plan 1.8, native chat-ack ruling):
//   - success is shown only on the server's answer; a write that just sets visible state
//     (confirm "none") is its own acknowledgement and shows nothing
//   - an undoable success carries Undo, bound to `undo_run` with the run id the backend returned
//   - a run Chat shows (a card's Use, a receipt's Undo: `shownIn: "chat"`) stands down on success
//     while Chat is mounted, because the thread says it, and a step of something bigger
//     (`shownIn: "screen"`) always does; every other success is acknowledged, Chat open or not, and
//     failures always are
//   - a run the person cancelled says nothing; every other failure shows its copy
//   - acknowledgements never navigate, whoever ran the action
// A slow acknowledged write shows a neutral pending line first (PENDING_AFTER_MS).
import type { ActionDef, ActionResult } from "./define"

export const UNDO_ACTION = "undo_run"
export const PENDING_AFTER_MS = 400
export const PENDING_COPY = "Saving…"

export interface Ack {
	kind: "pending" | "success" | "failure"
	/** The host replaces any visible ack with the same operation id. */
	operationId: string
	message: string
	undo?: { name: typeof UNDO_ACTION; input: { runId: string } }
}

export interface AckSink {
	show(ack: Ack): void
	/** Removes a pending ack whose run ended with nothing to say. */
	dismiss?(operationId: string): void
}

/** Whether a run of `def` will be acknowledged at all on success (so a pending line is honest). */
export function acknowledgesSuccess(def: ActionDef, alreadyShown: boolean): boolean {
	return def.effect === "write" && def.confirm !== "none" && !alreadyShown
}

export function acknowledgement(
	def: ActionDef,
	result: ActionResult,
	{ alreadyShown, failureInline = false }: { alreadyShown: boolean; failureInline?: boolean },
): Ack | null {
	const { operationId } = result
	if (!result.ok) {
		if (result.outcome === "not_sent" && result.code === "cancelled") return null
		// The form already says it, in place.
		if (failureInline) return null
		return { kind: "failure", operationId, message: result.message }
	}
	if (!acknowledgesSuccess(def, alreadyShown)) return null
	const ack: Ack = { kind: "success", operationId, message: result.summary }
	if (def.confirm === "undo" && result.runId)
		ack.undo = { name: UNDO_ACTION, input: { runId: result.runId } }
	return ack
}
