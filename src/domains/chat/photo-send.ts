// Sending the staged photo with a turn (native AgentSessionViewModel.startAttachmentSubmission and
// AgentChatAttachmentPreparer). The photo goes up first; the turn then names only its upload slot.
// One request keeps one envelope until Buna takes it: Retry resends the same turn id with the
// same slot, a slot whose upload answer was lost is probed and resent at most once, and words
// changed after the bytes went up are a new question, so the photo is chosen again rather than
// rebound to a slot Buna may already hold.
import type { ChatPhotos, PhotoTrouble, PhotoUpload } from "@/backend"
import { samePlace } from "./about"
import { PHOTO_COPY, PHOTO_GONE, STAGING_COPY, type StagedPhoto } from "./photo"
import type { PhotoEnvelope, PhotoTray } from "./photo-tray"

export interface PhotoRefusal {
	code: string
	message: string
}

/** Takes the staged photo for this request, or says why it can't go (nothing is sent). */
export function beginPhoto(
	tray: PhotoTray,
	photoId: string,
	{ message, clientTurnId, about }: Pick<PhotoEnvelope, "message" | "clientTurnId" | "about">,
): { photo: StagedPhoto; envelope: PhotoEnvelope } | { refused: PhotoRefusal } {
	const refuse = (code: string, text: string) => {
		tray.note(text)
		return { refused: { code, message: text } }
	}
	const { photo, envelope } = tray.read()
	if (!photo || photo.id !== photoId) return refuse("photo_gone", PHOTO_GONE)
	if (envelope?.photoId === photoId) {
		if (envelope.inFlight) return refuse("photo_in_flight", STAGING_COPY.being_sent)
		if (envelope.stale) return refuse("photo_expired", PHOTO_COPY.expired)
		const same = envelope.message === message && samePlace(envelope.about, about)
		if (envelope.clientTurnId === clientTurnId && same) {
			const again = { ...envelope, inFlight: true }
			tray.hold(again)
			return { photo, envelope: again }
		}
		if (envelope.sessionId) {
			tray.hold({ ...envelope, stale: true })
			return refuse("photo_expired", PHOTO_COPY.expired)
		}
	}
	const fresh: PhotoEnvelope = {
		photoId,
		clientTurnId,
		message,
		...(about ? { about } : {}),
		inFlight: true,
	}
	tray.hold(fresh)
	return { photo, envelope: fresh }
}

export type PhotoSent =
	| { ok: true; sessionId: string }
	| { ok: false; code: string; message: string; uncertain: boolean; stale: boolean }

function settle(envelope: PhotoEnvelope, trouble: PhotoTrouble, sessionId: string | undefined) {
	const reused = envelope.uploadUnknown === true
	const lost = trouble === "unknown"
	// A lost answer on the one retry of a lost answer: the slot can't be trusted a third time.
	const stale = trouble === "expired" || trouble === "refused" || (lost && reused)
	const { sessionId: _slot, uploadUnknown: _unknown, ...rest } = envelope
	const next: PhotoEnvelope = {
		...rest,
		inFlight: false,
		...(reused ? { retried: true } : {}),
		...(lost && !stale && sessionId ? { sessionId, uploadUnknown: true } : {}),
		...(stale ? { stale } : {}),
	}
	return { next, lost, stale }
}

/** Puts the photo's bytes in a slot (or confirms the slot already holds them). */
export async function sendPhoto(
	photos: ChatPhotos | undefined,
	tray: PhotoTray,
	photo: StagedPhoto,
	envelope: PhotoEnvelope,
	signal: AbortSignal,
): Promise<PhotoSent> {
	if (envelope.sessionId && !envelope.uploadUnknown)
		return { ok: true, sessionId: envelope.sessionId }
	const result: PhotoUpload = photos
		? await photos.upload(
				{
					blob: photo.blob,
					contentType: photo.contentType,
					...(photo.name ? { name: photo.name } : {}),
				},
				{ ...(envelope.uploadUnknown ? { reuse: envelope.sessionId } : {}), signal },
			)
		: { ok: false, trouble: "unavailable" }
	if (result.ok) {
		const { uploadUnknown: _unknown, ...rest } = envelope
		tray.hold({ ...rest, sessionId: result.sessionId })
		return { ok: true, sessionId: result.sessionId }
	}
	const { next, lost, stale } = settle(envelope, result.trouble, result.sessionId)
	tray.hold(next)
	const message = stale
		? (result.trouble === "refused" && result.message) ||
			PHOTO_COPY[lost ? "expired" : result.trouble]
		: (result.message ?? PHOTO_COPY[result.trouble])
	if (stale) tray.note(message)
	return { ok: false, code: `photo_${result.trouble}`, message, uncertain: lost && !stale, stale }
}

/** The turn ended before Buna took it: the photo can go again, unless the slot was refused. */
export function settlePhoto(
	tray: PhotoTray,
	clientTurnId: string,
	failure: { message: string; stale?: boolean } | undefined,
): void {
	const envelope = tray.read().envelope
	if (envelope?.clientTurnId !== clientTurnId) return
	tray.hold({ ...envelope, inFlight: false, ...(failure?.stale ? { stale: true } : {}) })
	if (failure?.stale) tray.note(failure.message)
}
