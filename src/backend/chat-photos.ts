// Chat's private photo routes, part of the chat seam (ADR 0004; native AgentChatAttachments.swift).
// A photo goes up in two steps: `agent/chatAttachments:reserveUpload` reserves a slot, then the
// bytes go to `{site}/agent/chat/attachments/upload?sessionId=`. The turn names only that opaque
// session id; storage ids and URLs never reach the page. A saved photo comes back through
// `{site}/agent/chat/attachments/preview` with the bearer, never cached.
//
// A dropped upload answer is special: the bytes may have landed. The preview route is also a status
// probe for a slot (200 finalized, 409 still reserved), so the answer is probed once, and a retry
// probes the same slot and sends the same bytes to it at most once. Nothing here reserves a second
// slot for one request.
import { ConvexError } from "convex/values"

export type PhotoTrouble =
	| "signed_out"
	| "quota"
	| "expired"
	| "refused"
	| "unavailable"
	| "unknown"

/** The bytes to send: already a JPEG, sized for Buna to read. */
export interface PhotoBytes {
	blob: Blob
	contentType: string
	name?: string
}

export type PhotoUpload =
	| { ok: true; sessionId: string }
	| {
			ok: false
			trouble: PhotoTrouble
			/** The slot that may hold the bytes already: a retry probes it instead of reserving. */
			sessionId?: string
			/** The server's own sentence, when it gave one. */
			message?: string
	  }

/** A saved photo, as agent/chat:listMessages names it. */
export interface SavedPhoto {
	previewPath: string
	contentType: string
	byteSize: number
}

export interface ChatPhotos {
	/** Sends one photo. `reuse`: a slot whose upload answer was lost; it is probed, never re-reserved. */
	upload(
		photo: PhotoBytes,
		options?: { reuse?: string; signal?: AbortSignal },
	): Promise<PhotoUpload>
	/** A saved photo's bytes, or null when they can't be shown (gone, signed out, not what was saved). */
	load(photo: SavedPhoto, signal?: AbortSignal): Promise<Blob | null>
}

const PREVIEW = "/agent/chat/attachments/preview"
const SHOWABLE = 120

/** Only the private preview route, with exactly a message id and an index, ever gets the bearer. */
export function previewPathOk(path: string): boolean {
	if (!path.startsWith(`${PREVIEW}?`)) return false
	const params = new URLSearchParams(path.slice(PREVIEW.length + 1))
	const names = [...params.keys()]
	const index = params.get("index") ?? ""
	return (
		names.length === 2 &&
		new Set(names).size === 2 &&
		!!params.get("messageId") &&
		/^\d+$/.test(index)
	)
}

/** What a refused reserve means for the person (shared with Recipe Import's files). */
export function troubleOfReserve(error: unknown): PhotoTrouble {
	if (!(error instanceof ConvexError)) return "unavailable"
	const data = error.data as { code?: unknown } | undefined
	const code = typeof data?.code === "string" ? data.code.toLowerCase() : ""
	if (/quota|rate_limit|limit/.test(code)) return "quota"
	if (/gone|expired/.test(code)) return "expired"
	if (/unauth|signed/.test(code)) return "signed_out"
	return "refused"
}

/** The route's own code and, when short enough to show, its sentence. */
export async function refusalOf(response: Response): Promise<{ code: string; message?: string }> {
	try {
		const body = (await response.json()) as Record<string, unknown>
		const code = [body.code, body.reason].find((v) => typeof v === "string") as string | undefined
		const message = typeof body.error === "string" ? body.error : undefined
		return {
			code: (code ?? "").toLowerCase(),
			...(message && message.length <= SHOWABLE ? { message } : {}),
		}
	} catch {
		return { code: "" }
	}
}

type Probe = "finalized" | "reserved" | PhotoTrouble

/** How the routes are reached: a fetch, and the URL of a route for one slot. */
interface Wire {
	fetch(input: string, init?: RequestInit): Promise<Response>
	route(path: string, sessionId: string): string
}

