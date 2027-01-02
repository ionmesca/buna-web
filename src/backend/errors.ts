// What a person reads when a backend call fails, and whether the failure means "refused" or
// "we do not know". Every write and read path maps errors here, so the copy rules live in one place
// (plan 1.8): a short server domain message with a code is shown as is; anything else gets the calm
// generic line; a lost connection after sending is an unknown outcome, never a refusal.
import { ConvexError } from "convex/values"

export interface UserFacingError {
	/** Stable machine code (`name_conflict`, `version_conflict`, `server_error`, …). */
	code: string
	/** One calm sentence for the person; safe to show as is. */
	message: string
	/** With `quota_exceeded`: which allowance ran out (`recipes.active`, `imports.created`). */
	resource?: string
}

declare global {
	/** public/trouble.js, in the builds that load it: hears of the faults the app itself catches. */
	var bunaTrouble: ((how: "page" | "said", error: unknown, what?: string) => void) | undefined
}

export const ERROR_COPY = {
	generic: "Something failed on our side, so try again in a minute.",
	conflict: "This changed since you looked. Refresh and try again.",
	notApplied: "Couldn't save that. Try again.",
	unknown: "Lost connection, so this may not have saved. Check before you try again.",
} as const

/** Longest server message shown verbatim; longer ones are developer prose, not copy. The kitchen's own
 *  "Buna can't tell who else it is about. Change it in the household's notes." has 123. */
const SHOWABLE_MESSAGE = 140
const CONFLICT_CODES = new Set(["version_conflict", "conflict", "undo_conflict"])
const TRANSPORT_LOSS =
	/connection lost|network ?error|failed to fetch|load failed|networkerror|timed? ?out|offline/i

function copyFor(code: string, message: unknown): string {
	if (CONFLICT_CODES.has(code)) return ERROR_COPY.conflict
	// A used-up allowance says how much, when it is back and what helps: written for people, and long.
	const showable = code === "quota_exceeded" ? Number.POSITIVE_INFINITY : SHOWABLE_MESSAGE
	if (typeof message === "string" && message.length > 0 && message.length <= showable)
		return message
	globalThis.bunaTrouble?.("said", null, `code-${code}`)
	return ERROR_COPY.generic
}

function record(value: unknown): Record<string, unknown> | undefined {
	return value && typeof value === "object" && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: undefined
}

/**
 * Maps any thrown error to copy plus an outcome: `rejected` (the backend answered no; nothing
 * changed) or `unknown` (the request may have reached the backend, and the answer was lost).
 */
export function toUserFacingError(
	error: unknown,
): UserFacingError & { outcome: "rejected" | "unknown" } {
	if (error instanceof ConvexError) {
		const data = record(error.data)
		if (data && typeof data.code === "string") {
			const resource = record(data.details)?.resource
			return {
				code: data.code,
				message: copyFor(data.code, data.message),
				...(typeof resource === "string" ? { resource } : {}),
				outcome: "rejected",
			}
		}
		// A refused request to connect keeps OAuth's own shape.
		if (data && typeof data.error === "string" && data.error !== "server_error")
			return {
				code: data.error,
				message: copyFor(data.error, data.error_description),
				outcome: "rejected",
			}
		globalThis.bunaTrouble?.("said", error)
		return { code: "server_error", message: ERROR_COPY.generic, outcome: "rejected" }
	}
	const name = error instanceof Error ? error.name : ""
	const text = error instanceof Error ? error.message : String(error)
	const lost = name === "AbortError" || TRANSPORT_LOSS.test(text)
	if (!lost) globalThis.bunaTrouble?.("said", error)
	if (lost || error instanceof TypeError)
		return { code: "connection_lost", message: ERROR_COPY.unknown, outcome: "unknown" }
	return { code: "server_error", message: ERROR_COPY.generic, outcome: "rejected" }
}

export type WriteResult =
	| { ok: true; value: unknown; runId?: string }
	| { ok: false; code: string; message: string }

function runIdOf(value: Record<string, unknown>): string | undefined {
	if (typeof value.runId === "string" && value.runId) return value.runId
	const recovery = record(record(value.receipt)?.recovery)
	if (recovery?.class === "reversible" && typeof recovery.undoHandle === "string")
		return recovery.undoHandle
	return undefined
}

/**
 * Reads what a backend write returned. Writes refuse in-band in three shapes: the established
 * `{ ok: false, error: { code, message } }` envelope (version conflicts included), a bare
 * `{ success: false }`, and a receipt whose outcome is `refused`. Anything else is a success; its
 * `runId` (or the receipt's reversible undo handle) is what Undo reverses.
 */
export function readWriteResult(value: unknown): WriteResult {
	const result = record(value)
	if (!result) return { ok: true, value }
	if (result.ok === false) {
		const error = record(result.error)
		const code = typeof error?.code === "string" ? error.code : "rejected"
		return { ok: false, code, message: copyFor(code, error?.message) }
	}
	if (result.success === false)
		return { ok: false, code: "not_applied", message: ERROR_COPY.notApplied }
	if (record(result.receipt)?.outcome === "refused")
		return { ok: false, code: "refused", message: ERROR_COPY.notApplied }
	const runId = runIdOf(result)
	return runId ? { ok: true, value, runId } : { ok: true, value }
}
