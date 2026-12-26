// A kept room drawn before it is asked for: once its code is here (AppShell loads it when idle) and
// the page is idle again, the host (kept.tsx) draws it hidden, one room at a time, so its first visit
// shows it already drawn, as a second one does. It is drawn from what the device remembers: a hidden
// room's effects wait, so it asks the backend for nothing until it is shown.
import { type ComponentType, useEffect, useEffectEvent, useSyncExternalStore } from "react"
import { whenIdle } from "./deferred"

export const KEPT_IDS = ["plan", "library", "shopping"] as const
export type KeptId = (typeof KEPT_IDS)[number]

// biome-ignore lint/suspicious/noExplicitAny: each room has its own search shape
export type KeptComponent = ComponentType<{ search: any }>

let rooms: ReadonlyMap<KeptId, KeptComponent> = new Map()
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
	listeners.add(listener)
	return () => listeners.delete(listener)
}

/** Notes a room's screen, once its route's code has loaded. */
export function addRoom(id: KeptId, Screen: KeptComponent) {
	rooms = new Map(rooms).set(id, Screen)
	for (const listener of [...listeners]) listener()
}

/** Hands each loaded room to `draw`, one per idle moment, while a room is shown to `account`. */
export function useRoomsAhead(
	account: string | null,
	shown: boolean,
	draw: (id: KeptId, Screen: KeptComponent) => void,
) {
	const loaded = useSyncExternalStore(subscribe, () => rooms)
	const drawNow = useEffectEvent(draw)
	useEffect(() => {
		if (!shown || account === null) return
		const waiting = [...loaded]
		let cancel: (() => void) | undefined
		const next = () => {
			const room = waiting.shift()
			if (!room) return
			cancel = whenIdle(() => {
				drawNow(...room)
				next()
			})
		}
		next()
		return () => cancel?.()
	}, [loaded, account, shown])
}
