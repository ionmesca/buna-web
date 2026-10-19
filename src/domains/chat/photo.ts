// What Chat takes as a photo, and what it says when it can't (pure; native ImportAttachmentTray's
// chatPhoto policy and docs/ux-decisions/2026-08-31-food-vision-attachments.md). One photo per
// message, and words with it: a photo is evidence, never permission, so it is always a question
// the person asks in their own words. Recipe Import keeps its own doors.
import type { PhotoTrouble } from "@/backend"

/** Re-encoded before it leaves: a JPEG at most this many pixels on its longest edge. */
export const PHOTO_LONGEST_EDGE = 2048
export const PHOTO_QUALITY = 0.8
/** The backend's cap for one Chat image (MAX_ATTACHMENT_IMAGE_BYTES). */
export const PHOTO_MAX_BYTES = 10 * 1024 * 1024

export type StagingTrouble = "not_a_photo" | "too_large" | "unreadable" | "one_only" | "being_sent"

/** One sentence under the strip: about the file just offered, never a bare beep. */
export const STAGING_COPY: Record<StagingTrouble, string> = {
	not_a_photo: "Chat reads photos. Use Import a recipe for a PDF.",
	too_large: "That photo is too big to send. Try one taken at a normal size.",
	unreadable: "That photo wouldn't open. Try taking it again.",
	one_only: "One photo per message. Remove it before attaching another.",
	being_sent: "That photo is being sent. Wait for Buna to confirm it.",
}

/** What a person reads when a photo could not go up (native AgentChatAttachmentError). */
export const PHOTO_COPY: Record<PhotoTrouble, string> = {
	signed_out: "Sign in again to send a photo.",
	quota: "That is a lot of photos for one day. Try again tomorrow.",
	expired: "That photo is no longer ready. Remove it, then choose it again.",
	refused: "Buna couldn't use that photo. Choose another one.",
	unavailable: "Buna couldn't send that photo. It is still here, so you can try again.",
	unknown: "The photo is still here. Send again to check the same request.",
}

/** Asked to send a photo that is no longer staged (removed, or Chat moved on). */
export const PHOTO_GONE = "Choose the photo again to ask about it."

/** A file worth decoding: anything the browser calls an image. */
export function screenFile(file: { type: string }): StagingTrouble | undefined {
	return file.type.startsWith("image/") ? undefined : "not_a_photo"
}

/** The re-encoded bytes, refused when they are still over the backend's cap. */
export function screenEncoded(bytes: { size: number }): StagingTrouble | undefined {
	return bytes.size > PHOTO_MAX_BYTES ? "too_large" : undefined
}

/** The size to draw a photo at so its longest edge fits `edge` (never enlarged). */
export function fitWithin(
	width: number,
	height: number,
	edge: number,
): { width: number; height: number } {
	const scale = Math.min(1, edge / Math.max(width, height, 1))
	return {
		width: Math.max(1, Math.round(width * scale)),
		height: Math.max(1, Math.round(height * scale)),
	}
}

/** A photo staged on this page, before it is sent. Nothing here has left the device. */
export interface StagedPhoto {
	id: string
	/** The exact bytes that go up (already a JPEG). */
	blob: Blob
	contentType: string
	/** A small preview made once at staging, for the strip and the bubble. */
	preview: string
	name?: string
}

/** The photo a turn shows: the local preview until the saved row names its own. */
export type TurnPhoto =
	| { kind: "local"; url: string; name?: string }
	| { kind: "saved"; path: string; contentType: string; byteSize: number; name?: string }

/** How a photo reads to a screen reader in the thread. */
export function photoLabel(
	name: string | undefined,
	state: "loading" | "shown" | "broken",
): string {
	if (state === "broken") return "Attached photo couldn't be loaded"
	const named = name?.trim()
	if (named) return `Attached photo, ${named}`
	return state === "loading" ? "Loading attached photo" : "Attached photo"
}
