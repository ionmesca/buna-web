// Client-wide connection state for live reads (query.ts re-exports it): connecting until the first
// socket, connected, and reconnecting only after a drop outlasts the grace window.
import type { BackendClient } from "./client"
import type { Clock } from "./clock"
import type { Observed } from "./observed"

export type Connection = "connecting" | "connected" | "reconnecting"

/** The native reconnect grace (ConnectionMonitor.swift): a shorter drop never shows. */
export const RECONNECT_GRACE_MS = 1200

/** Client-wide connection state with the grace window applied. Subscribes to the client at once. */
export function observeConnection(
	client: BackendClient,
	options: { clock: Clock; graceMs?: number },
): Observed<Connection> & { dispose(): void } {
	const listeners = new Set<() => void>()
	let state: Connection = "connecting"
	let cancelGrace: (() => void) | undefined
	const set = (next: Connection) => {
		if (next === state) return
		state = next
		for (const listener of [...listeners]) listener()
	}
	const read = () => {
		const now = client.connectionState()
		if (now.isWebSocketConnected) {
			cancelGrace?.()
			cancelGrace = undefined
			return set("connected")
		}
		if (!now.hasEverConnected) return set("connecting")
		if (state === "connected" && !cancelGrace)
			cancelGrace = options.clock.after(options.graceMs ?? RECONNECT_GRACE_MS, () => {
				cancelGrace = undefined
				if (!client.connectionState().isWebSocketConnected) set("reconnecting")
			})
	}
	read()
	const unsubscribe = client.subscribeToConnectionState(read)
	return {
		get: () => state,
		subscribe(listener) {
			listeners.add(listener)
			return () => listeners.delete(listener)
		},
		dispose() {
			unsubscribe()
			cancelGrace?.()
		},
	}
}
