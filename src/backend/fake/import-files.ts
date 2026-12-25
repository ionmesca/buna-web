// The fake Recipe Import file route (ADR 0004): slots kept in memory as importUploadSessions rows,
// so the demo and tests attach photos and PDFs with no backend. A finished slot is what the fake
// createJob consumes. `failNext` scripts a refusal, with the route's own sentence when given.
import type { PhotoTrouble } from "../chat-photos"
import type { ImportFiles } from "../import-files"
import type { FakeDb } from "./db"

/** The fake's table of import upload slots (the backend's importUploadSessions, metadata only). */
export const IMPORT_UPLOADS = "importUploadSessions"

export interface FakeImportFiles extends ImportFiles {
	failNext(trouble: PhotoTrouble, message?: string): void
	/** How many files went up, finished or not. */
	readonly sent: number
}

export function createFakeImportFiles(db: FakeDb): FakeImportFiles {
	const failures: { trouble: PhotoTrouble; message?: string }[] = []
	let sent = 0
	return {
		get sent() {
			return sent
		},
		failNext(trouble, message) {
			failures.push({ trouble, ...(message ? { message } : {}) })
		},
		async upload(file, { householdId }) {
			sent += 1
			const failure = failures.shift()
			if (failure) return { ok: false, ...failure }
			const sessionId = db.insert(IMPORT_UPLOADS, {
				status: "finalized",
				householdId,
				contentType: file.contentType,
				byteSize: file.blob.size,
				...(file.name ? { displayName: file.name } : {}),
			})
			return { ok: true, sessionId }
		},
	}
}
