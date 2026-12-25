// Client-wide connection state for live reads (query.ts re-exports it): connecting until the first
// socket, connected, and reconnecting only after a drop outlasts the grace window.
//
// Coming back to the app is its own case. A phone closes the socket of an app it puts to sleep, and
// the Convex client waits out a backoff (about a second) before it dials again, so every return
// would outlast the 1.2 s grace and flash "Reconnecting…" over a screen that is about to refresh.
// A drop nobody is looking at is not shown, and after a return the socket gets RETURN_GRACE_MS to
// come back before the pill says so, as a cold open gets its first connect without one.
// docs/decisions/2026-11-29-reconnect-after-return.md
import type { BackendClient } from "./client"
import type { Clock } from "./clock"
import type { Observed } from "./observed"

export type Connection = "connecting" | "connected" | "reconnecting"

/** The native reconnect grace (ConnectionMonitor.swift): a shorter drop never shows. */
export const RECONNECT_GRACE_MS = 1200

/** After the page comes back into view, a reconnect this quick never shows. */
export const RETURN_GRACE_MS = 5000

/** Whether the person can see the page, and word when that changes. */
export interface PageVisibility {
	visible(): boolean
	subscribe(listener: () => void): () => void
}

/** This document's visibility; always visible where there is no document. */
export function documentVisibility(): PageVisibility {
	if (typeof document === "undefined") return { visible: () => true, subscribe: () => () => {} }
	return {
		visible: () => document.visibilityState !== "hidden",
		subscribe(listener) {
			document.addEventListener("visibilitychange", listener)
			return () => document.removeEventListener("visibilitychange", listener)
		},
	}
}

/** Client-wide connection state with the grace window applied. Subscribes to the client at once. */
export function observeConnection(
	client: BackendClient,
	options: { clock: Clock; graceMs?: number; page?: PageVisibility },
): Observed<Connection> & { dispose(): void } {
	const { clock, page } = options
	const graceMs = options.graceMs ?? RECONNECT_GRACE_MS
	const listeners = new Set<() => void>()
	let state: Connection = "connecting"
	let cancelGrace: (() => void) | undefined
	/** When the page last came back into view. */
	let returnedAt: number | undefined
	const set = (next: Connection) => {
		if (next === state) return
		state = next
		for (const listener of [...listeners]) listener()
	}
	const stopGrace = () => {
		cancelGrace?.()
		cancelGrace = undefined
	}
	const read = () => {
		const now = client.connectionState()
		if (now.isWebSocketConnected) {
			stopGrace()
			return set("connected")
		}
		if (!now.hasEverConnected) return set("connecting")
		if (state !== "connected" || cancelGrace || page?.visible() === false) return
		const sinceReturn = returnedAt === undefined ? Infinity : clock.now() - returnedAt
		cancelGrace = clock.after(Math.max(graceMs, RETURN_GRACE_MS - sinceReturn), () => {
			cancelGrace = undefined
			if (!client.connectionState().isWebSocketConnected) set("reconnecting")
		})
	}
	const turned = () => {
		if (page?.visible() === false) return stopGrace()
		returnedAt = clock.now()
		read()
	}
	read()
	const unsubscribe = client.subscribeToConnectionState(read)
	const unwatchPage = page?.subscribe(turned)
	return {
		get: () => state,
		subscribe(listener) {
			listeners.add(listener)
			return () => listeners.delete(listener)
		},
		dispose() {
			unsubscribe()
			unwatchPage?.()
			stopGrace()
		},
	}
}

/**
 * `connection`, read as reconnecting while `held` stays true past RETURN_GRACE_MS. A presumed open
 * (auth-session.ts) draws remembered screens while Convex holds every request for the first token
 * (runtime.ts); if the session can't be reached, those screens would look live with nothing saving.
 */
export function heldConnection(
	connection: Observed<Connection> & { dispose(): void },
	held: Observed<boolean>,
	clock: Clock,
): Observed<Connection> & { dispose(): void } {
	const listeners = new Set<() => void>()
	let late = false
	let cancel: (() => void) | undefined
	const emit = () => {
		for (const listener of [...listeners]) listener()
	}
	const read = () => {
		if (held.get()) {
			cancel ??= clock.after(RETURN_GRACE_MS, () => {
				late = held.get()
				if (late) emit()
			})
			return
		}
		cancel?.()
		cancel = undefined
		if (!late) return
		late = false
		emit()
	}
	read()
	const stopHeld = held.get() ? held.subscribe(read) : undefined
	const stopConnection = connection.subscribe(emit)
	return {
		dispose() {
			stopHeld?.()
			stopConnection()
			cancel?.()
			connection.dispose()
		},
		get: () => (late ? "reconnecting" : connection.get()),
		subscribe(listener) {
			listeners.add(listener)
			return () => listeners.delete(listener)
		},
	}
}
