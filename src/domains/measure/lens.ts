// The units lens, live: one store the Read page, Cook and Shopping all read, so a pick on one is
// what the others show at once (native `UnitLensStore`). Per device and sticky: it starts at the
// household's measurement system and NEVER writes it back; once someone picks, the household
// preference is only history. Picks persist in localStorage and follow across tabs: the store
// listens for other tabs while anyone reads it, and re-reads storage when a reader returns, so a
// pick made in another tab while nothing here was mounted is not missed.
import { useEffect, useSyncExternalStore } from "react"
import { useHousehold } from "@/domains/household"
import type { UnitSystem, UnitsLens } from "./rules"

export const LENS_STORAGE_KEY = "buna.unitsLens"

const LENSES: readonly UnitsLens[] = ["original", "metric", "us"]
const isLens = (value: unknown): value is UnitsLens => LENSES.includes(value as UnitsLens)

/** The bit of Web Storage the store needs; tests pass their own. */
export interface LensStorage {
	getItem(key: string): string | null
	setItem(key: string, value: string): void
}

type StorageListener = (event: { key: string | null; newValue: string | null }) => void

/** Where other tabs' writes arrive (the window's `storage` event); tests pass their own. */
export interface LensEvents {
	addEventListener(type: "storage", listener: StorageListener): void
	removeEventListener(type: "storage", listener: StorageListener): void
}

export interface UnitsLensStore {
	get(): UnitsLens
	subscribe(listener: () => void): () => void
	/** Somebody picked: sticks to this device, overrules the household from now on. */
	pick(lens: UnitsLens): void
	/** The household preference arriving; sets the default only while nobody has picked. */
	seed(system: UnitSystem): void
	/** Another tab picked (a `storage` event for our key). */
	adopt(raw: string | null): void
}

export function createUnitsLensStore(
	storage: LensStorage | null,
	events: LensEvents | null = null,
): UnitsLensStore {
	const read = () => {
		try {
			const raw = storage?.getItem(LENS_STORAGE_KEY)
			return isLens(raw) ? raw : undefined
		} catch {
			return undefined
		}
	}
	const stored = read()
	// Before the household answers, the only honest drawing is the amounts as written.
	let lens: UnitsLens = stored ?? "original"
	let explicit = stored !== undefined
	// What storage held when this store last read or wrote it. A returning reader adopts storage
	// only when it moved since (another tab), so a pick whose save failed is not undone by it.
	let seen = stored
	const listeners = new Set<() => void>()
	const set = (next: UnitsLens) => {
		if (next === lens) return
		lens = next
		for (const listener of listeners) listener()
	}
	const adopt = (raw: string | null) => {
		if (!isLens(raw)) return
		seen = raw
		explicit = true
		set(raw)
	}
	const onStorage: StorageListener = (event) => {
		if (event.key === LENS_STORAGE_KEY) adopt(event.newValue)
	}
	return {
		get: () => lens,
		subscribe(listener) {
			if (listeners.size === 0) {
				// Nobody was listening: catch up on what another tab wrote meanwhile, then listen.
				const now = read()
				if (now !== undefined && now !== seen) adopt(now)
				events?.addEventListener("storage", onStorage)
			}
			listeners.add(listener)
			return () => {
				listeners.delete(listener)
				if (listeners.size === 0) events?.removeEventListener("storage", onStorage)
			}
		},
		pick(next) {
			// Recorded even when it is the lens already shown: tapping Original while the household
			// is still loading must stick when the household's Metric lands a moment later.
			explicit = true
			try {
				storage?.setItem(LENS_STORAGE_KEY, next)
				seen = next
			} catch {
				// Private mode or a full disk: the pick still holds for this visit.
			}
			set(next)
		},
		seed(system) {
			if (!explicit) set(system)
		},
		adopt,
	}
}

function browserStorage(): LensStorage | null {
	try {
		return typeof window === "undefined" ? null : window.localStorage
	} catch {
		return null
	}
}

let shared: UnitsLensStore | undefined
const sharedStore = () => {
	shared ??= createUnitsLensStore(
		browserStorage(),
		typeof window === "undefined" ? null : (window as unknown as LensEvents),
	)
	return shared
}

/**
 * The units lens on this device and its setter. Starts at the household's system, then follows
 * the person's pick everywhere in the app (Read, Cook, Shopping) and in other tabs.
 */
export function useUnits(): [UnitsLens, (lens: UnitsLens) => void] {
	const store = sharedStore()
	const lens = useSyncExternalStore(store.subscribe, store.get, store.get)
	const household = useHousehold()
	const system = household.status === "ready" ? household.data?.measurementSystem : undefined
	useEffect(() => {
		if (system) store.seed(system)
	}, [store, system])
	return [lens, store.pick]
}
