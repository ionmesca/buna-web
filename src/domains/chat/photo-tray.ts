// The photo staged for the next message, shared by every composer on the page like the draft
// (native chatAttachmentTray): one at a time, the one line said about it, and the envelope of the
// send it belongs to until Buna takes it. Framework-free; React reads it through
// useSyncExternalStore. It is one person's in one household (status.ts ChatScope): a sign-out,
// another person or a household switch drops it, and its previews are let go.
import type { ChatAbout } from "./about"
import type { StagedPhoto } from "./photo"
import { type ChatScope, followChatScope } from "./status"

/**
 * One send of the staged photo, kept until Buna takes it, so a retry never puts a second copy of
 * the same question on the wire: it resends the same turn id with the same upload slot.
 */
export interface PhotoEnvelope {
	photoId: string
	clientTurnId: string
	message: string
	/** Where in Cook it was asked; the same words at the next step are another question. */
	about?: ChatAbout
	/** The slot holding the bytes, once they went up (or may have). */
	sessionId?: string
	/** The upload's answer was lost: the slot is probed before the bytes go again. */
	uploadUnknown?: boolean
	/** The slot was probed and resent once already. */
	retried?: boolean
	/** The upload or the turn is on its way, so the photo can't be removed. */
	inFlight: boolean
	/** The slot is gone, or the words changed after the bytes went up: choose the photo again. */
	stale?: boolean
}

export interface TraySnapshot {
	photo?: StagedPhoto
	/** One line under the strip: a refusal or what to do next. */
	note?: string
	envelope?: PhotoEnvelope
	/** Ask about a photo was asked for, and no photo is chosen yet: the strip offers the picker. */
	armed: boolean
}

export interface PhotoTray {
	read(): TraySnapshot
	subscribe(listener: () => void): () => void
	/** False when a photo is staged already (the note says so). */
	stage(photo: StagedPhoto): boolean
	note(text: string | undefined): void
	/** False while the photo is on its way (the note says so). */
	remove(): boolean
	arm(on: boolean): void
	hold(envelope: PhotoEnvelope): void
	/** Buna took the turn: its photo and envelope leave the tray. */
	admitted(clientTurnIds: Iterable<string>): void
	rescope(next: ChatScope, carried: boolean): void
}

const BEING_SENT = "That photo is being sent. Wait for Buna to confirm it."
const ONE_ONLY = "One photo per message. Remove it before attaching another."

/** `release` lets go of a preview (an object URL) once nothing can show it. */
export function createPhotoTray(
	release: (url: string) => void = (url) => URL.revokeObjectURL(url),
): PhotoTray {
	let snapshot: TraySnapshot = { armed: false }
	// Previews a sent or removed photo leaves behind: the thread may still show them until the
	// saved row names its own, so they are let go when Chat moves on.
	const spent: string[] = []
	const listeners = new Set<() => void>()
	const commit = (next: TraySnapshot) => {
		snapshot = next
		for (const listener of [...listeners]) listener()
	}
	const without = (keep: Partial<TraySnapshot> = {}): TraySnapshot => {
		if (snapshot.photo) spent.push(snapshot.photo.preview)
		return { armed: false, ...keep }
	}
	return {
		read: () => snapshot,
		subscribe(listener) {
			listeners.add(listener)
			return () => listeners.delete(listener)
		},
		stage(photo) {
			if (snapshot.photo) {
				release(photo.preview)
				commit({ ...snapshot, note: ONE_ONLY })
				return false
			}
			commit({ photo, armed: false })
			return true
		},
		note(text) {
			const { note: _note, ...rest } = snapshot
			commit(text ? { ...rest, note: text } : rest)
		},
		remove() {
			if (snapshot.envelope?.inFlight) {
				commit({ ...snapshot, note: BEING_SENT })
				return false
			}
			commit(without())
			return true
		},
		arm(on) {
			if (snapshot.armed === on) return
			// Asking again starts afresh: the line about an earlier file goes with it.
			const { note: _note, ...rest } = snapshot
			commit(on ? { ...rest, armed: !snapshot.photo } : { ...snapshot, armed: false })
		},
		hold(envelope) {
			commit({ ...snapshot, envelope })
		},
		admitted(clientTurnIds) {
			const id = snapshot.envelope?.clientTurnId
			if (id && [...clientTurnIds].includes(id)) commit(without())
		},
		rescope(_next, carried) {
			if (carried) return
			const urls = [...spent, ...(snapshot.photo ? [snapshot.photo.preview] : [])]
			spent.length = 0
			for (const url of urls) release(url)
			commit({ armed: false })
		},
	}
}

let shared: PhotoTray | undefined

/** The one tray every composer on this page shares, in Chat's current scope. */
export function sharedPhotoTray(): PhotoTray {
	if (!shared) {
		const tray = createPhotoTray()
		followChatScope(tray.rescope)
		shared = tray
	}
	return shared
}
