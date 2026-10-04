// The voice seam's real adapters (ADR 0004; plan 1.9): the `agent/live:*` functions over the app's
// Convex client, the browser WebRTC transport (voice-webrtc.ts), and the keepalive final report a
// closing page sends. GPT-Live only: the legacy Realtime mint is never used. An e2e build
// (VITE_E2E=1) or the no-backend demo gets the scriptable fake instead, chosen here so app code
// never imports a fake (scripts/check-dist.ts proves the production build drops it).
import type { GenericId } from "convex/values"
import { api } from "./api.gen"
import type { AuthPort } from "./auth"
import type { BackendClient } from "./client"
import {
	parseExchange,
	parseLiveFeed,
	parseLiveStart,
	parseLiveSubmit,
	parseLiveTurn,
	parseUsageAnswer,
} from "./schemas/voice"
import type { VoiceBackend, VoiceTransport } from "./voice-port"

export type * from "./voice-port"
export { MicError } from "./voice-port"

type RowId = GenericId<"agentVoiceSessions">
const row = (id: string) => id as RowId

interface Watchable {
	onUpdate(callback: () => void): () => void
	localQueryResult(): unknown
}

/** Subscribes, delivers each new answer, and reports a dead subscription once. */
function follow<T>(
	watch: Watchable,
	parse: (raw: unknown) => T,
	onValue: (value: T) => void,
	onFailure: () => void,
): () => void {
	let failed = false
	const read = () => {
		if (failed) return
		try {
			const raw = watch.localQueryResult()
			if (raw !== undefined) onValue(parse(raw))
		} catch {
			failed = true
			onFailure()
		}
	}
	const stop = watch.onUpdate(read)
	read()
	return () => {
		failed = true
		stop()
	}
}

export interface VoiceBackendOptions {
	client: BackendClient
	/** For the keepalive report: the deployment URL and a recent token. Absent on the fake. */
	unload?: { convexUrl: string; auth: Pick<AuthPort, "getToken"> }
}

const TOKEN_REFRESH_MS = 60_000

/** The six `agent/live:*` calls over the app's Convex client (live, or the fake in tests). */
export function createVoiceBackend({ client, unload }: VoiceBackendOptions): VoiceBackend {
	let token: { value: string | null; at: number } | undefined
	const refreshToken = () => {
		if (!unload || (token && Date.now() - token.at < TOKEN_REFRESH_MS)) return
		token = { value: token?.value ?? null, at: Date.now() }
		unload.auth.getToken().then(
			(value) => {
				token = { value, at: Date.now() }
			},
			() => {},
		)
	}
	return {
		async startLiveSession({ sdp, consent, replacesSessionRowId }) {
			refreshToken()
			const raw = await client.action(api.agent.live.startLiveSession, {
				sdp,
				consent,
				clientBuild: "web",
				...(replacesSessionRowId ? { replacesSessionRowId: row(replacesSessionRowId) } : {}),
			})
			return parseLiveStart(raw)
		},
		async submitVoiceTurn({ sessionRowId, ...rest }) {
			const raw = await client.mutation(api.agent.live.submitVoiceTurn, {
				sessionRowId: row(sessionRowId),
				...rest,
			})
			return parseLiveSubmit(raw)
		},
		async recordVoiceExchange({ sessionRowId, transcript, heardThroughMs }) {
			const raw = await client.mutation(api.agent.live.recordVoiceExchange, {
				sessionRowId: row(sessionRowId),
				transcript,
				...(heardThroughMs === undefined ? {} : { heardThroughMs }),
			})
			return parseExchange(raw)
		},
		async reportVoiceUsage({ sessionRowId, ...report }) {
			refreshToken()
			const raw = await client.mutation(api.agent.live.reportVoiceUsage, {
				sessionRowId: row(sessionRowId),
				...report,
			})
			return parseUsageAnswer(raw)
		},
		watchVoiceTurn({ sessionRowId, delegationId }, onValue, onFailure) {
			const watch = client.watchQuery(api.agent.live.voiceTurn, {
				sessionRowId: row(sessionRowId),
				delegationId,
			})
			return follow(watch, parseLiveTurn, onValue, onFailure)
		},
		watchVoiceFeed({ sessionRowId, sinceMs }, onValue, onFailure) {
			const watch = client.watchQuery(api.agent.live.voiceFeed, {
				sessionRowId: row(sessionRowId),
				sinceMs,
			})
			return follow(watch, (raw) => parseLiveFeed(raw, sinceMs), onValue, onFailure)
		},
		reportOnUnload(report) {
			if (!unload || !token?.value) return
			// Convex's HTTP API, so the request can outlive the page (pagehide). Best effort: the
			// server's watchdog closes a call that never reports (LIVE_WATCHDOG, 45 s).
			void fetch(`${unload.convexUrl}/api/mutation`, {
				method: "POST",
				keepalive: true,
				headers: { "Content-Type": "application/json", Authorization: `Bearer ${token.value}` },
				body: JSON.stringify({ path: "agent/live:reportVoiceUsage", args: report, format: "json" }),
			}).catch(() => {})
		},
	}
}

/** The fake pair for e2e builds and the demo: scriptable from `window.__bunaVoice`. */
export interface VoiceAdapters {
	backend: VoiceBackend
	makeTransport(): VoiceTransport
}

/**
 * The adapters a call uses. `fake` is the runtime's mode (the demo); an e2e build always fakes,
 * because a local backend holds only a dummy OpenAI key.
 */
export async function loadVoiceAdapters(options: {
	mode: "live" | "fake"
	backend: VoiceBackendOptions
}): Promise<VoiceAdapters> {
	if (
		import.meta.env.VITE_E2E === "1" ||
		(import.meta.env.VITE_FAKE_BACKEND === "1" && options.mode === "fake")
	) {
		const { installFakeVoice } = await import("./fake/voice")
		return installFakeVoice()
	}
	const { createWebRtcTransport } = await import("./voice-webrtc")
	return { backend: createVoiceBackend(options.backend), makeTransport: createWebRtcTransport }
}