/** What the preview route says of a slot: finished, still waiting for bytes, or gone. */
async function probe(wire: Wire, sessionId: string, token: string): Promise<Probe> {
	try {
		const response = await wire.fetch(wire.route(PREVIEW, sessionId), {
			headers: { authorization: `Bearer ${token}` },
			cache: "no-store",
		})
		void response.body?.cancel()
		if (response.ok) return "finalized"
		if (response.status === 401 || response.status === 403) return "signed_out"
		if (response.status === 410) return "expired"
		if (response.status === 409) return "reserved"
		return "unknown"
	} catch {
		return "unknown"
	}
}

/** A dropped upload answer: the slot says whether the bytes landed. */
async function lost(wire: Wire, sessionId: string, token: string): Promise<PhotoUpload> {
	const status = await probe(wire, sessionId, token)
	if (status === "finalized") return { ok: true, sessionId }
	if (status === "reserved" || status === "unknown")
		return { ok: false, trouble: "unknown", sessionId }
	return { ok: false, trouble: status }
}

async function post(
	wire: Wire,
	sessionId: string,
	photo: PhotoBytes,
	token: string,
	signal?: AbortSignal,
): Promise<PhotoUpload> {
	let response: Response
	try {
		response = await wire.fetch(wire.route("/agent/chat/attachments/upload", sessionId), {
			method: "POST",
			headers: { authorization: `Bearer ${token}`, "content-type": photo.contentType },
			body: photo.blob,
			...(signal ? { signal } : {}),
		})
	} catch {
		return lost(wire, sessionId, token)
	}
	if (response.ok) return { ok: true, sessionId }
	if (response.status === 401 || response.status === 403)
		return { ok: false, trouble: "signed_out" }
	const { code, message } = await refusalOf(response)
	if (response.status === 410 || code.includes("expired")) return { ok: false, trouble: "expired" }
	if (response.status === 429 || /quota|rate_limit/.test(code))
		return { ok: false, trouble: "quota" }
	if (response.status >= 500) return { ok: false, trouble: "unavailable" }
	return { ok: false, trouble: "refused", ...(message ? { message } : {}) }
}

export function createChatPhotos(options: {
	siteUrl: string
	getToken(): Promise<string | null>
	reserve(name?: string): Promise<string>
	fetch?: (input: string, init?: RequestInit) => Promise<Response>
}): ChatPhotos {
	const doFetch = options.fetch ?? ((input, init) => globalThis.fetch(input, init))
	const wire: Wire = {
		fetch: doFetch,
		route: (path, sessionId) =>
			`${options.siteUrl}${path}?sessionId=${encodeURIComponent(sessionId)}`,
	}

	return {
		async upload(photo, { reuse, signal } = {}) {
			const token = await options.getToken()
			if (!token) return { ok: false, trouble: "signed_out" }
			if (reuse) {
				const status = await probe(wire, reuse, token)
				if (status === "finalized") return { ok: true, sessionId: reuse }
				if (status === "unknown") return { ok: false, trouble: "unknown", sessionId: reuse }
				if (status !== "reserved") return { ok: false, trouble: status }
				return post(wire, reuse, photo, token, signal)
			}
			let sessionId: string
			try {
				sessionId = await options.reserve(photo.name)
			} catch (error) {
				return { ok: false, trouble: troubleOfReserve(error) }
			}
			return post(wire, sessionId, photo, token, signal)
		},
		async load(photo, signal) {
			if (!previewPathOk(photo.previewPath)) return null
			const token = await options.getToken()
			if (!token) return null
			try {
				const response = await doFetch(`${options.siteUrl}${photo.previewPath}`, {
					headers: { authorization: `Bearer ${token}`, accept: photo.contentType },
					cache: "no-store",
					...(signal ? { signal } : {}),
				})
				const type = response.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase()
				const cache = response.headers.get("cache-control")?.toLowerCase() ?? ""
				if (!response.ok || type !== photo.contentType.toLowerCase() || !cache.includes("no-store"))
					return null
				const blob = await response.blob()
				// The size the saved row names: anything else is not the photo that was sent.
				return blob.size === photo.byteSize ? blob : null
			} catch {
				return null
			}
		},
	}
}
