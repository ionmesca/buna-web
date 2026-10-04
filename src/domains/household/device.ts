// What the instance owner chose about setup on this device: skipped the email row, hid the card on
// Plan. Device-only on purpose (the backend keeps no setup preferences): a fresh browser asks again.
// Storage can be missing or refuse writes (private mode); the choice then holds for this visit.
import { useSyncExternalStore } from "react"

export interface SetupDevice {
	emailSkipped: boolean
	planCardHidden: boolean
}

const KEY = "buna.setup.device"
const DEFAULTS: SetupDevice = { emailSkipped: false, planCardHidden: false }

function read(): SetupDevice {
	try {
		const raw = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? "null") as unknown
		if (!raw || typeof raw !== "object") return DEFAULTS
		const value = raw as Record<string, unknown>
		return {
			emailSkipped: value.emailSkipped === true,
			planCardHidden: value.planCardHidden === true,
		}
	} catch {
		return DEFAULTS
	}
}

let state: SetupDevice | undefined
const listeners = new Set<() => void>()

export const setupDevice = {
	get(): SetupDevice {
		state ??= read()
		return state
	},
	subscribe(listener: () => void) {
		listeners.add(listener)
		return () => listeners.delete(listener)
	},
	set(next: Partial<SetupDevice>) {
		state = { ...setupDevice.get(), ...next }
		try {
			globalThis.localStorage?.setItem(KEY, JSON.stringify(state))
		} catch {
			// Storage refused: the choice holds until the page reloads.
		}
		for (const listener of [...listeners]) listener()
	},
	/** Tests: forget the cached value so the next read comes from storage. */
	reset() {
		state = undefined
		for (const listener of [...listeners]) listener()
	},
}

export function useSetupDevice(): SetupDevice {
	return useSyncExternalStore(setupDevice.subscribe, setupDevice.get, setupDevice.get)
}
