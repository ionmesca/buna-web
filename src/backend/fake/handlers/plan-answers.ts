// What the fake Plan writes answer: done, with its way back, or refused because the meal has changed.
import type { FakeDoc } from "../db"

export const versionOf = (doc: FakeDoc) =>
	typeof doc.updatedAt === "number" ? doc.updatedAt : doc._creationTime

export const receipt = (runId: string) => ({
	outcome: "applied",
	operationId: runId,
	affected: [],
	recovery: { class: "reversible", undoHandle: runId },
})
export const conflict = (slot: FakeDoc) => ({
	ok: false,
	currentVersion: versionOf(slot),
	error: {
		code: "version_conflict",
		message: "This meal changed since you read it.",
		details: { currentVersion: versionOf(slot) },
	},
	receipt: {
		outcome: "refused",
		operationId: "refused",
		affected: [],
		recovery: { class: "irreversible", statement: "nothing changed" },
	},
})
