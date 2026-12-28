import { ConvexError } from "convex/values"
import { describe, expect, test } from "vitest"
import { readWriteResult, toUserFacingError } from "./errors"

const GENERIC = "Something failed on our side, so try again in a minute."
const CONFLICT = "This changed since you looked. Refresh and try again."

describe("toUserFacingError", () => {
	test("a used-up allowance is said whole, however long, and names which one", () => {
		const message =
			"This household has used all 10 recipe imports for this month. The count starts again on 2027-01-01. Buna Cloud Plus includes 100 a month."
		const error = new ConvexError({
			code: "quota_exceeded",
			message,
			details: { limit: 10, current: 10, resource: "imports.created" },
		})
		expect(toUserFacingError(error)).toEqual({
			code: "quota_exceeded",
			message,
			resource: "imports.created",
			outcome: "rejected",
		})
	})

	test("a short domain error keeps its code and message, and was refused", () => {
		const error = new ConvexError({ code: "name_conflict", message: "A collection has that name." })
		expect(toUserFacingError(error)).toEqual({
			code: "name_conflict",
			message: "A collection has that name.",
			outcome: "rejected",
		})
	})

	test("a long domain message keeps the code but shows the calm copy", () => {
		const error = new ConvexError({ code: "invalid_request", message: "x".repeat(121) })
		expect(toUserFacingError(error)).toEqual({
			code: "invalid_request",
			message: GENERIC,
			outcome: "rejected",
		})
	})

	test("a thrown version conflict says the thing changed", () => {
		const error = new ConvexError({ code: "version_conflict", message: "Version 3 is stale." })
		expect(toUserFacingError(error)).toEqual({
			code: "version_conflict",
			message: CONFLICT,
			outcome: "rejected",
		})
	})

	test("a redacted server error is a refusal with the calm copy", () => {
		expect(toUserFacingError(new Error("[Request ID: 1a2b] Server Error"))).toEqual({
			code: "server_error",
			message: GENERIC,
			outcome: "rejected",
		})
	})

	test("a lost connection means the answer is unknown, not refused", () => {
		const lost = toUserFacingError(new Error("Connection lost while action was in flight"))
		expect(lost.outcome).toBe("unknown")
		expect(lost.code).toBe("connection_lost")
		expect(toUserFacingError(new TypeError("Failed to fetch")).outcome).toBe("unknown")
	})
})

describe("readWriteResult", () => {
	test("a success carries the run that Undo reverses", () => {
		expect(readWriteResult({ success: true, runId: "change_1_abc" })).toEqual({
			ok: true,
			value: { success: true, runId: "change_1_abc" },
			runId: "change_1_abc",
		})
	})

	test("the receipt's undo handle is the run when no runId field is sent", () => {
		const value = {
			undone: 2,
			receipt: { outcome: "applied", recovery: { class: "reversible", undoHandle: "undo_9" } },
		}
		expect(readWriteResult(value)).toMatchObject({ ok: true, runId: "undo_9" })
	})

	test("a structured refusal is not a success", () => {
		expect(
			readWriteResult({
				ok: false,
				error: { code: "nothing_to_undo", message: "Nothing reversible is recorded." },
			}),
		).toEqual({ ok: false, code: "nothing_to_undo", message: "Nothing reversible is recorded." })
	})

	test("a version conflict envelope uses the conflict copy", () => {
		expect(
			readWriteResult({
				ok: false,
				currentVersion: 4,
				error: { code: "version_conflict", message: "Stale.", details: { currentVersion: 4 } },
			}),
		).toEqual({ ok: false, code: "version_conflict", message: CONFLICT })
	})

	test("a bare success:false is a refusal with the calm copy", () => {
		expect(readWriteResult({ success: false })).toEqual({
			ok: false,
			code: "not_applied",
			message: "Couldn't save that. Try again.",
		})
	})

	test("a refused receipt is a refusal", () => {
		expect(readWriteResult({ receipt: { outcome: "refused", recovery: {} } })).toMatchObject({
			ok: false,
			code: "refused",
		})
	})
})
