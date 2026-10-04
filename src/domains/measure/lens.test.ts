// The units lens store: per device, seeded by the household until someone picks, never written back.
import { expect, test } from "vitest"
import { createUnitsLensStore, LENS_STORAGE_KEY, type LensEvents, type LensStorage } from "./lens"

function memory(initial?: string): LensStorage & { value(): string | null } {
	let stored: string | null = initial ?? null
	return {
		getItem: (key) => (key === LENS_STORAGE_KEY ? stored : null),
		setItem: (key, value) => {
			if (key === LENS_STORAGE_KEY) stored = value
		},
		value: () => stored,
	}
}

/** Another tab writing the shared storage: the value changes, and listening tabs hear of it. */
function otherTab(storage: LensStorage) {
	type Listener = Parameters<LensEvents["addEventListener"]>[1]
	const listeners = new Set<Listener>()
	const events: LensEvents = {
		addEventListener: (_type, listener) => listeners.add(listener),
		removeEventListener: (_type, listener) => listeners.delete(listener),
	}
	const write = (value: string) => {
		storage.setItem(LENS_STORAGE_KEY, value)
		for (const listener of listeners) listener({ key: LENS_STORAGE_KEY, newValue: value })
	}
	return { events, write, listening: () => listeners.size }
}

test("reads the recipe as written until the household answers, then the household's system", () => {
	const store = createUnitsLensStore(memory())
	expect(store.get()).toBe("original")
	store.seed("us")
	expect(store.get()).toBe("us")
})

test("a pick sticks to the device and the household no longer moves it", () => {
	const storage = memory()
	const store = createUnitsLensStore(storage)
	store.seed("metric")
	store.pick("us")
	store.seed("metric")
	expect(store.get()).toBe("us")
	expect(storage.value()).toBe("us")
	expect(createUnitsLensStore(storage).get()).toBe("us")
})

test("picking the lens already shown still counts as a pick", () => {
	const store = createUnitsLensStore(memory())
	store.pick("original")
	store.seed("metric")
	expect(store.get()).toBe("original")
})

test("a stored value it does not know is no pick at all", () => {
	const store = createUnitsLensStore(memory("cups"))
	expect(store.get()).toBe("original")
	store.seed("metric")
	expect(store.get()).toBe("metric")
})

test("another tab's pick is adopted; junk from another tab is ignored", () => {
	const store = createUnitsLensStore(memory())
	const seen: string[] = []
	store.subscribe(() => seen.push(store.get()))
	store.adopt("us")
	store.adopt("gallons")
	store.seed("metric")
	expect(seen).toEqual(["us"])
})

test("another tab's pick reaches a mounted reader, and one that returns after missing it", () => {
	const storage = memory()
	const tab = otherTab(storage)
	const store = createUnitsLensStore(storage, tab.events)
	store.seed("metric")
	expect(tab.listening()).toBe(0)
	const stop = store.subscribe(() => {})
	expect(tab.listening()).toBe(1)
	tab.write("us")
	expect(store.get()).toBe("us")
	stop()
	expect(tab.listening()).toBe(0)
	tab.write("original")
	expect(store.get()).toBe("us")
	const seen: string[] = []
	store.subscribe(() => seen.push(store.get()))
	expect(store.get()).toBe("original")
	store.seed("metric")
	expect(store.get()).toBe("original")
	expect(seen).toEqual([])
})

test("a pick whose save failed survives the reader leaving and coming back", () => {
	let stored: string | null = "us"
	const storage: LensStorage = {
		getItem: () => stored,
		setItem: () => {
			throw new Error("quota")
		},
	}
	const tab = otherTab({ getItem: () => stored, setItem: (_key, value) => (stored = value) })
	const store = createUnitsLensStore(storage, tab.events)
	const stop = store.subscribe(() => {})
	store.pick("metric")
	stop()
	store.subscribe(() => {})()
	expect(store.get()).toBe("metric")
	tab.write("original")
	store.subscribe(() => {})
	expect(store.get()).toBe("original")
})

test("storage that refuses still lets the pick hold for the visit", () => {
	const broken: LensStorage = {
		getItem: () => {
			throw new Error("blocked")
		},
		setItem: () => {
			throw new Error("blocked")
		},
	}
	const store = createUnitsLensStore(broken)
	store.pick("metric")
	expect(store.get()).toBe("metric")
	expect(createUnitsLensStore(null).get()).toBe("original")
})
