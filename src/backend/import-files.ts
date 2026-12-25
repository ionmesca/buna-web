// Recipe Import's private file route (native ImportAttachments.swift, IR18 A2 v5): a photo or a PDF
// goes up in two steps. `importAttachments:reserveUpload` reserves a slot, then the bytes go to
// `{site}/api/v1/import/upload?sessionId=`, which stores and checks them itself. The job names only
// the session ids; storage ids never reach the page. The route has no status read, so a lost
// answer is not probed: that slot is left to the server's expiry and a new try reserves another.
import { type PhotoBytes, type PhotoUpload, refusalOf, troubleOfReserve } from "./chat-photos"

export interface ImportFiles {
	/** Sends one file for a household and answers the session id a job there can name. */
	upload(
		file: PhotoBytes,
		options: { householdId: string; signal?: AbortSignal },
	): Promise<PhotoUpload>
}

export function createImportFiles(options: {
	siteUrl: string
	getToken(): Promise<string | null>
	/** The slot, reserved in the household the job will be made in. */
	reserve(householdId: string, name?: string): Promise<string>
	fetch?: (input: string, init?: RequestInit) => Promise<Response>
}): ImportFiles {
	const doFetch = options.fetch ?? ((input, init) => globalThis.fetch(input, init))
	return {
		async upload(file, { householdId, signal }) {
			const token = await options.getToken()
			if (!token) return { ok: false, trouble: "signed_out" }
			let sessionId: string
			try {
				sessionId = await options.reserve(householdId, file.name)
			} catch (error) {
				return { ok: false, trouble: troubleOfReserve(error) }
			}
			let response: Response
			try {
				response = await doFetch(
					`${options.siteUrl}/api/v1/import/upload?sessionId=${encodeURIComponent(sessionId)}`,
					{
						method: "POST",
						headers: { authorization: `Bearer ${token}`, "content-type": file.contentType },
						body: file.blob,
						...(signal ? { signal } : {}),
					},
				)
			} catch {
				return { ok: false, trouble: "unavailable" }
			}
			if (response.ok) return { ok: true, sessionId }
			if (response.status === 401 || response.status === 403)
				return { ok: false, trouble: "signed_out" }
			const { code, message } = await refusalOf(response)
			if (response.status === 410 || code.includes("expired"))
				return { ok: false, trouble: "expired" }
			if (response.status === 429 || /quota|rate_limit|limit_reached/.test(code))
				return { ok: false, trouble: "quota" }
			if (response.status === 408 || response.status === 409 || response.status >= 500)
				return { ok: false, trouble: "unavailable" }
			return { ok: false, trouble: "refused", ...(message ? { message } : {}) }
		},
	}
}
