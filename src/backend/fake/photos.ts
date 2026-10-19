// The fake photo routes (ADR 0004): slots and bytes kept in memory, a saved photo read back through
// the preview path the fake agent/chat:listMessages gives, so the demo and tests send and show
// photos with no backend. `failNext` scripts a refusal; "unknown" lands the bytes and loses the
// answer, as a dropped upload response does, so a retry finds the slot already finished.
import { type ChatPhotos, type PhotoTrouble, previewPathOk } from "../chat-photos"
import type { FakeDb } from "./db"

/** The fake's table of upload slots (the backend's chatUploadSessions, metadata only). */
export const UPLOADS = "chatUploadSessions"

export interface FakePhotos extends ChatPhotos {
	failNext(trouble: PhotoTrouble): void
	/** How many slots were reserved (a retry must never reserve a second one). */
	readonly reserved: number
}

export function createFakePhotos(db: FakeDb): FakePhotos {
	const bytes = new Map<string, Blob>()
	const failures: PhotoTrouble[] = []
	let reserved = 0
	return {
		get reserved() {
			return reserved
		},
		failNext(trouble) {
			failures.push(trouble)
		},
		async upload(photo, { reuse } = {}) {
			let sessionId = reuse
			if (sessionId) {
				const slot = db.get(sessionId)
				if (!slot) return { ok: false, trouble: "expired" }
				if (slot.status === "finalized") return { ok: true, sessionId }
			} else {
				reserved += 1
				sessionId = db.insert(UPLOADS, { status: "reserved" })
			}
			const trouble = failures.shift()
			if (trouble && trouble !== "unknown") return { ok: false, trouble }
			bytes.set(sessionId, photo.blob)
			db.patch(sessionId, {
				status: "finalized",
				contentType: photo.contentType,
				byteSize: photo.blob.size,
				...(photo.name ? { displayName: photo.name } : {}),
			})
			return trouble ? { ok: false, trouble, sessionId } : { ok: true, sessionId }
		},
		async load(photo) {
			if (!previewPathOk(photo.previewPath)) return null
			const params = new URLSearchParams(photo.previewPath.split("?")[1])
			const row = db.get(params.get("messageId") ?? "")
			const ids = Array.isArray(row?.attachmentSessionIds) ? row.attachmentSessionIds : []
			const blob = bytes.get(String(ids[Number(params.get("index"))]))
			return blob && blob.size === photo.byteSize ? blob : null
		},
	}
}
