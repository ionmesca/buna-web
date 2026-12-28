// The onboarding draft in the tab's session: one per signed-in person, gone once onboarding ends.
import { expect, test } from "vitest"
import { createDraftStore } from "./draft"

function memoryStorage(): Storage {
	const items = new Map<string, string>()
	return {
		get length() {
			return items.size
		},
		clear: () => items.clear(),
		getItem: (key) => items.get(key) ?? null,
		key: (index) => [...items.keys()][index] ?? null,
		removeItem: (key) => void items.delete(key),
		setItem: (key, value) => void items.set(key, value),
	}
}

const NOTHING = {
	agent: null,
	sent: false,
	people: null,
	cantEat: {},
	chosen: null,
	planned: null,
}

test("a reload in the same tab keeps what this person said", () => {
	const storage = memoryStorage()
	const said = {
		agent: "buna",
		people: "Sam",
		cantEat: { Sam: ["Nuts"] },
		chosen: ["a"],
		planned: { runId: "r1", keys: ["a"] },
	} as const
	createDraftStore(storage, undefined, "user_ana").update({
		...said,
		chosen: ["a"],
		planned: { runId: "r1", keys: ["a"] },
	})
	expect(createDraftStore(storage, undefined, "user_ana").get()).toEqual({ ...NOTHING, ...said })
})

test("someone else signing in on the same tab starts from nothing", () => {
	const storage = memoryStorage()
	createDraftStore(storage, undefined, "user_ana").update({ agent: "claude", sent: true })
	expect(createDraftStore(storage, undefined, "user_ben").get()).toEqual(NOTHING)
})

test("a draft that is broken, or from another version, is forgotten rather than trusted", () => {
	const storage = memoryStorage()
	storage.setItem("buna.onboarding:user_ana", "{not json")
	expect(createDraftStore(storage, undefined, "user_ana").get()).toEqual(NOTHING)
	storage.setItem("buna.onboarding:user_ana", '{"agent":"somebody","chosen":"a","planned":{}}')
	expect(createDraftStore(storage, undefined, "user_ana").get()).toEqual(NOTHING)
})

test("finishing clears it, so a later visit starts fresh", () => {
	const storage = memoryStorage()
	const store = createDraftStore(storage, undefined, "user_ana")
	store.update({ agent: "claude", people: "Sam" })
	store.clear()
	expect(store.get()).toEqual(NOTHING)
	expect(storage.length).toBe(0)
})
