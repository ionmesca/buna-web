// The backend factory (ADR 0004): picks the real adapters (Convex client, better-auth, the SSE chat
// transport, the real clock) or, only in a dev or demo build with VITE_FAKE_BACKEND=1, the fakes.
// The flag is read as a literal `import.meta.env` property so a production build drops the fake
// import entirely (scripts/check-dist.ts proves it).
import { ConvexReactClient } from "convex/react"
import { api } from "./api.gen"
import { createBetterAuth } from "./auth"
import type { AuthPort } from "./auth-port"
import type { Session } from "./auth-session"
import type { ChatPhotos } from "./chat-photos"
import type { ChatTransport } from "./chat-stream"
import type { BackendClient } from "./client"
import { realClock } from "./clock"
import type { BunaConfig } from "./config"
import { documentVisibility, heldConnection } from "./connection"
import type { ImportFiles } from "./import-files"
import { observeConnection } from "./query"
import type { BackendRuntime } from "./seams"

export type { BackendRuntime }

export type RunnableConfig = Exclude<BunaConfig, { status: "missing" }>

/**
 * A live Convex client on its own, for contract tests and scripts. In the app, the provider sets
 * auth from the better-auth session; here `fetchToken` does.
 */
export function connectClient(
	convexUrl: string,
	fetchToken?: () => Promise<string | null>,
): BackendClient & { setAuth: ConvexReactClient["setAuth"] } {
	const convex = new ConvexReactClient(convexUrl, { unsavedChangesWarning: false })
	if (fetchToken) convex.setAuth(fetchToken)
	return convex
}

/** Chat's photo routes load with the first photo sent or shown, not with the first paint. */
function lazyPhotos(make: () => Promise<ChatPhotos>): ChatPhotos {
	let photos: Promise<ChatPhotos> | undefined
	const ready = () => {
		photos ??= make()
		return photos
	}
	return {
		upload: async (photo, options) => (await ready()).upload(photo, options),
		load: async (saved, signal) => (await ready()).load(saved, signal),
	}
}

/** Recipe Import's file route loads with the first file sent, not with the first paint. */
function lazyImportFiles(make: () => Promise<ImportFiles>): ImportFiles {
	let files: Promise<ImportFiles> | undefined
	return {
		async upload(file, options) {
			files ??= make()
			let ready: ImportFiles
			try {
				ready = await files
			} catch {
				// Nothing left the device; the next try asks for the module afresh.
				files = undefined
				return { ok: false, trouble: "unavailable" }
			}
			return ready.upload(file, options)
		},
	}
}

/** The turn never left the device, so the person is told it didn't send (not "may not have saved"). */
const CHAT_NOT_SENT = "Couldn't send that. Try again."

/** Chat's stream reader loads with the first message sent, not with the first paint. A failed load
 *  ends that turn as not sent, and the next message asks for the module afresh. */
function lazyChat(make: () => Promise<ChatTransport>): Pick<ChatTransport, "send"> {
	let transport: Promise<ChatTransport> | undefined
	return {
		async send(request, options) {
			transport ??= make()
			let ready: ChatTransport
			try {
				ready = await transport
			} catch {
				transport = undefined
				if (options.signal?.aborted) return { status: "aborted", sent: false }
				return {
					status: "failed",
					code: "connection_lost",
					message: CHAT_NOT_SENT,
					outcome: "not_sent",
				}
			}
			return ready.send(request, options)
		},
	}
}

const isPresumed = (session: Session) =>
	session.status === "loading" && session.presumed !== undefined

/**
 * A presumed session (auth-session.ts) draws remembered screens before it answers. Their live reads
 * must not go out without a token, where an empty answer would replace what is drawn, so Convex holds
 * every request until the first token (`expectAuth`). A session that turns out to have ended never
 * sets one: the hold is then let go with no token, for the pages anyone may open.
 */
function releaseWhenSignedOut(auth: AuthPort, convex: ConvexReactClient): void {
	let stop: (() => void) | undefined
	let settled = false
	const read = () => {
		const session = auth.getSnapshot()
		if (settled || session.status === "loading") return
		settled = true
		stop?.()
		if (session.status === "signedOut") convex.setAuth(async () => null)
	}
	stop = auth.subscribe(read)
	if (settled) stop()
	else read()
}

export async function createBackendRuntime(config: RunnableConfig): Promise<BackendRuntime> {
	if (import.meta.env.VITE_FAKE_BACKEND === "1" && config.status === "fake") {
		const { createDemoRuntime } = await import("./fake/demo")
		return createDemoRuntime()
	}
	if (config.status !== "ready") throw new Error("This build has no fake backend.")
	const { port: auth, authClient } = createBetterAuth(config.convexSiteUrl, config.auth)
	const presumed = isPresumed(auth.getSnapshot())
	const convex = new ConvexReactClient(config.convexUrl, {
		initialAuthTokenReuse: true,
		expectAuth: presumed,
	})
	if (presumed) releaseWhenSignedOut(auth, convex)
	const client: BackendClient = convex
	const site = { siteUrl: config.convexSiteUrl, getToken: auth.getToken }
	const reserve = async (name?: string) =>
		(
			await convex.mutation(
				api.agent.chatAttachments.reserveUpload,
				name ? { displayName: name } : {},
			)
		).sessionId
	return {
		mode: "live",
		client,
		auth,
		chat: {
			...lazyChat(async () => (await import("./chat-stream")).createChatTransport(site)),
			photos: lazyPhotos(async () =>
				(await import("./chat-photos")).createChatPhotos({ ...site, reserve }),
			),
		},
		billing: {
			open: async (request, signal) =>
				(await import("./billing-links")).createBillingLinks(site).open(request, signal),
		},
		importFiles: lazyImportFiles(async () =>
			(await import("./import-files")).createImportFiles({
				...site,
				reserve: async (householdId, name) =>
					(
						await convex.mutation(api.importAttachments.reserveUpload, {
							householdId,
							...(name ? { displayName: name } : {}),
						})
					).sessionId,
			}),
		),
		clock: realClock,
		connection: heldConnection(
			observeConnection(client, { clock: realClock, page: documentVisibility() }),
			{ get: () => isPresumed(auth.getSnapshot()), subscribe: auth.subscribe },
			realClock,
		),
		appOrigins: config.appOrigins,
		live: { convex, authClient },
	}
}
